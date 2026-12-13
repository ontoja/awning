export type Tag = {
  name: string
  attrs: Record<string, string>
  inHead: boolean
  text: string
  fields: string[]
  inLabel: boolean
  innerName: string
}

export type Doc = {
  tags: Tag[]
  byName: Map<string, Tag[]>
  text: string
  lower: string
}

const RAW = new Set(["script", "style", "title", "textarea", "xmp", "iframe", "noembed", "noframes", "noscript", "template"])
const HEAD_OK = new Set(["html", "head", "meta", "link", "script", "style", "title", "base", "noscript", "template"])
const CAPTURE_LIMIT = new Map<string, number>([
  ["a", 300],
  ["h1", 500],
  ["button", 200],
  ["label", 500],
  ["h2", 300],
  ["h3", 300],
  ["h4", 300],
  ["h5", 300],
  ["h6", 300],
  ["form", 4000],
  ["footer", 4000],
  ["address", 1000],
])
const FORM_LIMIT = 4000
const RAW_LIMIT = new Map<string, number>([
  ["script", 300_000],
  ["style", 300_000],
])
const MAX_TEXT = 400_000
const MAX_TAGS = 100_000
const MAX_ATTRS = 100
const FORM_TRAIL = 400

const ENTITIES = new Map<string, string>([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", "\""],
  ["apos", "'"],
  ["nbsp", " "],
  ["copy", "©"],
  ["reg", "®"],
  ["oacute", "ó"],
  ["Oacute", "Ó"],
  ["ndash", "–"],
  ["mdash", "—"],
  ["hellip", "…"],
  ["bdquo", "„"],
  ["rdquo", "”"],
  ["ldquo", "“"],
  ["laquo", "«"],
  ["raquo", "»"],
  ["middot", "·"],
  ["bull", "•"],
  ["shy", ""],
])

export function decodeEntities(value: string): string {
  if (!value.includes("&")) return value
  return value.replace(/&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z]{2,8});/g, (match, code: string) => {
    if (code[0] === "#") {
      const hex = code[1] === "x" || code[1] === "X"
      const point = hex ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      if (point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)) return String.fromCodePoint(point)
      return match
    }
    return ENTITIES.get(code) ?? match
  })
}

const isNameStart = (c: number) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122)
const isNameChar = (c: number) => isNameStart(c) || (c >= 48 && c <= 57) || c === 45 || c === 58 || c === 95
const isSpace = (c: number) => c === 32 || c === 9 || c === 10 || c === 12 || c === 13

function findRawClose(html: string, name: string, from: number): [number, number] {
  let k = from
  for (;;) {
    const p = html.indexOf("</", k)
    if (p < 0) return [html.length, html.length]
    if (html.slice(p + 2, p + 2 + name.length).toLowerCase() === name && !isNameChar(html.charCodeAt(p + 2 + name.length))) {
      const gt = html.indexOf(">", p)
      return [p, gt < 0 ? html.length : gt + 1]
    }
    k = p + 2
  }
}

