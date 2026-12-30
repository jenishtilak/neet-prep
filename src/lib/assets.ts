/** Prefix a site-root path with the Vite base, including `/neet-prep/` on GitHub Pages. */
export function assetUrl(path: string) {
  if (!path.startsWith('/')) return path
  return `${import.meta.env.BASE_URL}${path.slice(1)}`
}

export const staticOnly = import.meta.env.VITE_STATIC_ONLY === 'true'
export const studyBuddyAuth = import.meta.env.VITE_STUDY_BUDDY_AUTH === 'true'
