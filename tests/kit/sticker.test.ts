import { expect, it } from 'vitest'
import { darkPath } from '@/kit/objects/Sticker'

it('draws the dark squares of a code as one rectangle for each run', () => {
  const modules = [1, 1, 0, 0, 0, 0, 1, 0, 1]
  expect(darkPath(modules, 3)).toBe('M0 0h2v1h-2zM0 2h1v1h-1zM2 2h1v1h-1z')
})

it('can leave some of them out', () => {
  const modules = new Uint8Array(9).fill(1)
  expect(darkPath(modules, 3, (square) => square !== 4)).toBe('M0 0h3v1h-3zM0 1h1v1h-1zM2 1h1v1h-1zM0 2h3v1h-3z')
})
