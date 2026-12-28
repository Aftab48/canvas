/**
 * What the stylesheet can't do for the definitions that kit/Term.tsx writes: say that a word is a button and whether it
 * is open, close it with a second tap or Escape, and keep it open while the reader's focus moves on. In the margin only
 * one is open at a time, or two could lie on each other.
 */
export function terms() {
  const words = [...document.querySelectorAll<HTMLElement>('.term-word')]
  const set = (word: HTMLElement, isOpen: boolean) => {
    if (isOpen && matchMedia('(width >= 1100px)').matches) for (const other of words) if (other !== word) set(other, false)
    word.setAttribute('aria-expanded', String(isOpen))
    if (!isOpen) return
    // How far it is from the word to its definition in the margin, for the leader that runs there. In the line it is none.
    const definition = word.nextElementSibling as HTMLElement
    const [from, to] = [[...word.getClientRects()].at(-1)!, definition.getBoundingClientRect()]
    definition.style.setProperty('--reach', `${Math.max(0, to.left - from.right)}px`)
    definition.style.setProperty('--drop', `${from.bottom - to.top}px`)
  }
  const isOpen = (word: HTMLElement) => word.getAttribute('aria-expanded') === 'true'

  words.forEach((word, i) => {
    const definition = word.nextElementSibling!
    definition.id = `term-${i + 1}`
    word.setAttribute('role', 'button')
    word.setAttribute('aria-describedby', definition.id)
    set(word, word === document.activeElement)
    let wasOpen = false
    // The press gives the word the focus, which opens it, so the click has to know how it was before.
    word.addEventListener('pointerdown', () => (wasOpen = isOpen(word)))
    word.addEventListener('focus', () => set(word, true))
    word.addEventListener('click', () => set(word, !wasOpen))
    word.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') set(word, false)
      else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        set(word, !isOpen(word))
      }
    })
  })
}
