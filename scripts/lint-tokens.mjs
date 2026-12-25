// Fails on any colour, font family, font size, duration or easing written outside styles/tokens.css.
// Covers CSS, and in TSX the style props, the SVG attributes and drawing on a canvas element. A value kept in
// a constant, a lookup table or a function is followed as long as it is in the same file.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const ROOT = join(import.meta.dirname, '..')
// Everything else at the top level is checked, so a folder added later cannot be missed.
const SKIPPED = /^(?:\.|(?:node_modules|out|tests|e2e|scripts|docs|test-results|playwright-report|coverage)$)|\.config\.|\.d\.ts$/
const TOKENS = 'styles/tokens.css'

const NAMED_COLOURS =
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'

// The last part is a template such as `#${code}`, once its hole has been filled with var().
const HEX = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])|#var\(/i
const COLOUR_FUNCTION =
  /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|contrast-color|device-cmyk)\(/i
const NAMED = new RegExp(`(?<![\\w-])(?:${NAMED_COLOURS.replaceAll(' ', '|')})(?![\\w-])`, 'i')
// A minus sign may come before the number, as long as it is not a hyphen inside a name.
const DURATION = /(?<![\w.#]|[\w-]-)(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?m?s(?![\w-])/i
const EASING_FUNCTION = /(?<![\w-])(?:cubic-bezier|steps|linear)\(/i
const EASING_WORD = /(?<![\w-])(?:ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)(?![\w-])/i
const KEYWORD_ONLY = /^(?:inherit|initial|unset|revert|revert-layer)$/i
// A picture written into a stylesheet cannot use a token, so any colour in it is a raw one.
const COLOUR_IN_SVG = /(?:fill|stroke|color)\s*[=:]\s*["']?(?!none|currentcolor|transparent|url)[#\w]/i

// Properties whose value is a name the author made up, which may happen to be a colour word.
const AUTHOR_NAMES = /^(?:animation-name|container(?:-name)?|counter-.+|grid-.+|view-transition-name|will-change)$/

/**
 * What is wrong with one declaration, or null. `property` is in CSS form, such as font-size. `tokens` holds the
 * names that tokens.css defines; without it, any name counts as a token.
 */
function problemWith(property, rawValue, tokens) {
  if (/data:image\/svg/i.test(rawValue) && COLOUR_IN_SVG.test(rawValue.replace(/%2[237]|%3[AD]/gi, decodeURIComponent)))
    return 'colour'
  // Quoted text and urls are not style values, and the name inside var(--name) is a token.
  const value = rawValue
    .replace(/!important/gi, '')
    .replace(/url\([^)]*\)/gi, ' ')
    .replace(/var\(\s*--[\w-]+/g, 'var(')
    .trim()
  const bare = value.replace(/"[^"]*"|'[^']*'/g, ' ')

  if (/^(?:font|font-family|font-size)$/.test(property)) {
    // Only tokens may remain once every var() is taken out, apart from calc() around them.
    const rest = value.replace(/var\(\s*\)/g, '').replace(/calc|[\s()+*/-]|(?<![\w.])[\d.]+(?![\w.%])/g, '')
    const literalNumber = property === 'font-size' && !value.includes('var(') && /\d/.test(value)
    // A local --label: 13px would otherwise carry a raw size in under another name.
    const unknown = tokens && [...rawValue.matchAll(/var\(\s*(--[\w-]+)/g)].some(([, name]) => name !== HOLE && !tokens.has(name))
    if ((rest && !KEYWORD_ONLY.test(value)) || literalNumber || unknown) return property.replace('-', ' ')
  }
  if (HEX.test(bare) || COLOUR_FUNCTION.test(bare)) return 'colour'
  if (!AUTHOR_NAMES.test(property) && NAMED.test(bare)) return 'colour'
  if (DURATION.test(bare)) return 'duration'
  if (EASING_FUNCTION.test(bare)) return 'easing'
  if (/^(?:--.+|transition.*|animation.*|easing)$/.test(property) && EASING_WORD.test(bare)) return 'easing'
  return null
}

const complaint = (line, what, text) => ({ line, message: `raw ${what} in "${text.replace(/\s+/g, ' ').trim()}"` })

export function checkCss(source, tokens) {
  const problems = []
  // Blank out comments but keep their line breaks, so that line numbers stay right.
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
  // @font-face has to name the family it defines, and cannot use a custom property to do it.
  const fontFaces = [...css.matchAll(/@font-face\s*\{[^}]*\}/gi)].map((m) => [m.index, m.index + m[0].length])

  for (const match of css.matchAll(/(?<=[{;}\s])(-{0,2}[a-z][\w-]*)\s*:\s*((?:url\([^)]*\)|"[^"]*"|'[^']*'|[^;{}"'])*)(?=[;}])/gi)) {
    const [text, property, value] = match
    if (fontFaces.some(([start, end]) => match.index >= start && match.index < end)) continue
    const what = problemWith(property.toLowerCase(), value, tokens)
    if (what) problems.push(complaint(css.slice(0, match.index).split('\n').length, what, text))
  }
  return problems
}

// Names, in CSS form, that carry a colour, type or motion value in JSX, in an object or on a 2D canvas context.
const STYLE_NAME =
  /^(?:--.+|fill|stroke|color|.+-color|background.*|border.*|outline.*|text-decoration.*|text-emphasis.*|column-rule.*|mask.*|box-shadow|text-shadow|filter|backdrop-filter|font|font-family|font-size|transition.*|animation.*|easing|dur)$/
const CANVAS_NAME = { fillStyle: 'fill', strokeStyle: 'stroke' }
/** `WebkitTextFillColor` and `fontSize` become text-fill-color and font-size. */
const toCss = (name) =>
  name.startsWith('--')
    ? name
    : (CANVAS_NAME[name] ??
      name
        .replace(/^(?:Webkit|Moz)(?=[A-Z])/, '')
        .replace(/[A-Z]/g, (letter, at) => (at ? '-' : '') + letter.toLowerCase()))

/** Stands for whatever fills the ${} in a template. */
const HOLE = '--hole'
const COMPARISON = /^[!=]==?$/

export function checkTsx(source, fileName = 'file.tsx', tokens) {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const problems = []
  const seen = new Set()
  const report = (node, what) => {
    const at = node.getStart(file)
    if (seen.has(at)) return
    seen.add(at)
    problems.push(complaint(file.getLineAndCharacterOfPosition(at).line + 1, what, node.getText(file)))
  }

  // Everything this file gives a name to, default values of props included.
  const named = new Map()
  const collect = (node) => {
    const isFunction = ts.isFunctionDeclaration(node)
    if (isFunction || ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node)) {
      const value = isFunction ? node : node.initializer
      if (value && node.name && ts.isIdentifier(node.name))
        named.set(node.name.text, [...(named.get(node.name.text) ?? []), value])
    }
    ts.forEachChild(node, collect)
  }
  collect(file)

  const nameOf = (property) => {
    const name = property.name && ts.isComputedPropertyName(property.name) ? property.name.expression : property.name
    return name?.text ?? ''
  }

  /** The expressions a node can stand for, so that `on ? 'red' : 'none'` and `COLOURS[kind]` are checked on every side. */
  const follow = (node, trail = []) => {
    // A name can lead back to itself, because scopes are ignored here.
    if (!node || trail.includes(node)) return []
    const next = (...nodes) => nodes.flatMap((one) => follow(one, [...trail, node]))
    if (ts.isConditionalExpression(node)) return next(node.whenTrue, node.whenFalse)
    if (ts.isBinaryExpression(node)) {
      if (COMPARISON.test(node.operatorToken.getText(file))) return []
      return node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
        ? next(node.right)
        : next(node.left, node.right)
    }
    if (ts.isIdentifier(node)) return next(...(named.get(node.text) ?? []))
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const wanted = ts.isPropertyAccessExpression(node) ? node.name.text : null
      return next(node.expression).flatMap((holder) => {
        if (ts.isArrayLiteralExpression(holder)) return next(...holder.elements)
        if (!ts.isObjectLiteralExpression(holder)) return []
        return holder.properties
          .filter((property) => wanted === null || nameOf(property) === wanted)
          .flatMap((property) => next(property.initializer ?? property.name))
      })
    }
    if (ts.isCallExpression(node))
      return next(node.expression).flatMap((called) => {
        if (!ts.isFunctionLike(called) || !called.body) return []
        if (!ts.isBlock(called.body)) return next(called.body)
        const returned = []
        const look = (inner) => {
          if (ts.isReturnStatement(inner)) returned.push(inner.expression)
          else if (!ts.isFunctionLike(inner)) ts.forEachChild(inner, look)
        }
        look(called.body)
        return next(...returned)
      })
    if (
      ts.isJsxExpression(node) ||
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isNonNullExpression(node)
    )
      return next(node.expression)
    return [node]
  }

  const textOf = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return node.text
    if (!ts.isTemplateExpression(node)) return null
    return node.head.text + node.templateSpans.map((span) => `var(${HOLE})` + span.literal.text).join('')
  }
  const literals = (node) =>
    follow(node)
      .map((found) => [found, textOf(found)])
      .filter(([, text]) => text !== null)

  const checkPair = (name, value, inStyle = false) => {
    if (name === '__html' || name === 'cssText') return checkSheet(value)
    const property = toCss(name)
    if (!inStyle && !STYLE_NAME.test(property)) return
    for (const [node, text] of literals(value)) {
      const what = problemWith(property, text, tokens)
      if (what) report(node, what)
    }
  }

  /** CSS written inside a component. */
  const checkSheet = (value) => {
    for (const [node, text] of literals(value))
      for (const { message } of checkCss(`x{${text};}`, tokens)) report(node, /^raw (.+?) in "/.exec(message)[1])
  }

  const isInStyleProp = (node) => {
    for (let up = node.parent; up; up = up.parent) if (ts.isJsxAttribute(up)) return up.name.getText(file) === 'style'
    return false
  }

  /** Whether a word such as 'red' is a name for something here, not a value: a type, a comparison, another prop. */
  const isOnlyAName = (node) => {
    const { parent } = node
    return (
      ts.isLiteralTypeNode(parent) ||
      parent.name === node ||
      ts.isCaseClause(parent) ||
      ts.isImportDeclaration(parent) ||
      ts.isElementAccessExpression(parent) ||
      (ts.isJsxAttribute(parent) && !STYLE_NAME.test(toCss(parent.name.getText(file)))) ||
      (ts.isBinaryExpression(parent) && COMPARISON.test(parent.operatorToken.getText(file)))
    )
  }
  const isHref = ({ parent }) => ts.isJsxAttribute(parent) && parent.name.getText(file) === 'href'

  const visit = (node) => {
    if (ts.isJsxAttribute(node) && node.initializer) checkPair(node.name.getText(file), node.initializer)
    if (ts.isPropertyAssignment(node)) checkPair(nameOf(node), node.initializer, isInStyleProp(node))
    if (ts.isShorthandPropertyAssignment(node)) checkPair(node.name.text, node.name, isInStyleProp(node))
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(file) === 'style') node.children.forEach(checkSheet)
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      if (ts.isPropertyAccessExpression(node.left)) checkPair(node.left.name.text, node.right)
      if (ts.isElementAccessExpression(node.left)) checkPair(node.left.argumentExpression.text ?? '', node.right)
    }

    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text
      const [first, second] = node.arguments
      if (/^(?:setAttribute|setProperty)$/.test(method) && second) checkPair(first.text ?? '', second)
      if (method === 'addColorStop' && second) checkPair('color', second)
      // element.animate(frames, { duration, easing }) takes its timing as plain values.
      if (method === 'animate')
        for (const timing of follow(second))
          if (ts.isNumericLiteral(timing)) report(timing, 'duration')
          else if (ts.isObjectLiteralExpression(timing))
            for (const entry of timing.properties)
              if (/^(?:duration|delay|endDelay)$/.test(nameOf(entry)))
                for (const [literal, text] of literals(entry.initializer ?? entry.name))
                  if (text !== '0') report(literal, 'duration')
    }

    // A colour kept in a constant is still a colour, wherever it is used later. This also catches the ones
    // that another file exports.
    if ((ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) && !isHref(node)) {
      const text = textOf(node)
        .replace(/url\([^)]*\)/gi, ' ')
        .trim()
      const hex = HEX.exec(text)?.[0]
      const looksLikeCss = /\d(?:px|r?em)\b|gradient\(|\b(?:solid|dashed|dotted|inset)\b/.test(text)
      if (COLOUR_FUNCTION.test(text) || (hex && (hex === text || looksLikeCss))) report(node, 'colour')
      else if (NAMED.exec(text)?.[0] === text && text === text.toLowerCase() && !isOnlyAName(node)) report(node, 'colour')
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return problems.sort((a, b) => a.line - b.line)
}

/** Essays are prose. Styling inside one belongs in a component. */
export function checkMdx(source) {
  const styling = /(?:^|\s)(?:style|fill|stroke|color|font\w*|[\w-]+Color)\s*=|<style\b/
  const isRaw = (text) => styling.test(text) || (/^export\s/.test(text) && (HEX.test(text) || COLOUR_FUNCTION.test(text)))
  return source.split('\n').flatMap((text, i) => (isRaw(text) ? [complaint(i + 1, 'style', text)] : []))
}

function checkFile(path, tokens) {
  const source = readFileSync(join(ROOT, path), 'utf8')
  if (path.endsWith('.css')) return path === TOKENS ? [] : checkCss(source, tokens)
  if (path.endsWith('.mdx')) return checkMdx(source)
  return checkTsx(source, path, tokens)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = readdirSync(ROOT, { withFileTypes: true })
    .filter(({ name }) => !SKIPPED.test(name))
    .flatMap((entry) =>
      entry.isDirectory()
        ? readdirSync(join(ROOT, entry.name), { encoding: 'utf8', recursive: true }).map((name) => `${entry.name}/${name}`)
        : [entry.name],
    )
    .map((name) => name.replaceAll('\\', '/'))
    .filter((path) => /\.(?:css|[cm]?[jt]sx?|mdx)$/.test(path))
  const tokens = new Set(readFileSync(join(ROOT, TOKENS), 'utf8').match(/--[\w-]+(?=\s*:)/g))
  let count = 0
  for (const path of files)
    for (const { line, message } of checkFile(path, tokens)) {
      console.error(`${path}:${line}  ${message}`)
      count++
    }
  if (count > 0) {
    console.error(`\n${count} raw style ${count === 1 ? 'value' : 'values'}. Move each one to ${TOKENS} and use var(--name).`)
    process.exit(1)
  }
  console.log(`Token lint: ${files.length} files, no raw style values.`)
}
