import type { ReactNode } from 'react'

/** A word defined where it is first used: <Term definition="...">word</Term>. */
export function Term({ children, definition }: { children: ReactNode; definition: string }) {
  return (
    <>
      <dfn className="term">{children}</dfn> <span className="term-definition">({definition})</span>
    </>
  )
}
