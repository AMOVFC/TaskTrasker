import packageJson from '../package.json'

/**
 * The version string shown in the UI.
 *
 * CI supplies `NEXT_PUBLIC_APP_VERSION` at build time (major.minor from
 * package.json, patch from the commit count). package.json is the fallback
 * for local development.
 *
 * The patch number deliberately does not live in package.json: CI used to
 * bump it with a commit to main after every merge, which left every open
 * branch conflicting on package.json and package-lock.json. Bump the
 * major/minor by hand for a real release; the build fills in the rest.
 */
const buildVersion = process.env.NEXT_PUBLIC_APP_VERSION?.trim()
const version = buildVersion || packageJson.version

export const appVersion = version.startsWith('v') ? version : `v${version}`
