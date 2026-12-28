import type { Locator, Page } from '@playwright/test'
import { meta } from '@/content/blood-donor/meta'
import { type Rule, RULES } from '@/lib/blood'
import { bloodDonorFigure1, bloodDonorFigure2, bloodDonorFigure3, bloodDonorFigure4, bloodDonorFigure5, bloodDonorFigure6, bloodDonorFigure7, site } from '@/strings/en'
import { expect, test } from './test'
import * as blood from '@/lib/blood'

const ESSAY = '/blood-donor'
/** Until the medical review is done. These tests then expect the page to be like any other essay's. */
const DRAFT = meta.status === 'unlisted'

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
    .locator('.stage-layout:visible svg.stage:not(.stage-old) path.live')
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

/** Under the title: that this is a draft, for as long as it is one, and what the page is not. The words of the last line are the owner's. */
async function expectHeaderLines(page: Page) {
  const header = page.locator('.essay-header')
  const line = 'This explains how matching works. Blood banks test every unit and decide eligibility at each donation.'
  await expect(header.locator('p').last()).toHaveText(line)
  await expect(header.getByText(line, { exact: true })).toBeVisible()
  await expect(header.getByText(site.draft, { exact: true })).toHaveCount(DRAFT ? 1 : 0)
  if (DRAFT) await expect(header.locator('p').nth(-2)).toHaveText(site.draft)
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
  test('is a draft that search engines skip, until it is reviewed', async ({ page }) => {
    await page.goto(ESSAY)
    await expect(page).toHaveTitle(site.pageTitle(meta.title))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(meta.title)
    await expectHeaderLines(page)
    await expect(page.locator('meta[name=robots][content*=noindex]')).toHaveCount(DRAFT ? 1 : 0)
    // The figure comes right after the opening, before any explanation.
    await expect(page.locator('.essay-body > *').nth(1)).toHaveAttribute('data-figure', 'blood-donor/1')
  })

  test('is "Coming" on the contents page, with no link and no drawing', async ({ page }) => {
    test.skip(!DRAFT, 'e2e/shell.spec.ts checks the rows of the published essays')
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

  test('says under its title whether it is a draft, and who decides about a donation', async ({ page }) => {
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

// Under a name of its own, so that no import of another figure's tests can clash with it.

test.describe('figure 2, Who can give to whom', () => {
  const { handle, given, caption, groups, short, key, names } = bloodDonorFigure2
  const frameHandle = (figure: Locator) => handleOf(figure, handle)
  const stage = (figure: Locator) => figure.locator('.stage-layout:visible')
  /** A column by the short name over it. The names of the rows come after those of the columns. */
  const columnOf = (figure: Locator, group: blood.BloodGroup) => stage(figure).locator('.stage-label').getByText(short(group), { exact: true }).first()
  const boxOf = async (part: Locator) => (await part.boundingBox())!
  const middleOf = async (part: Locator) => {
    const { x, y, width, height } = await boxOf(part)
    return { x: x + width / 2, y: y + height / 2 }
  }
  /** Whether the frame stands round the name of this column. */
  const frames = async (figure: Locator, group: blood.BloodGroup) => {
    const [frame, name] = [await boxOf(stage(figure).locator('svg.stage:not(.stage-old) > .key-plate > path').last()), await middleOf(columnOf(figure, group))]
    return Math.abs(frame.x + frame.width / 2 - name.x) < 2 && frame.y < name.y && frame.y + frame.height > name.y
  }
  const RED_AT_REST =
    'By the ordinary rule an O negative patient takes red cells from O negative donors only, although those donors can give to all eight groups.'

  test('the frame goes with its handle to AB positive, who can take from all 8, and from 2 for plasma', async ({ page }) => {
    const figure = await open(page, 2)
    await expect(verdictOf(figure)).toHaveText('1 of the 8 groups can give')
    await expect(captionOf(figure)).toHaveText(RED_AT_REST)
    await expect(frameHandle(figure)).toHaveAttribute('aria-valuetext', 'O negative')
    await expect(descriptionOf(figure)).toHaveText(
      'A grid of the eight blood groups, donors down the side and patients along the top, with a tick where the donor’s red cells suit the patient. O negative donors have a tick in every column. AB positive patients have a tick in every row. The frame is on O negative patients, who have 1 tick, from O negative donors.',
    )
    expect(await found(figure)).toBe(0)
    expect(await frames(figure, 'O-')).toBe(true)
    const before = await drawn(figure)

    await stage(figure).evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const from = await middleOf(frameHandle(figure))
    const [a, b, last] = [await middleOf(columnOf(figure, 'A+')), await middleOf(columnOf(figure, 'B-')), await middleOf(columnOf(figure, 'AB+'))]
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    // Between two columns: the frame stands on the nearer one, and the stem still joins it to the handle.
    const between = { x: a.x + (b.x - a.x) * 0.4, y: from.y }
    await page.mouse.move(between.x, between.y, { steps: 6 })
    await expect(verdictOf(figure)).toHaveText('4 of the 8 groups can give')
    expect(await frames(figure, 'A+')).toBe(true)
    const [frame, stem] = [await boxOf(stage(figure).locator('svg.stage:not(.stage-old) > .key-plate > path').last()), await boxOf(stage(figure).locator('.stage-over').last().locator('path'))]
    expect(Math.abs(stem.x + stem.width / 2 - between.x)).toBeLessThan(2)
    expect(stem.x).toBeGreaterThan(frame.x)
    expect(stem.x + stem.width).toBeLessThan(frame.x + frame.width)
    expect(Math.abs(stem.y + stem.height - frame.y)).toBeLessThan(3)

    await page.mouse.move(last.x, last.y, { steps: 6 })
    await expect(verdictOf(figure)).toHaveText('All 8 groups can give')
    expect(await found(figure)).toBe(8)
    await expect(spokenBy(figure)).toBeEmpty()
    await page.mouse.up()
    expect(await frames(figure, 'AB+')).toBe(true)
    await expect(captionOf(figure)).toHaveText('An AB positive patient can take red cells from donors of all eight groups.')
    await expect(spokenBy(figure)).toHaveText('AB positive, red cells. All 8 groups can give.')

    await pick(figure, given.options.plasma)
    await expect(verdictOf(figure)).toHaveText('2 of the 8 groups can give')
    expect(await found(figure)).toBe(2)
    await expect(captionOf(figure)).toHaveText(caption['plasma-own']('AB'))

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(verdictOf(figure)).toHaveText('1 of the 8 groups can give')
    await expect(frameHandle(figure)).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('takes seven presses of the right arrow to AB positive, and says what changed when the verdict does not', async ({ page }) => {
    const figure = await open(page, 2)
    await frameHandle(figure).focus()
    for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight')
    await expect(verdictOf(figure)).toHaveText('All 8 groups can give')
    await expect(frameHandle(figure)).toHaveAttribute('aria-valuetext', 'AB positive')

    await page.keyboard.press('Home')
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
    await expect(spokenBy(figure)).toHaveText('A positive, red cells. 4 of the 8 groups can give.')
    await pick(figure, given.options.plasma)
    await expect(spokenBy(figure)).toHaveText('A positive, plasma. 4 of the 8 groups can give.')
    await expect(captionOf(figure)).toHaveText('An A patient can take plasma from A and AB donors, and the plus or minus makes no difference.')
  })

  test('marks the donors that lib/blood gives for every patient, in red cells and in plasma', async ({ page }) => {
    const figure = await open(page, 2)
    /** The rows with yellow in the frame, from the top. */
    const rows = () =>
      stage(figure)
        .locator('svg.stage:not(.stage-old) > .key-plate')
        .evaluate((svg) => {
          const at = [...(svg.querySelector('path.live')?.getAttribute('d') ?? '').matchAll(/M\S+ ([\d.]+)h/g)].map(([, y]) => Number(y))
          const [grid] = svg.querySelectorAll('path')
          const { y: top, height } = (grid as SVGPathElement).getBBox()
          return at.map((y) => Math.floor(((y - top) / height) * 8))
        })
    for (const component of ['plasma', 'red-cells'] as const) {
      await pick(figure, given.options[component])
      await frameHandle(figure).focus()
      await page.keyboard.press('Home')
      for (const patient of blood.BLOOD_GROUPS) {
        await expect(frameHandle(figure)).toHaveAttribute('aria-valuetext', groups[patient])
        expect(await rows(), `${patient}, ${component}`).toEqual(blood.donorsFor(patient, component).map((donor) => blood.BLOOD_GROUPS.indexOf(donor)))
        await page.keyboard.press('ArrowRight')
      }
    }
  })

  test('a tap on a column brings the frame there, and a tap beside the grid does nothing', async ({ page }) => {
    const figure = await open(page, 2)
    await stage(figure).evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const [name, { y, height }] = [await middleOf(columnOf(figure, 'B-')), await boxOf(stage(figure))]
    await page.mouse.click(name.x, y + height * 0.6)
    await expect(frameHandle(figure)).toHaveAttribute('aria-valuetext', 'B negative')
    await expect(verdictOf(figure)).toHaveText('2 of the 8 groups can give')
    // The names of the donors, and above the frame.
    for (const at of [{ x: (await boxOf(stage(figure))).x + 20, y: y + height * 0.6 }, { x: (await middleOf(columnOf(figure, 'A-'))).x, y: y + 6 }])
      await page.mouse.click(at.x, at.y)
    await expect(frameHandle(figure)).toHaveAttribute('aria-valuetext', 'B negative')
  })

  test('keeps its height on a phone, and nothing on the page scrolls sideways', async ({ page }) => {
    const figure = await open(page, 2)
    for (const width of [340, 360, 412, 430, 480]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('.stage-narrow')).toBeVisible()
      const seen = new Set<string>()
      for (const component of ['red-cells', 'plasma'] as const) {
        await pick(figure, given.options[component])
        await expect(figure.locator('.figure-key .key-line:not(.key-room)')).toHaveText(key[component].map((line) => new RegExp(line)))
        await frameHandle(figure).focus()
        await page.keyboard.press('Home')
        for (let i = 0; i < 8; i++) {
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          seen.add(`${Math.round((await figure.boundingBox())!.height)} high, ${Math.max(0, overflow)} over`)
          await page.keyboard.press('ArrowRight')
        }
      }
      expect([...seen], `${width} px`).toEqual([expect.stringMatching(/^\d+ high, 0 over$/)])
    }
  })

  test('names its full rows and columns on the wide drawing, and in the key on a phone', async ({ page }) => {
    const figure = await open(page, 2)
    for (const [width, isWide] of [[1280, true], [720, true], [360, false]] as const) {
      await page.setViewportSize({ width, height: 900 })
      await expect(figure.locator(isWide ? '.stage-wide' : '.stage-narrow')).toBeVisible()
      for (const component of ['plasma', 'red-cells'] as const) {
        await pick(figure, given.options[component])
        for (const [i, name] of names[component].entries()) {
          await expect(stage(figure).getByText(name)).toHaveCount(isWide ? 1 : 0)
          await expect(figure.locator('.figure-key li').nth(i)).toBeVisible({ visible: !isWide })
        }
      }
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows both full lines of ticks, the frame on O negative and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-2')
      await expect(stage(figure).locator('.handle-look')).toBeVisible()
      expect(await frames(figure, 'O-')).toBe(true)
      expect(await found(figure)).toBe(0)
      await expect(verdictOf(figure)).toHaveText('1 of the 8 groups can give')
      await expect(captionOf(figure)).toHaveText(RED_AT_REST)
      for (const control of await figure.locator('button, input, [role=slider]').all()) await expect(control).toBeHidden()
    })
  })
})

test.describe('figure 3, Mix two bloods', () => {
  const { pickers, names, verdict, caption, groups, say, key } = bloodDonorFigure3
  type Person = keyof typeof pickers
  const letter = (figure: Locator, who: Person, name: string) =>
    figure.getByRole('group', { name: pickers[who].label, exact: true }).getByRole('radio', { name, exact: true })
  const sign = (figure: Locator, who: Person, name: '+' | '-') =>
    figure.getByRole('radio', { name: pickers[who].signs[name].spoken, exact: true })
  /** Picks both groups, by the names that lib/blood gives them. */
  const mix = async (figure: Locator, donor: string, patient: string) => {
    for (const [who, group] of [['donor', donor], ['patient', patient]] as const) {
      await letter(figure, who, group.slice(0, -1)).check()
      await sign(figure, who, group.slice(-1) as '+' | '-').check()
    }
  }
  const stage = (figure: Locator) => figure.locator('.stage-layout:visible')
  const crosses = (figure: Locator) => stage(figure).locator('.mark.fault')
  /** Every antibody of one shape: in the patient's plasma, locked on to a cell and floating free. */
  const antibodies = (figure: Locator, marker: 'A' | 'B') =>
    stage(figure).locator(`svg.stage path[d^="${{ A: 'M-9 -4L', B: 'M-8 -2V' }[marker]}"]`)
  const plate = (figure: Locator) => stage(figure).locator('.label-live')
  /** The hatching learns the size of the stage a moment after the figure wakes up, and only then has its final pitch. */
  const hatched = (figure: Locator) =>
    expect
      .poll(() =>
        stage(figure).evaluate((layout) => {
          const { a, b } = layout.querySelector<SVGSVGElement>('svg.stage')!.getScreenCTM()!
          const scale = Math.round(10_000 / Math.hypot(a, b)) / 10_000
          return layout.querySelector('pattern')!.getAttribute('patternTransform')!.startsWith(`scale(${scale})`)
        }),
      )
      .toBe(true)
  const later = (figure: Locator) => figure.locator('.figure-key li').filter({ hasText: key.later })

  test('attacks A cells in O plasma, lets O cells be, warns about D for a negative patient, and Reset starts over', async ({ page }) => {
    const figure = await open(page, 3)
    await expect(verdictOf(figure)).toHaveText('Not compatible')
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'fault')
    await expect(captionOf(figure)).toHaveText(
      'The donor’s cells carry A, which the patient’s own cells lack, so antibodies already in the plasma lock on to it.',
    )
    await expect(descriptionOf(figure)).toHaveText(
      'The donor is A positive, and their red cells carry A and D markers. The patient is O positive: their own cells carry D, and their plasma holds antibodies shaped to fit A and B. In the mixture below, the antibodies to A have locked on to the donor’s cells, which are hatched and crossed.',
    )
    await expect(plate(figure)).toHaveCount(0)
    await hatched(figure)
    const before = await drawn(figure)

    await letter(figure, 'donor', 'O').check()
    await expect(verdictOf(figure)).toHaveText('Compatible')
    await expect(verdictOf(figure)).toHaveAttribute('data-tone', 'pass')
    await expect(crosses(figure)).toHaveCount(0)
    await expect(captionOf(figure)).toHaveText(caption['same-markers']())
    await expect(plate(figure)).toHaveText(names.donor(groups['O+']))
    await expect(later(figure)).toBeHidden()
    await expect(spokenBy(figure)).toHaveText('Donor O positive, patient O positive. Compatible.')

    await sign(figure, 'patient', '-').check()
    await expect(verdictOf(figure)).toHaveText('No attack yet, but usually avoided')
    await expect(verdictOf(figure)).not.toHaveAttribute('data-tone')
    await expect(crosses(figure)).toHaveCount(0)
    await expect(captionOf(figure)).toHaveText(caption['d-is-new']())
    await expect(plate(figure)).toHaveText(names.patient(groups['O-']))
    await expect(later(figure)).toBeVisible()
    await expect(descriptionOf(figure)).toContainText('A dashed outline stands for an antibody to D')
    await expect(spokenBy(figure)).toHaveText(`${say(groups['O+'], groups['O-'])}. ${verdict.sensitises}.`)

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(verdictOf(figure)).toHaveText(verdict.attacked)
    await expect(letter(figure, 'donor', 'A')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('comes to the same three verdicts with the arrow keys, and says each pair that it passes', async ({ page }) => {
    const figure = await open(page, 3)
    await letter(figure, 'donor', 'A').focus()
    await page.keyboard.press('ArrowRight')
    await expect(letter(figure, 'donor', 'B')).toBeFocused()
    // Another pair with the same verdict isn't silent.
    await expect(spokenBy(figure)).toHaveText('Donor B positive, patient O positive. Not compatible.')
    for (const name of ['AB', 'O']) {
      await page.keyboard.press('ArrowRight')
      await expect(letter(figure, 'donor', name)).toBeChecked()
    }
    await expect(verdictOf(figure)).toHaveText(verdict.clear)
    await sign(figure, 'patient', '+').focus()
    await page.keyboard.press('ArrowRight')
    await expect(sign(figure, 'patient', '-')).toBeChecked()
    await expect(sign(figure, 'donor', '+')).toBeChecked()
    await expect(verdictOf(figure)).toHaveText(verdict.sensitises)
  })

  test('locks an antibody on to each marker that one fits, and lets the others float', async ({ page }) => {
    const figure = await open(page, 3)
    const cells = page.viewportSize()!.width < 700 ? 2 : 3
    await hatched(figure)
    const atRest = await stage(figure).locator('svg.stage').innerHTML()
    /** One of each kind stands in the patient's plasma. The rest are in the mixture. */
    const expectMixed = async (a: number, b: number) => {
      await expect(antibodies(figure, 'A')).toHaveCount(a)
      await expect(antibodies(figure, 'B')).toHaveCount(b)
    }
    await expectMixed(1 + 3 * cells, 1 + 4)
    await expect(crosses(figure)).toHaveCount(cells)

    await mix(figure, 'AB+', 'O-')
    await expectMixed(1 + 2 * cells, 1 + 2 * cells)
    await expect(crosses(figure)).toHaveCount(cells)
    await expect(captionOf(figure)).toHaveText(caption['attacked-and-d']('A and B'))

    await mix(figure, 'O-', 'O-')
    await expectMixed(1 + 2, 1 + 2)
    await expect(captionOf(figure)).toHaveText(caption['no-markers']())
    await expect(stage(figure).getByText(names.bare, { exact: true })).toHaveCount(2)

    await mix(figure, 'AB+', 'AB+')
    await expectMixed(0, 0)
    await expect(captionOf(figure)).toHaveText(caption['no-antibodies']())
    await expect(stage(figure).getByText(names.noAntibodies)).toBeVisible()

    // The one that this patient may make later stands beside the way into the vessel, because it isn't in the plasma yet.
    await mix(figure, 'A+', 'AB-')
    const [later, pours] = [(await stage(figure).locator('svg.stage path.line-past').boundingBox())!, (await stage(figure).locator('path.line-route').boundingBox())!]
    expect(later.x).toBeGreaterThan(pours.x + pours.width)

    // The antibodies have closed in on the markers after each of these picks, and end up exactly where they were.
    await mix(figure, 'A+', 'O+')
    await expect.poll(() => stage(figure).locator('svg.stage').innerHTML()).toBe(atRest)
  })

  test('keeps its height on a phone, with a verdict of one line, and nothing on the page scrolls sideways', async ({ page }) => {
    const figure = await open(page, 3)
    // The fonts of Linux and Android wrap a line elsewhere than those of Windows, so the widths on both sides count too.
    for (const width of [340, 360, 412, 430, 480]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator('.stage-narrow')).toBeVisible()
      const seen = new Set<string>()
      const measure = async () => {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        const lines = Math.round((await verdictOf(figure).boundingBox())!.height / 24)
        seen.add(`${Math.round((await figure.boundingBox())!.height)} high, ${lines} line, ${Math.max(0, overflow)} over`)
      }
      await measure()
      // One pair for each caption, and both markers under attack, which is the longest form of the first two.
      for (const [donor, patient] of [['O+', 'O+'], ['AB+', 'O+'], ['O+', 'O-'], ['AB+', 'O-'], ['AB-', 'O-'], ['O-', 'O-'], ['O-', 'AB-']] as const) {
        await mix(figure, donor, patient)
        await expect(verdictOf(figure)).toBeVisible()
        await measure()
      }
      await figure.getByRole('button', { name: 'Reset' }).click()
      expect([...seen], `${width} px`).toEqual([expect.stringMatching(/^\d+ high, 1 line, 0 over$/)])
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the attack, its words and no control that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-3')
      await expect(crosses(figure)).toHaveCount(page.viewportSize()!.width < 700 ? 2 : 3)
      await expect(verdictOf(figure)).toHaveText('Not compatible')
      await expect(captionOf(figure)).toHaveText(caption.attacked('A', false))
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
    })
  })
})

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

test.describe('figure 5, Apply the rules', () => {
  const { switches, rules, caption, key, say } = bloodDonorFigure5
  const switchOf = (figure: Locator, rule: Rule) => figure.getByRole('switch', { name: switches[rule] })
  /** How many people are drawn with a plain ring, which is one path, as the dashed ones are. */
  const rings = (figure: Locator, kind: 'plain' | 'dashed') =>
    figure
      .locator(`.stage-layout:visible svg.stage path.solid${kind === 'plain' ? ':not([class*=line])' : '.line-past'}`)
      .evaluateAll((paths) => paths.reduce((sum, path) => sum + (path.getAttribute('d')!.match(/M/g) ?? []).length, 0))
  /** The numbers in the circles, in the order of the people. `on-signal` is for those who are drawn in yellow. */
  const numbers = async (figure: Locator, className: 'label-soft' | 'on-signal') =>
    (await figure.locator(`.stage-layout:visible .stage-label.${className}`).allTextContents()).join('')
  /** Who is stopped by which rule, as tests/blood/essay.test.ts pins it row by row, with a 0 for a plain ring. */
  const AT_REST = [
    ...['103000000100', '044003003000', '100004000003', '123033140504', '050024300020'],
    ...['100430006100', '350400040014', '001603101400', '014040000001', '420'],
  ]
    .join('')
    .replaceAll('0', '')

  test('leaves 64 of 111, brings ten back when the wait between donations goes off, and leaves 64 after Reset', async ({ page }) => {
    const figure = await open(page, 5)
    await expect(verdictOf(figure)).toHaveText('64 of 111 can be asked')
    await expect(captionOf(figure)).toHaveText(caption['all-on'](64, 111, 4))
    await expect(descriptionOf(figure)).toHaveText(
      'Circles in rows stand for the 111 invented donors whose red cells suit an O positive patient. The rules that are on leave 64 who can be asked. The other 47 are dashed, and each holds the number of the first rule that stopped that person: rule 1 stops 13, rule 2 stops 4, rule 3 stops 11, rule 4 stops 14, rule 5 stops 3 and rule 6 stops 2.',
    )
    expect(await numbers(figure, 'label-soft')).toBe(AT_REST)
    expect([await rings(figure, 'plain'), await rings(figure, 'dashed'), await found(figure)]).toEqual([64, 47, 0])
    const before = await drawn(figure)

    await switchOf(figure, 'gap').click()
    await expect(verdictOf(figure)).toHaveText('74 of 111 can be asked')
    await expect(captionOf(figure)).toHaveText(caption.off(rules.gap, 10, 4))
    expect([await rings(figure, 'plain'), await rings(figure, 'dashed'), await found(figure)]).toEqual([64, 37, 10])
    expect(await numbers(figure, 'on-signal')).toBe('4444444444')
    // Four more people had waited too short a time, but another rule stops them as well.
    expect(await numbers(figure, 'label-soft')).not.toContain('4')
    await expect(descriptionOf(figure)).toContainText('rule 3 stops 11, rule 5 stops 7 and rule 6 stops 2.')
    await expect(spokenBy(figure)).toHaveText(`${say(switches.gap, false)}. 74 of 111 can be asked.`)

    await figure.getByRole('button', { name: 'Reset' }).click()
    await expect(verdictOf(figure)).toHaveText('64 of 111 can be asked')
    await expect(switchOf(figure, 'approved')).toBeFocused()
    await expect.poll(() => drawn(figure)).toBe(before)
  })

  test('does the same from the keyboard, and marks in yellow only what the last switch brought back', async ({ page }) => {
    const figure = await open(page, 5)
    await figure.getByRole('button', { name: 'Reset' }).focus()
    for (const rule of RULES.slice(0, 4)) {
      await page.keyboard.press('Tab')
      await expect(switchOf(figure, rule)).toBeFocused()
    }
    await page.keyboard.press('Space')
    await expect(verdictOf(figure)).toHaveText('74 of 111 can be asked')
    expect(await found(figure)).toBe(10)

    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await expect(switchOf(figure, 'haemoglobin')).not.toBeChecked()
    await expect(verdictOf(figure)).toHaveText('81 of 111 can be asked')
    await expect(captionOf(figure)).toHaveText(caption.off(rules.haemoglobin, 7, 5))
    expect(await numbers(figure, 'on-signal')).toBe('5555555')

    await page.keyboard.press('Space')
    await expect(verdictOf(figure)).toHaveText('74 of 111 can be asked')
    await expect(captionOf(figure)).toHaveText(caption.on(rules.haemoglobin, 7))
    expect(await found(figure)).toBe(0)
    await expect(spokenBy(figure)).toHaveText(`${say(switches.haemoglobin, true)}. 74 of 111 can be asked.`)

    // With all six on again the figure makes its whole point again.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Space')
    await expect(captionOf(figure)).toHaveText(caption['all-on'](64, 111, 4))
  })

  test('leaves all 111 with every rule off, 17 of whom gave blood too recently', async ({ page }) => {
    const figure = await open(page, 5)
    for (const rule of RULES) await switchOf(figure, rule).click()
    await expect(verdictOf(figure)).toHaveText('111 of 111 can be asked')
    await expect(captionOf(figure)).toHaveText(caption['all-off'](rules.tests, 111, 17))
    await expect(descriptionOf(figure)).toContainText('No rule is on, so all of them can be asked.')
    expect(await rings(figure, 'dashed')).toBe(0)
  })

  test('keeps its height, and nothing on the page scrolls sideways', async ({ page }) => {
    const figure = await open(page, 5)
    for (const width of [340, 360, 412, 430, 480, 760, 1280]) {
      await page.setViewportSize({ width, height: 740 })
      await expect(figure.locator(width < 700 ? '.stage-narrow' : '.stage-wide')).toBeVisible()
      const seen = new Set<string>()
      const measure = async () => {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        seen.add(`${Math.round((await figure.boundingBox())!.height)} high, ${Math.max(0, overflow)} over`)
      }
      await measure()
      // Each rule off and on again from all six, and then one after the other until none is left.
      for (const rule of [...RULES.flatMap((one) => [one, one]), ...RULES]) {
        const wasOn = await switchOf(figure, rule).isChecked()
        await switchOf(figure, rule).click()
        await expect(switchOf(figure, rule)).toBeChecked({ checked: !wasOn })
        await measure()
      }
      await figure.getByRole('button', { name: 'Reset' }).click()
      expect([...seen], `${width} px`).toEqual([expect.stringMatching(/^\d+ high, 0 over$/)])
    }
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('shows who is stopped with all six rules on, their names, and no switch that would do nothing', async ({ page }) => {
      await page.goto(ESSAY)
      const figure = page.locator('#figure-5')
      await expect(verdictOf(figure)).toHaveText('64 of 111 can be asked')
      await expect(captionOf(figure)).toHaveText(
        'These six rules from Haemologix leave 64 of the 111 invented donors whose red cells suit an O positive patient, and rule 4, the wait between donations, stops the most.',
      )
      expect(await numbers(figure, 'label-soft')).toBe(AT_REST)
      await expect(figure.locator('.figure-key .balloon')).toHaveText(['1', '2', '3', '4', '5', '6'])
      await expect(figure.locator('.figure-key li > span:last-child')).toHaveText([
        'The donor’s registration is approved',
        'Aged 18 to 65',
        'At least 50 kg (India’s national minimum is 45 kg for a 350 ml donation)',
        '90 days since the last donation for men, 120 for women',
        'Haemoglobin of at least 13.0 g/dL for men and 12.5 for women (the national minimum is 12.5 for everyone)',
        'Every test result on file is negative',
        key.passes,
        key.stopped,
      ])
      for (const control of await figure.locator('button, input').all()) await expect(control).toBeHidden()
    })
  })
})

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
      'The map from figure 1 with one run of a request drawn on it, for a patient who is O negative and assuming 20% of people say yes when asked. The hospital stands in the city, and the search went out to 70 kilometres. Rows count who is left at each stage: 300 donors, 6 with the right group, 5 who pass the rules, 4 within 70 kilometres, 4 asked and 1 who would say yes. The first yes came after 26 minutes, from somebody who lives in the middle town, 54 kilometres from the hospital.',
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
    await expect(descriptionOf(figure)).toContainText('5 asked and 0 who would say yes. Nobody said yes.')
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
    /** Who was asked and stands behind the pin's stem: they are drawn again in front of it. */
    const onStem = figure.locator('.stage-layout:visible .stage-over path.dots:not(.line-context)')
    await expect(onStem).toHaveAttribute('d', '')
    await pinOf(figure).focus()
    for (const [key, times] of [['Shift+ArrowRight', 8], ['ArrowRight', 4], ['Shift+ArrowUp', 3]] as const)
      for (let i = 0; i < times; i++) await page.keyboard.press(key)
    await expect(pinOf(figure)).toHaveAttribute('aria-valuetext', 'In the far town')
    await expect(verdictOf(figure)).toHaveText('First yes after 16 minutes')
    await expect(captionOf(figure)).toHaveText(
      caption['first-yes']({ group: groups['O-'], rate: '20%', asked: 4, widest: km(70), away: km(59) }),
    )
    await expect(onStem).toHaveAttribute('d', /^M[^M]+$/)

    // For a common group somebody asked can stand so near the first yes that they would cover its tick.
    await figure.getByRole('button', { name: 'Reset' }).click()
    await pick(figure, 'AB')
    await pick(figure, picker.signs['+'].spoken)
    await expect(verdictOf(figure)).toHaveText('First yes after 7 minutes')
    const tick = await firstYes(figure).evaluate((path) => {
      const { style } = path.closest<HTMLElement>('.stage-mark')!
      return { x: Number(style.getPropertyValue('--x')), y: Number(style.getPropertyValue('--y')) }
    })
    for (const [, x, y] of (await onStem.getAttribute('d'))!.matchAll(/M([\d.]+) ([\d.]+)/g))
      expect(Math.hypot(Number(x) - tick.x, Number(y) - tick.y)).toBeGreaterThan(12)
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
