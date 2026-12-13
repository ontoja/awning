export const REPO = "https://github.com/ontoja/awning"
export const NPM = "https://www.npmjs.com/package/@awninghq/cli"
export const ISSUES = `${REPO}/issues`
export const SITE_URL = "https://ontoja.github.io/awning"
export const BASE = import.meta.env.BASE_URL
export const to = (path: string) => `${BASE}${path.replace(/^\//, "")}`
export const YEAR = __BUILD_YEAR__
