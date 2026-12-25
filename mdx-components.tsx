import type { MDXComponents } from 'mdx/types'

// Next requires this file. Essays get Fig, Term and Note from app/_shell/EssayPage.tsx,
// because Fig needs to know which essay it is in.
export function useMDXComponents(): MDXComponents {
  return {}
}
