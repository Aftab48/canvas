import './early'
import { ensure } from './files'

// scripts/islands.mjs writes this inline into <head>, with the names of the shell's files in data-needs, the entry
// first. It starts the entry, in place of a <script type="module" src>.
//
// Safari draws nothing on a page of under about 200 letters while a script tag or an import still waits for its file
// and some font is not loaded, and it counts a font that is declared and never used. The contents page is that short,
// so a script tag left it blank until all of React had arrived. A preload and a fetch do not hold Safari up.
const files = document.currentScript!.dataset.needs!

// The entry looks for figures in the page as soon as it runs. Unlike a script tag, an import does not wait for them.
const parsed = new Promise((resolve) => addEventListener('DOMContentLoaded', resolve))

void Promise.all([ensure(files, true), parsed]).then(() => import(files.split(' ')[0]!))
