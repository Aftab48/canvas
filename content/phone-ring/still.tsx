import { LANDINGS } from '@/lib/ring'
import { BEHIND, CallPhone } from './figures/call'

/** Figure 1 at rest, for the contents page: one call on a ringing phone, and the three ways it can land. */
export default function Still() {
  return (
    <svg className="mark contents-still" viewBox="0 0 182 120" width={182} height={120} aria-hidden="true">
      <CallPhone x={39} y={60} width={52} landing="full-screen" rings />
      {LANDINGS.map((landing, i) => (
        <CallPhone key={landing} x={100 + i * 34} y={60} width={26} landing={landing} behind={BEHIND[landing]} way={i ? 'context' : 'subject'} />
      ))}
    </svg>
  )
}
