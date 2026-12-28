import './early'
import './turn'
import { ensure, persist, staying } from './files'

// scripts/islands.mjs writes this inline into <head>, with the names of the shell's files in data-needs, the entry
// first. It starts the entry, in place of a <script type="module" src>.
//
// Safari draws nothing on a page of under about 200 letters while a script tag or an import still waits for its file
// and some font is not loaded, and it counts a font that is declared and never used. The contents page is that short,
// so a script tag left it blank until all of React had arrived. A preload and a fetch do not hold Safari up.
const files = document.currentScript!.dataset.needs!.split(' ')

// The entry looks for figures in the page as soon as it runs. Unlike a script tag, an import does not wait for them.
const parsed = new Promise((resolve) => addEventListener('DOMContentLoaded', resolve))

// What a reader without JavaScript sees: the drawings and captions, and no control that would do nothing. The page looks
// like this from a second after the first failure until the entry runs, or once the files have been on their way for ten
// seconds. On a page that is being left it would only make everything jump.
const still = document.createElement('style')
still.textContent = '[data-figure]:not([data-live]) .needs-js{display:none!important}'
const showStill = () => document.head.append(still)
const late = setTimeout(showStill, 10_000)

// Each file is tried on its own, so that one which has arrived is not asked for again when the other fails.
void Promise.all([parsed, ...files.map((file) => persist((firstTry) => ensure(file, firstTry), showStill))])
  .then(() => import(files[0]!))
  .then(
    () => {
      clearTimeout(late)
      still.remove()
    },
    // The files are here and will not start, which another download cannot change.
    async (error) => {
      await staying()
      showStill()
      throw error
    },
  )
