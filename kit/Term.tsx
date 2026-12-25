import type { ReactNode } from 'react'

/**
 * A word defined where it is first used: <Term definition="...">word</Term>. A tap or the focus opens the definition, in
 * the margin on a wide page and in the line below that. The stylesheet does the opening, so it works while no script has
 * arrived, and islands/terms.ts adds the rest. With JavaScript off the definition always shows, in brackets.
 */
export function Term({ children, definition }: { children: ReactNode; definition: string }) {
  return (
    <span className="term">
      <dfn className="term-word" tabIndex={0}>
        {children}
      </dfn>
      <span className="term-definition">
        {' '}
        <span className="term-bracket">(</span>
        {definition}
        <span className="term-bracket">)</span>
      </span>
    </span>
  )
}
