import type { ReactNode } from 'react'

/** The margin note, as app/_shell/EssayPage.tsx writes it. */
export const Note = ({ children }: { children: ReactNode }) => <aside className="note">{children}</aside>
