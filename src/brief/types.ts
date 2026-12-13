import { z } from "zod"

export const INDUSTRIES = ["food", "beauty", "health", "trades", "auto", "professional", "lodging", "fitness", "retail", "other"] as const
export type Industry = (typeof INDUSTRIES)[number]

const serviceSchema = z.object({ name: z.string().min(1), description: z.string().optional(), price: z.string().optional() })

export const briefSchema = z.object({
  version: z.literal(1).default(1),
  lang: z.enum(["en", "pl"]).default("en"),
  source: z.enum(["interview", "notes", "form", "site"]),
  createdAt: z.string().optional(),
  business: z.object({
    name: z.string().optional(),
    type: z.string().optional(),
    description: z.string().optional(),
    city: z.string().optional(),
    address: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().optional(),
    hours: z.string().optional(),
    areaServed: z.string().optional(),
    social: z.array(z.string()).optional(),
    existingSite: z.string().optional(),
    domain: z.string().optional(),
  }),
  industry: z.enum(INDUSTRIES).default("other"),
  goals: z.array(z.string()).default([]),
  audience: z.string().optional(),
  services: z.array(serviceSchema).default([]),
  differentiators: z.string().optional(),
  competitors: z.array(z.string()).default([]),
  tone: z.string().optional(),
  styleLikes: z.array(z.string()).default([]),
  styleDislikes: z.string().optional(),
  branding: z.string().optional(),
  pages: z.array(z.string()).default([]),
  features: z.array(z.string()).default([]),
  assets: z.object({ logo: z.string().optional(), photos: z.string().optional(), texts: z.string().optional() }).default({}),
  industryAnswers: z.record(z.string(), z.string()).default({}),
  deadline: z.string().optional(),
  notes: z.string().optional(),
  missing: z.array(z.string()).default([]),
})

export type Brief = z.infer<typeof briefSchema>
export type BriefInput = z.input<typeof briefSchema>
export type Service = z.infer<typeof serviceSchema>

const sectionSchema = z.object({
  id: z.string(),
  heading: z.string(),
  purpose: z.string(),
  copy: z.string().optional(),
})

const pageSchema = z.object({
  slug: z.string(),
  name: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
  sections: z.array(sectionSchema),
})

export const sitePlanSchema = z.object({
  version: z.literal(1).default(1),
  lang: z.enum(["en", "pl"]),
  business: z.string(),
  pages: z.array(pageSchema).min(1),
  assets: z.array(z.object({ item: z.string(), status: z.enum(["have", "need", "unknown"]) })),
  openQuestions: z.array(z.string()).default([]),
  notes: z.array(z.string()).default([]),
})

export type SitePlan = z.infer<typeof sitePlanSchema>
export type SitePlanPage = z.infer<typeof pageSchema>
export type SitePlanSection = z.infer<typeof sectionSchema>
