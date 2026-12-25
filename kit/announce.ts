import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { kinds, type Kind } from './context'
import { hand } from './hand'

/** How long the reader has to be still, in milliseconds, before anything is read out. */
const STILL = 500

export interface Words {
  /** A sentence of the figure's own, read out first. */
  say?: string
  /** Change it to have the same words read out again, for an action that can be repeated. */
  sayKey?: string | number
  /** Read the caption too when its sentence is a new one. The same sentence with another number in it is not. */
  sayCaption?: boolean
  /** Keeps quiet while it is true, for a replay that a clock runs. Then reads out what is different from before. */
  hold?: boolean
  caption: string
}

const withoutNumbers = (sentence: string) => sentence.replace(/[\d.,]+/g, '')
const plain = (words: string) => ` ${words.toLowerCase().replace(/[.,;:?]+(?=\s|$)/g, '')} `

/**
 * The one live region of a figure. Put `region` on an empty element, and give `tell` to the parts through the context.
 * It speaks once the reader has been still for half a second, never during a drag, and never about the first state.
 */
export function useAnnouncer(words: Words) {
  const region = useRef<HTMLDivElement>(null)
  const parts = useRef(new Map<string, { kind: Kind; words: string }>())
  const latest = useRef(words)
  /** What the reader has heard. Null until the figure has drawn its first state. */
  const heard = useRef<{ words: Words; parts: Map<string, string> } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const wait = useCallback(() => {
    clearTimeout(timer.current)
    if (heard.current) timer.current = setTimeout(speak, STILL)

    function speak() {
      // Letting go starts the wait again, and so does the end of a hold.
      if (hand.down || latest.current.hold) return
      const before = heard.current!
      const now = latest.current
      heard.current = { words: now, parts: new Map([...parts.current].map(([key, part]) => [key, part.words])) }

      const sentences: string[] = []
      const add = (sentence: string) => {
        // A figure's own sentence often holds the verdict or a readout already.
        if (sentence && !plain(sentences.join(' ')).includes(plain(sentence)))
          sentences.push(/[.?]$/.test(sentence) ? sentence : `${sentence}.`)
      }
      const again = now.sayKey !== before.words.sayKey
      const changed = [...parts.current].filter(([key, part]) => before.parts.get(key) !== part.words).map(([, part]) => part)
      const isNewSay = again || now.say !== before.words.say
      const isNewCaption = now.sayCaption && withoutNumbers(now.caption) !== withoutNumbers(before.words.caption)
      if (!changed.length && !isNewSay && !isNewCaption) return

      if (isNewSay && now.say) add(now.say)
      for (const kind of kinds)
        // The verdict is always worth hearing beside a number that changed.
        for (const part of kind === 'verdict' ? parts.current.values() : changed) if (part.kind === kind) add(part.words)
      if (isNewCaption) add(now.caption)

      // Screen readers pass over a region whose text is the same as before, so a repeat gets a space at its end.
      const text = sentences.join(' ')
      if (!text) return
      region.current!.textContent = text === region.current!.textContent ? `${text}\u00a0` : text
    }
  }, [])

  const tell = useCallback(
    (kind: Kind, key: string, said: string | null) => {
      const name = `${kind} ${key}`
      if (said === null) parts.current.delete(name)
      else parts.current.set(name, { kind, words: said })
      wait()
    },
    [wait],
  )

  // Ahead of the effects in which the parts report, so that what they say is compared with what was said before.
  useLayoutEffect(() => {
    latest.current = words
  })
  useEffect(() => {
    heard.current ??= { words: latest.current, parts: new Map([...parts.current].map(([key, part]) => [key, part.words])) }
    wait()
  }, [wait, words.say, words.sayKey, words.caption, words.hold])
  useEffect(() => {
    const letGo = () => wait()
    addEventListener('pointerup', letGo)
    addEventListener('pointercancel', letGo)
    return () => {
      removeEventListener('pointerup', letGo)
      removeEventListener('pointercancel', letGo)
      clearTimeout(timer.current)
    }
  }, [wait])

  return { region, tell }
}
