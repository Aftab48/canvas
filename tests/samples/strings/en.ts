// A strings file in miniature, for the test that each chunk carries only its own words.
const date = new Intl.DateTimeFormat('en-GB')

export const first = { title: 'Words of the first figure' }
export const second = { title: (iso: string) => `Words of the second figure, ${date.format(new Date(iso))}` }
export const shared = { reset: 'Words of both' }
