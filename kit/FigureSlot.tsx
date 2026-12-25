import type { ComponentType } from 'react'
import { DevIsland } from '@/islands/DevIsland'

/** Every figure of a site or a lab, by id, such as 'qr-code/3'. */
export type Figures = Record<string, () => Promise<{ default: ComponentType }>>

/**
 * Makes the component that writes a figure into the page's HTML, inside the slot where the browser finds it again.
 *
 * This runs on the server only. In a built page islands/islands.tsx brings the slot to life; under `next dev` Next
 * hydrates the figure with the rest of the page, and DevIsland does the remainder.
 */
export const figureSlot = (figures: Figures) =>
  async function FigureSlot({ id }: { id: string }) {
    const load = figures[id]
    if (!load) throw new Error(`No figure is registered as "${id}". Add it to the loaders file.`)
    const { default: Figure } = await load()
    return (
      <div className="figure-slot" data-figure={id}>
        <Figure />
        {process.env.NODE_ENV === 'development' && <DevIsland id={id} />}
      </div>
    )
  }
