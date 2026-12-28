import type { Locator, Page } from '@playwright/test'
import { meta } from '@/content/blood-donor/meta'
import { bloodDonorFigure1, site } from '@/strings/en'
import { expect, test } from './test'

const ESSAY = '/blood-donor'

/** Opens the essay, scrolls to a figure and waits until React runs it. */
async function open(page: Page, n: number) {
  await page.goto(ESSAY)
  const figure = page.locator(`#figure-${n}`)
  await figure.scrollIntoViewIfNeeded()
  await expect(page.locator(`[data-figure="blood-donor/${n}"]`)).toHaveAttribute('data-live', 'true')
  return figure
}

const handleOf = (figure: Locator, name: string) => figure.getByRole('slider', { name, exact: true })
const verdictOf = (figure: Locator) => figure.locator('.verdict')
const readout = (figure: Locator, label: string) => figure.locator('.readout').filter({ hasText: label }).locator('output')
const spokenBy = (figure: Locator) => figure.locator('[role=status]')
const captionOf = (figure: Locator) => figure.locator('p.figure-caption')
/** What a screen reader says for the drawing. */
const descriptionOf = (figure: Locator) => figure.locator('[id$=-description]')
const pick = (figure: Locator, name: string) => figure.getByRole('radio', { name, exact: true }).check()
/** How many people are drawn in yellow. Several share a path. */
const found = (figure: Locator) =>
  figure
    .locator('.stage-layout:visible svg.stage path.live')
    .evaluateAll((paths) => paths.reduce((sum, path) => sum + path.getAttribute('d')!.split('M').length - 1, 0))

/** Takes the hospital by its head and moves it this many kilometres over the map, which figures 1, 6 and 7 draw at one scale. */
async function dragHospital(page: Page, figure: Locator, east: number, south: number, { release = true } = {}) {
  const pin = handleOf(figure, bloodDonorFigure1.hospital.name)
  // The mouse only reaches what is on the screen.
  await figure.locator('.figure-stage').evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const stage = (await figure.locator('.stage-layout:visible').boundingBox())!
  const head = (await pin.boundingBox())!
  const km = page.viewportSize()!.width < 700 ? (stage.width * 2.5) / 360 : (stage.width * 4.4) / 880
  const [x, y] = [head.x + head.width / 2, head.y + head.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + east * km, y + south * km, { steps: 12 })
  if (release) await page.mouse.up()
}

/** Under the title: that this is a draft, and what the page is not. The words of the second line are the owner's. */
async function expectHeaderLines(page: Page) {
  const header = page.locator('.essay-header')
  const lines = [site.draft, 'This explains how matching works. Blood banks test every unit and decide eligibility at each donation.']
  for (const line of lines) await expect(header.getByText(line, { exact: true })).toBeVisible()
  await expect(header.locator('p').nth(-2)).toHaveText(lines[0]!)
  await expect(header.locator('p').last()).toHaveText(lines[1]!)
}

/** The figure as it is drawn, one element to a line, without what it has read out. */
const drawn = (figure: Locator) =>
  figure.evaluate((element) => {
    const copy = element.cloneNode(true) as Element
    copy.querySelector('[role=status]')!.textContent = ''
    // The order of the attributes and the spaces in a style depend on whether React wrote the element or changed it.
    const line = ({ tagName, attributes }: Element) =>
      [tagName, ...[...attributes].map(({ name, value }) => `${name}=${name === 'style' ? value.replace(/\s|;$/g, '') : value}`).sort()].join(' ')
    return [copy.textContent, ...[...copy.querySelectorAll('*')].map(line)].join('\n')
  })

test.describe('the page', () => {
  test('is a draft that search engines skip', async ({ page }) => {
    await page.goto(ESSAY)
    await expect(page).toHaveTitle(site.pageTitle(meta.title))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(meta.title)
    await expectHeaderLines(page)
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    // The figure comes first, before any explanation.
    await expect(page.locator('.essay-body > *').first()).toHaveAttribute('data-figure', 'blood-donor/1')
  })

  test('is "Coming" on the contents page, with no link and no drawing', async ({ page }) => {
    await page.goto('/')
    const row = page.locator('.contents-row').filter({ hasText: meta.title })
    await expect(row.locator('.contents-status')).toHaveText(site.coming)
    await expect(row.locator('a, svg, .contents-promise')).toHaveCount(0)
    await expect(page.locator(`a[href*="blood-donor"]`)).toHaveCount(0)
  })
})

