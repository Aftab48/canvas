import { useEffect, useRef, useState } from 'react'
import { kit } from '@/strings/en'
import { useFigure, useTell } from './context'
import { tokenMs, useOnScreen } from './motion'

export interface StepperProps {
  /** How many steps there are. */
  count: number
  /** The step on show, from 1. It may be 0 if `before` says what stands there. */
  step: number
  onStep: (step: number) => void
  /** Words for step 0, before anything has happened: "17 steps". */
  before?: string
  /** The last step that can be reached, if something blocks the way to the others. */
  reach?: number
  /** Hears when Play starts, and when it stops for any reason. */
  onPlay?: (playing: boolean) => void
}

/**
 * A fixed sequence: Back, Next and Play. Play goes on one step every 1.5 seconds. It stops at the last step, when the
 * figure leaves the screen, at Reset, and when the step changes in any other way.
 */
export function Stepper({ count, step, onStep, before, reach = count, onPlay }: StepperProps) {
  const { root, resets } = useFigure()
  const isOnScreen = useOnScreen(root)
  /** The step that Play has reached, and the Reset it started after. Null while it is not playing. */
  const [play, setPlay] = useState<{ at: number; resets: number } | null>(null)
  const isPlaying = play !== null && play.at === step && play.resets === resets && step < reach && isOnScreen
  // What stopped it has stopped it for good: it does not go on when the figure comes back.
  if (play && !isPlaying) setPlay(null)
  const first = before === undefined ? 1 : 0
  const words = step === 0 && before !== undefined ? before : kit.step(step, count)
  useTell('step', '', words)

  const latest = useRef({ onStep, onPlay })
  useEffect(() => {
    latest.current = { onStep, onPlay }
  })
  useEffect(() => {
    if (!isPlaying) return
    const timer = setTimeout(() => {
      setPlay({ at: step + 1, resets })
      latest.current.onStep(step + 1)
    }, tokenMs('--play-step'))
    return () => clearTimeout(timer)
  }, [isPlaying, step, resets])
  const wasPlaying = useRef(false)
  useEffect(() => {
    if (wasPlaying.current !== isPlaying) latest.current.onPlay?.(isPlaying)
    wasPlaying.current = isPlaying
  }, [isPlaying])

  const go = (to: number) => {
    setPlay(null)
    if (to >= first && to <= reach) onStep(to)
  }
  return (
    <div className="stepper" role="group" aria-label={kit.steps}>
      {/* Not `disabled`, which would throw the focus away from the button a reader has just pressed. */}
      <button type="button" aria-disabled={step <= first} onClick={() => go(step - 1)}>
        {kit.back}
      </button>
      <button type="button" aria-disabled={step >= reach} onClick={() => go(step + 1)}>
        {kit.next}
      </button>
      <button
        type="button"
        onClick={() => {
          if (isPlaying) return setPlay(null)
          const from = step >= reach ? first : step
          setPlay({ at: from, resets })
          if (from !== step) onStep(from)
        }}
      >
        {isPlaying ? kit.pause : kit.play}
      </button>
      <span className="stepper-count">{words}</span>
    </div>
  )
}
