import { test } from "node:test"
import assert from "node:assert/strict"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { createServer } from "../src/mcp/server.ts"

test("MCP server lists its tools and reports bad input as a tool error", async () => {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const server = createServer()
  const client = new Client({ name: "test", version: "0.0.0" })
  await Promise.all([server.connect(serverSide), client.connect(clientSide)])
  try {
    const { tools } = await client.listTools()
    assert.deepEqual(tools.map((t) => t.name).sort(), ["audit_site", "build_site_plan", "check_nap", "create_brief_form", "detect_framework", "extract_business_profile", "generate_local_business_schema", "get_fix_plan", "get_gbp_checklist", "get_sitemap_files", "import_brief", "render_report", "save_site_plan"])
    const res = await client.callTool({ name: "audit_site", arguments: { url: "localhost:3000" } })
    assert.equal(res.isError, true)
    assert.match(String((res.content as { text: string }[])[0].text), /Audit failed/)
  } finally {
    await client.close()
  }
})
