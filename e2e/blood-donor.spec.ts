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
// blood-donor figure 6: end
// blood-donor figure 7: begin
import { bloodDonorFigure7 } from '@/strings/en'

test.describe('figure 7, Run the whole request', () => {
  const { hospital, verdict, readouts, caption, groups, say, picker, again, rate, sieve } = bloodDonorFigure7
  const pinOf = (figure: Locator) => handleOf(figure, hospital.name)
  const rateOf = (figure: Locator) => figure.getByRole('slider', { name: rate, exact: true })
  const runAgain = (figure: Locator) => figure.getByRole('button', { name: again })
  const runs = (figure: Locator) => readout(figure, readouts.runs)
  const widest = (figure: Locator) => readout(figure, readouts.widest)
  const km = (value: number) => `${value}\u00a0km`
  /** The person who said yes, with a tick. The key has one too, and the pin is yellow but has no tick. */
  const firstYes = (figure: Locator) => figure.locator('.stage-layout:visible .stage-mark path[d^="M-3.6"]')
  const labels = (figure: Locator) => figure.locator('.stage-layout:visible .stage-label')

  test('gets its first yes after 26 minutes, after 40 on the next run, and after 26 again when it is reset', async ({ page }) => {
    const figure = await open(page, 7)
    await expect(verdictOf(figure)).toHaveText('First yes after 26 minutes')
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(widest(figure)).toHaveText(km(70))
    await expect(runs(figure)).toHaveText('1 of 1')
    await expect(captionOf(figure)).toHaveText(
      'Assuming 20% of people say yes, this O negative request asked 4 people and got its first yes from 54\u00a0km away; another run can end differently.',
    )
    await expect(descriptionOf(figure)).toHaveText(
      'The map from figure 1 with one run of a request drawn on it, for a patient who is O negative and assuming 20% of people say yes when asked. The hospital stands in the city. The search went out to 70 kilometres and asked 4 people. The first yes came after 26 minutes, from somebody who lives in the middle town, 54 kilometres from the hospital.',
    )
    await expect(firstYes(figure)).toHaveCount(1)
    const before = await drawn(figure)

    await runAgain(figure).click()
    await expect(verdictOf(figure)).toHaveText('First yes after 40 minutes')
    await expect(widest(figure)).toHaveText(km(100))
    await expect(runs(figure)).toHaveText('2 of 2')
    await expect(labels(figure).filter({ hasText: sieve.inRadius(km(100)) })).toBeVisible()
    await expect(descriptionOf(figure)).toContainText('from somebody who lives in the far town, 91 kilometres from the hospital.')
    await expect(spokenBy(figure)).toHaveText('First yes after 40 minutes. Widest circle 100 kilometres. Runs with a yes 2 of 2.')

    // The fourth run finds somebody in the first circle.
    await runAgain(figure).click()
    await runAgain(figure).click()
    await expect(verdictOf(figure)).toHaveText('First yes after 9 minutes')
    await expect(captionOf(figure)).toContainText(`asked 1 person and got its first yes from ${km(7)} away`)
    await expect(runs(figure)).toHaveText('4 of 4')

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(verdictOf(figure)).toHaveText('First yes after 26 minutes')
    await expect(pinOf(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('answers while the hospital is dragged, and counts runs from one place only', async ({ page }) => {
    const figure = await open(page, 7)
    await dragHospital(page, figure, 84, -30, { release: false })
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', 'In the far town')
    await expect(verdictOf(figure)).toHaveText('First yes after 16 minutes')
    await expect(widest(figure)).toHaveText(km(70))
    await page.mouse.up()
    await expect(spokenBy(figure)).toContainText(`${say('In the far town', 'O negative', '20%')}. First yes after 16 minutes.`)

    await runAgain(figure).click()
    await expect(runs(figure)).toHaveText(/ of 2$/)
    await pinOf(figure).press('ArrowLeft')
    await expect(runs(figure)).toHaveText(/ of 1$/)
  })

  test('ends with nobody at 0% and 5%, and finds somebody for O positive, all from the keyboard', async ({ page }) => {
    const figure = await open(page, 7)
    await runAgain(figure).focus()
    await page.keyboard.press('Enter')
    await expect(runs(figure)).toHaveText('2 of 2')
    await figure.getByRole('button', { name: 'Reset' }).press('Enter')

    await rateOf(figure).focus()
    await page.keyboard.press('Home')
    await expect(verdictOf(figure)).toHaveText(verdict(null))
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(runs(figure)).toHaveText('0 of 1')
    await expect(firstYes(figure)).toHaveCount(0)
    const facts = { group: groups['O-'], asked: 5, widest: km(100), away: '' }
    await expect(captionOf(figure)).toHaveText(caption['nobody-ever']({ ...facts, rate: '0%' }))
    await expect(descriptionOf(figure)).toContainText('asked 5 people. Nobody said yes.')
    await page.keyboard.press('ArrowRight')
    await expect(captionOf(figure)).toHaveText(caption.nobody({ ...facts, rate: '5%' }))

    await pick(figure, picker.signs['+'].spoken)
    await expect(verdictOf(figure)).toHaveText('First yes after 18 minutes')
    await expect(runs(figure)).toHaveText('1 of 1')
    await expect(widest(figure)).toHaveText(km(10))
    await expect(spokenBy(figure)).toContainText(`${say('In the city', 'O positive', '5%')}. First yes after 18 minutes.`)
    await expect(firstYes(figure)).toHaveCount(1)
  })

  test('comes to the far town with the arrow keys, and a run from there reaches the middle town', async ({ page }) => {
    const figure = await open(page, 7)
    await pinOf(figure).focus()
    for (const [key, times] of [['Shift+ArrowRight', 8], ['ArrowRight', 4], ['Shift+ArrowUp', 3]] as const)
      for (let i = 0; i < times; i++) await page.keyboard.press(key)
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', 'In the far town')
    await expect(verdictOf(figure)).toHaveText('First yes after 16 minutes')
    await expect(captionOf(figure)).toHaveText(
      caption['first-yes']({ group: groups['O-'], rate: '20%', asked: 4, widest: km(70), away: km(59) }),
    )
  })

  test('keeps its height on a phone, and nothing on the page scrolls sideways', async ({ page }) => {
    const figure = await open(page, 7)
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
      for (const key of ['Home', 'ArrowRight', 'End']) {
        await rateOf(figure).press(key)
        for (const letter of ['AB', 'O'])
          for (const sign of [picker.signs['+'].spoken, picker.signs['-'].spoken]) {
            await pick(figure, letter)
            await pick(figure, sign)
            await measure()
          }
      }
      // More runs than one digit can count.
      for (let i = 0; i < 10; i++) await runAgain(figure).click()
      await expect(runs(figure)).toHaveText('11 of 11')
      await measure()
      await figure.getByRole('button', { name: 'Reset' }).click()
      expect([...seen], `${width} px`).toEqual([expect.stringMatching(/^\d+ high, 0 over$/)])
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows one run to its first yes, its words and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-7')
      await expect(firstYes(figure)).toHaveCount(1)
      await expect(verdictOf(figure)).toHaveText('First yes after 26 minutes')
      await expect(captionOf(figure)).toHaveText(
        caption['first-yes']({ group: groups['O-'], rate: '20%', asked: 4, widest: km(70), away: km(54) }),
      )
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})
// blood-donor figure 7: end