export function parseHtml(input: string): Doc {
  const html = typeof input === "string" ? input : ""
  const n = html.length
  const tags: Tag[] = []
  const textParts: string[] = []
  let textLength = 0
  let headEnded = false
  const open = new Map<string, Tag>()
  let trail: { tag: Tag; left: number } | null = null
  const lastQuote: Record<string, number> = { "\"": html.lastIndexOf("\""), "'": html.lastIndexOf("'") }

  const appendTo = (tag: Tag, value: string, limit: number) => {
    if (tag.text.length < limit) tag.text = (tag.text + " " + value).slice(0, limit)
  }

  const addText = (raw: string) => {
    if (!raw) return
    let hasContent = false
    for (let k = 0; k < raw.length; k++) {
      if (!isSpace(raw.charCodeAt(k))) {
        hasContent = true
        break
      }
    }
    if (!hasContent) return
    headEnded = true
    const value = decodeEntities(raw).replace(/\s+/g, " ").trim()
    if (!value) return
    if (textLength < MAX_TEXT) {
      textParts.push(value)
      textLength += value.length + 1
    }
    for (const [name, tag] of open) appendTo(tag, value, CAPTURE_LIMIT.get(name) ?? 0)
    if (trail) {
      appendTo(trail.tag, value.slice(0, trail.left), FORM_LIMIT + FORM_TRAIL)
      trail.left -= value.length
      if (trail.left <= 0) trail = null
    }
  }

  let i = 0
  while (i < n) {
    const lt = html.indexOf("<", i)
    if (lt < 0) {
      addText(html.slice(i))
      break
    }
    if (lt > i) addText(html.slice(i, lt))
    const c = html.charCodeAt(lt + 1)

    if (c === 33 && html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4)
      i = end < 0 ? n : end + 3
      continue
    }
    if (c === 33 || c === 63) {
      const end = html.indexOf(">", lt + 2)
      i = end < 0 ? n : end + 1
      continue
    }
    if (c === 47) {
      let j = lt + 2
      while (j < n && isNameChar(html.charCodeAt(j))) j++
      const name = html.slice(lt + 2, j).toLowerCase()
      const end = html.indexOf(">", j)
      i = end < 0 ? n : end + 1
      if (name === "head" || name === "body") headEnded = true
      const closing = open.get(name)
      if (closing) {
        if (name === "form") trail = { tag: closing, left: FORM_TRAIL }
        open.delete(name)
      }
      continue
    }
    if (!isNameStart(c)) {
      addText("<")
      i = lt + 1
      continue
    }

    let j = lt + 1
    while (j < n && isNameChar(html.charCodeAt(j))) j++
    const name = html.slice(lt + 1, j).toLowerCase()
    const attrs = Object.create(null) as Record<string, string>
    let count = 0
    while (j < n) {
      const ch = html.charCodeAt(j)
      if (isSpace(ch) || ch === 47) {
        j++
        continue
      }
      if (ch === 62) {
        j++
        break
      }
      const nameStart = j
      while (j < n) {
        const k = html.charCodeAt(j)
        if (isSpace(k) || k === 61 || k === 62 || k === 47) break
        j++
      }
      if (j === nameStart) {
        j++
        continue
      }
      const attrName = html.slice(nameStart, j).toLowerCase()
      while (j < n && isSpace(html.charCodeAt(j))) j++
      let value = ""
      if (html.charCodeAt(j) === 61) {
        j++
        while (j < n && isSpace(html.charCodeAt(j))) j++
        const q = html[j]
        if (q === "\"" || q === "'") {
          const close = j + 1 <= lastQuote[q] ? html.indexOf(q, j + 1) : -1
          if (close >= 0) {
            value = html.slice(j + 1, close)
            j = close + 1
          } else {
            const gt = html.indexOf(">", j)
            const end = gt < 0 ? n : gt
            value = html.slice(j + 1, end)
            j = end
          }
        } else {
          const valueStart = j
          while (j < n) {
            const k = html.charCodeAt(j)
            if (isSpace(k) || k === 62) break
            j++
          }
          value = html.slice(valueStart, j)
        }
      }
      if (count < MAX_ATTRS && !(attrName in attrs)) {
        attrs[attrName] = value.length > 4000 ? value.slice(0, 4000) : value
        count++
      }
    }
    i = j

    if (name === "body" || !HEAD_OK.has(name)) headEnded = true
    const tag: Tag = { name, attrs, inHead: !headEnded, text: "", fields: [], inLabel: open.has("label"), innerName: "" }
    for (const key in attrs) attrs[key] = decodeEntities(attrs[key])
    const named = name === "img" ? (attrs.alt ?? attrs["aria-label"] ?? "") : name === "svg" ? (attrs["aria-label"] ?? "") : ""
    if (named.trim()) for (const holder of ["a", "button"]) {
      const host = open.get(holder)
      if (host && host.innerName.length < 200) host.innerName = `${host.innerName} ${named.trim()}`.trim()
    }
    if (tags.length < MAX_TAGS) tags.push(tag)

    const form = open.get("form")
    if (form && (name === "input" || name === "textarea" || name === "select")) {
      form.fields.push(name === "input" ? `input:${(attrs.type ?? "text").trim().toLowerCase()}` : name)
    }
    if (CAPTURE_LIMIT.has(name)) {
      if (name === "form") trail = null
      open.set(name, tag)
    }
    if (RAW.has(name)) {
      const [contentEnd, after] = findRawClose(html, name, i)
      const limit = RAW_LIMIT.get(name) ?? 20_000
      const content = html.slice(i, Math.min(contentEnd, i + limit))
      tag.text = name === "title" || name === "textarea" ? decodeEntities(content).replace(/\s+/g, " ").trim() : content
      if (name === "title" && tag.text) for (const holder of ["a", "button"]) {
        const host = open.get(holder)
        if (host && host.innerName.length < 200) host.innerName = `${host.innerName} ${tag.text}`.trim()
      }
      i = after
    }
  }

  const byName = new Map<string, Tag[]>()
  for (const tag of tags) {
    const list = byName.get(tag.name)
    if (list) list.push(tag)
    else byName.set(tag.name, [tag])
  }
  for (const tag of tags) if (CAPTURE_LIMIT.has(tag.name)) tag.text = tag.text.trim()

  return { tags, byName, text: textParts.join(" ").slice(0, MAX_TEXT), lower: html.toLowerCase() }
}

export const tagsOf = (doc: Doc, name: string): Tag[] => doc.byName.get(name) ?? []
