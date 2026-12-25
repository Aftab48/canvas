import { fmt } from '../format'

export interface SoundArcsProps {
  /** The point on the object where the sound leaves it. */
  x: number
  y: number
  /** Which way it goes, in degrees clockwise from the right: 0, 180, or -90 for up. */
  turn?: number
  /** How tall the two arcs are, the near one first, in drawing units. */
  heights?: readonly [number, number]
  /** How far off the object they stand. */
  gaps?: readonly [number, number]
}

/** Two arcs, one inside the other, where a sound leaves. Detail line up to 20 units tall, object line above that. */
export const SoundArcs = ({ x, y, turn = 0, heights = [10, 18], gaps = [4, 8] }: SoundArcsProps) => (
  <path
    className={heights[1] > 20 ? undefined : 'line-detail'}
    transform={`translate(${fmt(x)} ${fmt(y)}) rotate(${turn})`}
    d={heights
      .map((height, i) => {
        const radius = fmt(height / Math.SQRT2)
        return `M${gaps[i]} ${-height / 2}A${radius} ${radius} 0 0 1 ${gaps[i]} ${height / 2}`
      })
      .join('')}
  />
)
