/**
 * The address of a rendered picture, film or model. It carries a mark that changes when any of those files changes, so a phone
 * that has kept the old ones asks for the new ones at once, and may keep these for good. See vaultMark in vite.config.ts.
 */
export const vaultFile = (name: string) => `/vault/${name}?v=${__VAULT__}`
