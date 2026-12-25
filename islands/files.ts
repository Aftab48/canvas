/** Asks for a file the way an import does, so that the import which follows does not ask again. */
const preload = (file: string) =>
  new Promise<unknown>((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'modulepreload'
    link.href = file
    link.onload = resolve
    link.onerror = () => reject(new Error(`${file} did not load`))
    document.head.append(link)
  })

/** Asks for a file as plain data. Unlike a preload in Firefox or an import in Safari, this can fail and be repeated. */
async function download(file: string) {
  // Past the browser's cache, which can hold a 404 for the year that vercel.json gives every address in /_islands/.
  const response = await fetch(file, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`${file} answered ${response.status}`)
  await response.arrayBuffer()
}

/**
 * Resolves once all these files are there, and rejects if one is not. Every file has to be there before anything is
 * imported, because Safari never asks again for a file that failed once while another module was importing it.
 */
export const ensure = (files: string, firstTry: boolean) =>
  Promise.all(
    files
      .split(' ')
      .map(firstTry && document.createElement('link').relList.supports('modulepreload') ? preload : download),
  )

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** When a link or a reload last began to take the page away. */
let leftAt = -Infinity
addEventListener('beforeunload', () => (leftAt = performance.now()))

/**
 * Resolves once it is plain that the page is here to stay, and never on a page that goes. Wait for it after a failure,
 * before anything is said, shown or tried again.
 *
 * Safari and Firefox drop every file that is still on its way as soon as the reader follows a link or reloads, and the
 * old page looks on until the next one answers. A dropped file looks like any other failure. Sometimes the page stays
 * after all, because the link was a download, so ten seconds later a failure counts again. An iPhone doesn't say that a
 * page is being left. There the first second has to do, which is enough unless the next page is slow.
 */
export async function staying() {
  do await pause(1000)
  while (performance.now() - leftAt < 10_000)
}

/**
 * Tries until it works, and waits 1, 2, 4, 8 and from then on 16 seconds in between. `onFailure` hears of each failure
 * a second after it, and on a page that is being left it hears nothing.
 */
export async function persist<T>(attempt: (firstTry: boolean) => Promise<T>, onFailure: (error: unknown) => void) {
  for (let wait = 1000; ; wait = Math.min(wait * 2, 16_000)) {
    try {
      return await attempt(wait === 1000)
    } catch (error) {
      await staying()
      onFailure(error)
      await pause(wait - 1000)
    }
  }
}