test.describe('figure 1, Move the hospital', () => {
  const { hospital, verdict, readouts, caption, groups, say, picker } = bloodDonorFigure1
  const nearest = (figure: Locator) => readout(figure, readouts.nearest)
  const pinOf = (figure: Locator) => handleOf(figure, hospital.name)
  /** The nearest person, drawn once more so that the stem of the pin doesn't split them in two. */
  const inFrontOfStem = (figure: Locator) => figure.locator('.stage-layout:visible .stage-over circle.live')
  /** What tests/blood/essay.test.ts pins for O negative from the city. */
  const FROM_CITY = { donors: 300, compatible: 6, eligible: 5, inRadius: 3 }
  const KM = '35\u00a0km'

  test('finds 3 people from the city, 1 from the far town before the pin is let go, and 3 again after Reset', async ({ page }) => {
    const figure = await open(page, 1)
    await expect(verdictOf(figure)).toHaveText('3 people can be asked')
    await expect(nearest(figure)).toHaveText('6.6\u00a0km')
    await expect(captionOf(figure)).toHaveText(caption['some-suit'](FROM_CITY, groups['O-'], KM))
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', 'In the city')
    await expect(descriptionOf(figure)).toHaveText(
      'A map of an invented region, 140 by 100 kilometres, with a city, three towns and 300 donors. The hospital stands in the city, and the circle around it has a radius of 35 kilometres. The circle holds 3 people who can be asked for a patient who is O negative, and the nearest is 6.6 kilometres away.',
    )
    await expect.poll(() => found(figure)).toBe(3)
    const before = await drawn(figure)

    await dragHospital(page, figure, 84, -30, { release: false })
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', 'In the far town')
    await expect(verdictOf(figure)).toHaveText('1 person can be asked')
    await expect.poll(() => found(figure)).toBe(1)
    await expect(inFrontOfStem(figure)).toHaveCount(1)
    await expect(captionOf(figure)).toHaveText(caption['some-suit']({ ...FROM_CITY, inRadius: 1 }, groups['O-'], KM))
    await expect(spokenBy(figure)).toBeEmpty()
    await page.mouse.up()
    await expect(spokenBy(figure)).toContainText('In the far town, O negative. 1 person can be asked. Nearest ')

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(verdictOf(figure)).toHaveText('3 people can be asked')
    await expect(pinOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('makes the same trip with the arrow keys, where another sign finds 6', async ({ page }) => {
    const figure = await open(page, 1)
    await pinOf(figure).focus()
    for (const [key, times] of [['Shift+ArrowRight', 8], ['ArrowRight', 4], ['Shift+ArrowUp', 3]] as const)
      for (let i = 0; i < times; i++) await page.keyboard.press(key)
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', 'In the far town')
    await expect(verdictOf(figure)).toHaveText('1 person can be asked')
    await expect(nearest(figure)).toHaveText('2.9\u00a0km')
    await expect(spokenBy(figure)).toHaveText(`${say('In the far town', 'O negative')}. 1 person can be asked. Nearest 2.9 kilometres.`)

    await pick(figure, picker.signs['+'].spoken)
    await expect(verdictOf(figure)).toHaveText('6 people can be asked')
    await expect(nearest(figure)).toHaveText('1.7\u00a0km')
    const counts = { donors: 300, compatible: 111, eligible: 64, inRadius: 6 }
    await expect(captionOf(figure)).toHaveText(caption['some-suit'](counts, groups['O+'], KM))

    await pinOf(figure).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', 'In the far town')
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft')
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', '7 kilometres from the far town')
  })

  test('stops at the edge of its range, where nobody can be asked for O negative', async ({ page }) => {
    const figure = await open(page, 1)
    await pinOf(figure).focus()
    for (let i = 0; i < 5; i++) for (const key of ['Shift+ArrowLeft', 'Shift+ArrowUp']) await page.keyboard.press(key)
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', '52 kilometres from the city')
    await expect(verdictOf(figure)).toHaveText(verdict(0))
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(nearest(figure)).toHaveText(readouts.none)
    await expect(captionOf(figure)).toHaveText(caption.nobody({ ...FROM_CITY, inRadius: 0 }, groups['O-'], KM))
    await expect(descriptionOf(figure)).toContainText('The circle holds nobody who can be asked for a patient who is O negative.')
    await expect.poll(() => found(figure)).toBe(0)
  })

  test('finds 142 people for AB positive, whom everybody suits, and none of them hides the place of the pin', async ({ page }) => {
    const figure = await open(page, 1)
    await pick(figure, 'AB')
    await expect(verdictOf(figure)).toHaveText('8 people can be asked')
    await pick(figure, picker.signs['+'].spoken)
    await expect(verdictOf(figure)).toHaveText('142 people can be asked')
    await expect.poll(() => found(figure)).toBe(142)
    // The nearest of them stands on the hospital's doorstep.
    await expect(nearest(figure)).toHaveText('0.4\u00a0km')
    await expect(inFrontOfStem(figure)).toHaveCount(0)
    const counts = { donors: 300, compatible: 300, eligible: 191, inRadius: 142 }
    await expect(captionOf(figure)).toHaveText(caption['everybody-suits'](counts, groups['AB+'], KM))
    await expect(spokenBy(figure)).toContainText(`${say('In the city', 'AB positive')}. 142 people can be asked.`)
  })

  test('keeps its height on a phone, and nothing on the page scrolls sideways', async ({ page }) => {
    const figure = await open(page, 1)
    // The fonts of Linux and Android wrap a line elsewhere than those of Windows, so the widths on both sides count too.
    for (const width of [340, 360, 412, 430, 480]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('.stage-narrow')).toBeVisible()
      const seen = new Set<string>()
      const measure = async () => {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        seen.add(`${Math.round((await figure.boundingBox())!.height)} high, ${Math.max(0, overflow)} over`)
      }
      await measure()
      for (const letter of ['A', 'B', 'AB', 'O'])
        for (const sign of [picker.signs['+'].spoken, picker.signs['-'].spoken]) {
          await pick(figure, letter)
          await pick(figure, sign)
          await measure()
        }
      // Nobody in the circle, and the radius on its other side.
      await dragHospital(page, figure, -35, -38)
      await expect(verdictOf(figure)).toHaveText(verdict(0))
      await measure()
      await dragHospital(page, figure, 126, 80)
      await measure()
      await figure.getByRole('button', { name: 'Reset' }).click()
      expect([...seen], `${width} px`).toEqual([expect.stringMatching(/^\d+ high, 0 over$/)])
    }
  })
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('says under its title that it is a draft, and who decides about a donation', async ({ page }) => {
    await page.goto(ESSAY)
    await expectHeaderLines(page)
  })

  test('figure 1 shows the search from the city, its words and no control that would do nothing', async ({ page }) => {
    await page.goto(ESSAY)
    const figure = page.locator('#figure-1')
    await expect.poll(() => found(figure)).toBe(3)
    await expect(figure.locator('.stage-layout:visible .handle-look')).toBeVisible()
    await expect(verdictOf(figure)).toHaveText('3 people can be asked')
    await expect(captionOf(figure)).toHaveText(
      'Of 300 invented donors, 6 have a group that suits O negative, 5 of those pass the matching rules, and 3 of the 5 live within 35\u00a0km of the hospital.',
    )
    for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
  })
})

// blood-donor figure 2: begin
// blood-donor figure 2: end
// blood-donor figure 3: begin
// blood-donor figure 3: end
// blood-donor figure 4: begin
// blood-donor figure 4: end
// blood-donor figure 5: begin
// blood-donor figure 5: end
// blood-donor figure 6: begin
import { bloodDonorFigure6 } from '@/strings/en'

test.describe('figure 6, Widen the search', () => {
  const { handle, verdict, readouts, caption, groups, say, picker, note } = bloodDonorFigure6
  const edgeOf = (figure: Locator) => handleOf(figure, handle)
  const minutes = (figure: Locator) => readout(figure, readouts.minute)
  const inCircle = (figure: Locator) => readout(figure, readouts.inCircle)
  /** Not by its words, which the live region has too once the reader has been still. */
  const stepOf = (figure: Locator) => figure.locator('.stepper-count')
  /** The step that is on, as the time axis prints it. */
  const onAxis = (figure: Locator) => figure.locator('.stage-layout:visible .label-strong')
  /** Beside the map the axis is upright and has the units in its rows. Under the map they are in the names of the rows. */
  const axis = (page: Page, km: number, minute: number, asked: number) =>
    page.viewportSize()!.width < 700 ? [`${km}`, `${minute}`, `${asked}`] : [`${minute}\u00a0min`, `${km}\u00a0km, ${asked} asked`]
  /** What tests/blood/essay.test.ts pins for a group at a step. */
  const at = (group: keyof typeof groups, minute: number, km: number, asked: number, found: string, wait = 10) => ({
    group: groups[group],
    minute,
    km: `${km}\u00a0km`,
    asked,
    inCircle: found,
    more: asked === 1 ? '1 more person' : `${asked} more people`,
    wait,
    thin: 5,
  })

  /** Takes the edge of the circle and pulls it this many kilometres away from the hospital. */
  async function pullEdge(page: Page, figure: Locator, km: number, { release = true } = {}) {
    await figure.locator('.figure-stage').evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const stage = (await figure.locator('.stage-layout:visible').boundingBox())!
    const box = (await edgeOf(figure).boundingBox())!
    const perKm = page.viewportSize()!.width < 700 ? (stage.width * 2.5) / 360 : (stage.width * 4.4) / 880
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 0.9 * km * perKm, y - 0.436 * km * perKm, { steps: 10 })
    if (release) await page.mouse.up()
  }

  test('asks 3 people once the circle is pulled out to 35 km, 5 in all by the last one, and 40 with the other sign', async ({ page }) => {
    const figure = await open(page, 6)
    await expect(verdictOf(figure)).toHaveText('1 person asked so far')
    await expect(minutes(figure)).toHaveText('0\u00a0min')
    await expect(inCircle(figure)).toHaveText('1\u00a0person')
    await expect(captionOf(figure)).toHaveText(caption.thin(at('O-', 0, 10, 1, '1 person')))
    await expect(onAxis(figure)).toHaveText(axis(page, 10, 0, 1))
    await expect.poll(() => found(figure)).toBe(1)
    const before = await drawn(figure)

    await pullEdge(page, figure, 25, { release: false })
    await expect(edgeOf(figure)).toHaveAttribute('aria-valuetext', '35 kilometres')
    await expect(verdictOf(figure)).toHaveText('3 people asked so far')
    await expect.poll(() => found(figure)).toBe(2)
    await expect(stepOf(figure)).toHaveText('Step 2 of 4')
    await expect(spokenBy(figure)).toBeEmpty()
    await page.mouse.up()
    await expect(spokenBy(figure)).toHaveText(
      `${say('O negative', '35 kilometres')}. Step 2 of 4. 3 people asked so far. Since the request 10 minutes. Found in the circle 3 people.`,
    )
    await expect(captionOf(figure)).toHaveText(caption.new(at('O-', 10, 35, 2, '3 people')))
    await expect(onAxis(figure)).toHaveText(axis(page, 35, 10, 2))

    const next = figure.getByRole('button', { name: 'Next' })
    await next.click()
    await expect(captionOf(figure)).toHaveText(caption.new(at('O-', 20, 70, 1, '4 people')))
    await next.click()
    await expect(verdictOf(figure)).toHaveText('5 people asked in all')
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(edgeOf(figure)).toHaveAttribute('aria-valuetext', '100 kilometres')
    await expect(captionOf(figure)).toHaveText(caption.lastNew(at('O-', 30, 100, 1, '5 people')))
    await expect.poll(() => found(figure)).toBe(1)

    // Another patient keeps the circle.
    await pick(figure, picker.signs['+'].spoken)
    await expect(verdictOf(figure)).toHaveText('40 people asked in all')
    await expect(minutes(figure)).toHaveText('80\u00a0min')
    await expect(inCircle(figure)).toHaveText('64\u00a0people')
    await expect(captionOf(figure)).toHaveText(caption.lastOld(at('O+', 80, 100, 10, '64 people')))
    await expect.poll(() => found(figure)).toBe(10)

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(verdictOf(figure)).toHaveText('1 person asked so far')
    await expect(edgeOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('steps from circle to circle with the arrow keys, where up and right mean wider', async ({ page }) => {
    const figure = await open(page, 6)
    await edgeOf(figure).focus()
    for (const [key, km, asked] of [
      ['ArrowUp', 35, 3],
      ['ArrowRight', 70, 4],
      ['ArrowDown', 35, 3],
      ['ArrowLeft', 10, 1],
      ['Shift+ArrowUp', 100, 5],
      ['Home', 10, 1],
      ['End', 100, 5],
    ] as const) {
      await page.keyboard.press(key)
      await expect(edgeOf(figure)).toHaveAttribute('aria-valuetext', `${km} kilometres`)
      await expect(verdictOf(figure)).toHaveText(verdict[km === 100 ? 'inAll' : 'soFar'](asked === 1 ? '1 person' : `${asked} people`))
    }
    await expect(descriptionOf(figure)).toHaveText(
      'A map of an invented region, 140 by 100 kilometres, with a city, three towns and 300 donors. The hospital stands in the city, in the middle of four search circles with radii of 10, 35, 70 and 100 kilometres, and a time axis starts them at 0, 10, 20 and 30 minutes. The search for a patient who is O negative has reached the circle with a radius of 100 kilometres, which holds 5 people who can be asked. Asked now: 1. Asked earlier: 4. Not asked: 0.',
    )
  })

  test('waits an hour with 28 people in the first circle, and then asks people it had already circled', async ({ page }) => {
    const figure = await open(page, 6)
    await pick(figure, picker.signs['+'].spoken)
    await expect(verdictOf(figure)).toHaveText('10 people asked so far')
    await expect(captionOf(figure)).toHaveText(caption.full(at('O+', 0, 10, 10, '28 people', 60)))
    await expect(descriptionOf(figure)).toContainText('Asked now: 10. Asked earlier: 0. Not asked: 18.')
    const next = figure.getByRole('button', { name: 'Next' })
    await next.click()
    await expect(minutes(figure)).toHaveText('60\u00a0min')
    await expect(inCircle(figure)).toHaveText('51\u00a0people')
    await expect(captionOf(figure)).toHaveText(caption.mostlyOld(at('O+', 60, 35, 10, '51 people')))
    await expect(onAxis(figure)).toHaveText(axis(page, 35, 60, 10))
    await next.click()
    await expect(captionOf(figure)).toHaveText(caption.old(at('O+', 70, 70, 10, '58 people')))
    await expect.poll(() => found(figure)).toBe(10)
  })

  // One test for each width, because 32 states take a while.
  for (const width of [340, 360, 412, 430, 480])
    test(`keeps its height at ${width} px, at every step of every group, and scrolls nowhere sideways`, async ({ page }) => {
      const figure = await open(page, 6)
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('.stage-narrow')).toBeVisible()
      const seen = new Set<string>()
      for (const letter of ['O', 'A', 'B', 'AB'])
        for (const sign of [picker.signs['-'].spoken, picker.signs['+'].spoken]) {
          await pick(figure, letter)
          await pick(figure, sign)
          await edgeOf(figure).press('Home')
          for (const step of [1, 2, 3, 4]) {
            await expect(stepOf(figure)).toHaveText(`Step ${step} of 4`)
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
            seen.add(`${Math.round((await figure.boundingBox())!.height)} high, ${Math.max(0, overflow)} over`)
            await edgeOf(figure).press('ArrowUp')
          }
        }
      expect([...seen]).toEqual([expect.stringMatching(/^\d+ high, 0 over$/)])
    })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the first circle, all four on the time axis, and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-6')
      await expect.poll(() => found(figure)).toBe(1)
      await expect(figure.locator('.stage-layout:visible .handle-look')).toBeVisible()
      await expect(onAxis(figure)).toHaveText(axis(page, 10, 0, 1))
      await expect(verdictOf(figure)).toHaveText('1 person asked so far')
      await expect(captionOf(figure)).toHaveText(
        'Within 10\u00a0km of the hospital only 1 person can be asked for O negative, so the search widens after 10 minutes; with more than 5 it would wait an hour.',
      )
      await expect(figure.getByText(note(10), { exact: true })).toBeVisible()
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// blood-donor figure 6: end
// blood-donor figure 7: begin
// blood-donor figure 7: end
