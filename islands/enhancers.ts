import { print } from './print'
import { terms } from './terms'

/**
 * REGISTER ENHANCERS HERE.
 *
 * An enhancer is a small plain-JavaScript helper for markup the server rendered outside any figure, such as the
 * definitions that kit/Term.tsx writes. Give each one its own file in islands/, export a function, and call it
 * below. It runs once per page, after the HTML has been read.
 *
 * Every page downloads this code, so it counts against the shell's 90 kB. Import neither React nor strings/en.ts:
 * words an enhancer needs belong in the markup, for example in a data attribute.
 */
export function enhance() {
  terms()
  print()
}
