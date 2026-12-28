// The front of a print: the edge behind which a drawing comes up. It lies at 45 degrees like the site's hatching, crosses
// from the top left to the bottom right, and is cut into fine teeth, so that whatever it uncovers comes up as hatching
// that closes. islands/turn.ts uses it on the whole page, so nothing here may import React.

/** From one tooth to the next, and how long a tooth is. In drawing units on a stage, in pixels on anything else. */
const PITCH = 8
const TEETH = 150

const along = Math.SQRT1_2

/** For a clip path on a stage: the front in a space of its own, turned by -45 degrees, where it moves down the page. */
export function frontPath(width: number, height: number) {
  const across = (width + height) * along
  const first = -PITCH * Math.ceil((height * along) / PITCH)
  return {
    d: `M${first} ${-2 * Math.ceil(across)}V0${`l${PITCH / 2} ${TEETH}l${PITCH / 2} ${-TEETH}`.repeat(Math.ceil(across / PITCH) + 1)}V${-2 * Math.ceil(across)}z`,
    /** With the points of the teeth just over the first corner, and with everything printed. */
    from: -0.6 * TEETH,
    to: Math.ceil(across),
  }
}

/**
 * The same front as a polygon() for the clip-path of a box, in pixels. `share` is how far it has come, 0 or 1. Behind it
 * is what has been printed; `ahead` is all the rest. `dx` and `dy` are the box's place on the sheet that the front crosses.
 */
export function frontPolygon({ width, height }: { width: number; height: number }, share: 0 | 1, ahead = false, dx = 0, dy = 0) {
  const at = share ? width + height : -TEETH / along
  const far = 2 * (width + height)
  const corner = ahead ? far : -far
  const points: string[] = []
  const add = (x: number, y: number) => points.push(`${Math.round((x - dx) * 10) / 10}px ${Math.round((y - dy) * 10) / 10}px`)
  // Round the corner that this side of the front holds, and then along the teeth from the lower left to the upper right.
  add(far, -far)
  add(corner, corner)
  add(-far, far)
  for (let u = -height; u < width + 2 * PITCH; u += PITCH / along) {
    add((at + u) / 2, (at - u) / 2)
    add((at + u) / 2 + (TEETH + PITCH / 2) * along, (at - u) / 2 + (TEETH - PITCH / 2) * along)
  }
  return `polygon(${points.join(',')})`
}
