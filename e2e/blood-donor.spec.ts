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
import { bloodDonorFigure4 } from '@/strings/en'

test.describe('figure 4, Count the rare ones', () => {
  const { verdict, readouts, caption, groups, picker } = bloodDonorFigure4
  const [plus, minus] = [picker.signs['+'].spoken, picker.signs['-'].spoken]
  const share = (figure: Locator) => readout(figure, readouts.share)
  const firstCaption = 'Only the 2 O negative people in this crowd can give red cells to an O negative patient.'

  test('starts with 2 in 100 for O negative, and finds 37 for O positive and all 100 for AB positive', async ({ page }) => {
    const figure = await open(page, 4)
    await expect(verdictOf(figure)).toHaveText('2 in 100 can give')
    await expect(share(figure)).toHaveText('2.0%')
    await expect(captionOf(figure)).toHaveText(firstCaption)
    await expect(descriptionOf(figure)).toHaveText(
      'A crowd of 100 people whose blood groups follow a study of Indian blood donors. Of the 100, 2 can give red cells to a patient who is O negative. Counted by group, those who can give are O negative 2. The rest are O positive 35, A negative 1, A positive 22, B negative 2, B positive 31, AB negative 0 and AB positive 7.',
    )
    await expect(figure.locator('.figure-note')).toContainText('about 1 donor in 240')
    await expect(figure.locator('.figure-note')).toContainText('a study of 9,686 blood donors')
    // The people in yellow, and the mark of each group that can give.
    await expect.poll(() => found(figure)).toBe(2 + 1)
    const before = await drawn(figure)

    await pick(figure, plus)
    await expect(verdictOf(figure)).toHaveText('37 in 100 can give')
    await expect(share(figure)).toHaveText('37.1%')
    await expect(captionOf(figure)).toHaveText(caption['one-letter'](37))
    await expect.poll(() => found(figure)).toBe(37 + 2)
    await expect(spokenBy(figure)).toHaveText('O positive. 37 in 100 can give. Of the study’s donors 37.1%.')

    await pick(figure, 'AB')
    await expect(verdictOf(figure)).toHaveText('All 100 can give')
    await expect(share(figure)).toHaveText('100.0%')
    await expect(captionOf(figure)).toHaveText('Everyone in this crowd can give red cells to an AB positive patient.')
    await expect(descriptionOf(figure)).toHaveText(/those who can give are O negative 2, O positive 35, .* and AB positive 7\.$/)
    await expect.poll(() => found(figure)).toBe(100 + 8)

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(verdictOf(figure)).toHaveText('2 in 100 can give')
    await expect(figure.getByRole('radio', { name: 'O', exact: true })).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('gets to all 100 with the arrow keys', async ({ page }) => {
    const figure = await open(page, 4)
    await figure.getByRole('radio', { name: 'O', exact: true }).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(verdictOf(figure)).toHaveText('5 in 100 can give')
    await expect(captionOf(figure)).toHaveText(
      'An AB negative patient has 5 possible donors here, none of them AB negative.',
    )
    // Four groups can give, and the mark of one of them, AB negative, stands for nobody.
    await expect.poll(() => found(figure)).toBe(5 + 4)
    await figure.getByRole('radio', { name: minus, exact: true }).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(figure.getByRole('radio', { name: plus, exact: true })).toBeChecked()
    await expect(verdictOf(figure)).toHaveText('All 100 can give')
    await expect(spokenBy(figure)).toContainText('AB positive. All 100 can give.')
  })

  test('counts for all eight groups, and keeps its height on a phone', async ({ page }) => {
    const figure = await open(page, 4)
    // By letter and then sign, what tests/blood/essay.test.ts pins: how many, their share, how many groups, and the caption.
    const states = [
      ['A', '+', 60, '60.0%', 4, caption['two-letters'](60, groups['A+'], 'A')],
      ['A', '-', 3, '3.2%', 2, caption.negatives(3, groups['A-'])],
      ['B', '+', 70, '69.4%', 4, caption['two-letters'](70, groups['B+'], 'B')],
      ['B', '-', 4, '3.7%', 2, caption.negatives(4, groups['B-'])],
      ['AB', '+', 100, '100.0%', 8, caption.everybody(100, groups['AB+'])],
      ['AB', '-', 5, '5.4%', 4, caption['own-group-absent'](5, groups['AB-'])],
      ['O', '+', 37, '37.1%', 2, caption['one-letter'](37)],
      ['O', '-', 2, '2.0%', 1, firstCaption],
    ] as const
    for (const width of [340, 360, 412, 430, 480]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('.stage-narrow')).toBeVisible()
      const seen = new Set<string>()
      for (const [letter, sign, people, percent, marks, words] of states) {
        await pick(figure, letter)
        await pick(figure, sign === '+' ? plus : minus)
        await expect(verdictOf(figure)).toHaveText(people === 100 ? verdict.all(100) : verdict.some(people, 100))
        if (width === 360) {
          await expect(share(figure)).toHaveText(percent)
          await expect(captionOf(figure)).toHaveText(words)
          await expect.poll(() => found(figure)).toBe(people + marks)
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        seen.add(`${Math.round((await figure.boundingBox())!.height)} high, ${Math.max(0, overflow)} over`)
      }
      expect([...seen], `${width} px`).toEqual([expect.stringMatching(/^\d+ high, 0 over$/)])
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the crowd for an O negative patient, its words and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-4')
      await expect.poll(() => found(figure)).toBe(2 + 1)
      await expect(verdictOf(figure)).toHaveText('2 in 100 can give')
      await expect(share(figure)).toHaveText('2.0%')
      await expect(captionOf(figure)).toHaveText(firstCaption)
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
    })
  })
})
// blood-donor figure 4: end
// blood-donor figure 5: begin
// blood-donor figure 5: end
// blood-donor figure 6: begin
// blood-donor figure 6: end
// blood-donor figure 7: begin
// blood-donor figure 7: end
