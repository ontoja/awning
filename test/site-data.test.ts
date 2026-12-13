import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { SITE_DATA, siteData } from "../scripts/site-data.ts"

test("the project page check list matches the engine", async () => {
  assert.equal(readFileSync(SITE_DATA, "utf8"), await siteData(), "run node scripts/site-data.ts")
})
