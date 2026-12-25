import { fmt } from '@/kit/format'
import { pathOf } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'

interface DoorProps {
  /** The middle of the gap, where the email goes through. */
  x: number
  y: number
  /** How wide the gap is. The wall on each side of it is half as long. */
  gap: number
  /** Which way the email goes. */
  runs: 'down' | 'right'
  /** 'past' is a door that was never asked. */
  is: 'open' | 'shut' | 'past'
  /** A name for the hatching of a shut door, the only one in the figure. */
  name: string
}

/** One rule, as a door on a plan: a gap in a wall, with its leaf standing open or a hatched bar across it. */
export function Door({ x, y, gap, runs, is, name }: DoorProps) {
  const half = gap / 2
  /** From a place along the wall and a distance beyond it to a place on the drawing. */
  const at = (along: number, beyond: number) => (runs === 'down' ? { x: x + along, y: y + beyond } : { x: x + beyond, y: y + along })
  const [from, to] = [at(-half, -4), at(half, 4)]
  const swing = at(half, 0)
  return (
    <>
      <path className={is === 'past' ? 'line-past' : undefined} d={pathOf([at(-gap, 0), at(-half, 0)]) + pathOf([at(half, 0), at(gap, 0)])} />
      {is === 'open' && (
        <>
          <path
            className="line-context"
            d={`${pathOf([at(-half, gap)])}A${gap} ${gap} 0 0 ${runs === 'down' ? 0 : 1} ${fmt(swing.x)} ${fmt(swing.y)}`}
          />
          <path d={pathOf([at(-half, 0), at(-half, gap)])} />
        </>
      )}
      {is === 'shut' && (
        <>
          <rect className="solid" x={fmt(from.x)} y={fmt(from.y)} width={fmt(to.x - from.x)} height={fmt(to.y - from.y)} />
          <Hatch name={name} close>
            <rect x={fmt(from.x)} y={fmt(from.y)} width={fmt(to.x - from.x)} height={fmt(to.y - from.y)} />
          </Hatch>
        </>
      )}
    </>
  )
}
