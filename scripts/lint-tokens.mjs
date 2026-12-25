// Fails on any colour, font family, font size, duration or easing written outside styles/tokens.css.
// Covers CSS, and in TSX the style props, the SVG attributes and drawing on a canvas element.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const ROOT = join(import.meta.dirname, '..')
const FOLDERS = ['app', 'content', 'kit', 'lib', 'strings', 'styles']
const TOKENS = 'styles/tokens.css'

const NAMED_COLOURS =
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'

const HEX = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/i
const COLOUR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i
const NAMED = new RegExp(`(?<![\\w-])(?:${NAMED_COLOURS.replaceAll(' ', '|')})(?![\\w-])`, 'i')
const DURATION = /(?<![\w.#-])(?:\d+\.?\d*|\.\d+)m?s(?![\w-])/i
const EASING_FUNCTION = /(?<![\w-])(?:cubic-bezier|steps|linear)\(/i
const EASING_WORD = /(?<![\w-])(?:ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)(?![\w-])/i
const KEYWORD_ONLY = /^(?:inherit|initial|unset|revert|revert-layer)$/i

// Properties whose value is a name the author made up, which may happen to be a colour word.
const AUTHOR_NAMES = /^(?:animation-name|container(?:-name)?|counter-.+|grid-.+|view-transition-name|will-change)$/

/** What is wrong with one declaration, or null. `property` is in CSS form, such as font-size. */
function problemWith(property, rawValue) {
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
    if ((rest && !KEYWORD_ONLY.test(value)) || literalNumber) return property === 'font' ? 'font' : property.replace('-', ' ')
  }
  if (HEX.test(bare) || COLOUR_FUNCTION.test(bare)) return 'colour'
  if (!AUTHOR_NAMES.test(property) && NAMED.test(bare)) return 'colour'
  if (DURATION.test(bare)) return 'duration'
  if (EASING_FUNCTION.test(bare)) return 'easing'
  if (/^(?:--.+|transition.*|animation.*)$/.test(property) && EASING_WORD.test(bare)) return 'easing'
  return null
}

const complaint = (line, what, text) => ({ line, message: `raw ${what} in "${text.replace(/\s+/g, ' ').trim()}"` })

export function checkCss(source) {
  const problems = []
  // Blank out comments but keep their line breaks, so that line numbers stay right.
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
  // @font-face has to name the family it defines, and cannot use a custom property to do it.
  const fontFaces = [...css.matchAll(/@font-face\s*\{[^}]*\}/gi)].map((m) => [m.index, m.index + m[0].length])

  for (const match of css.matchAll(/(?<=[{;}\s])(-{0,2}[a-z][\w-]*)\s*:\s*((?:"[^"]*"|'[^']*'|[^;{}"'])*)(?=[;}])/gi)) {
    const [text, property, value] = match
    if (fontFaces.some(([start, end]) => match.index >= start && match.index < end)) continue
    const what = problemWith(property.toLowerCase(), value)
    if (what) problems.push(complaint(css.slice(0, match.index).split('\n').length, what, text))
  }
  return problems
}

// Names that carry a colour, type or motion value in JSX, in a style object or on a 2D canvas context.
const STYLE_NAME =
  /^(?:fill|stroke|color|background|(?:background|border|outline|caret|accent|stop|flood|lighting|shadow|text\w*|column\w*|border\w+)Color|border\w*|outline|boxShadow|textShadow|filter|font|fontFamily|fontSize|transition\w*|animation\w*|fillStyle|strokeStyle|dur)$/
const CANVAS_NAME = { fillStyle: 'fill', strokeStyle: 'stroke' }
const toCss = (name) => CANVAS_NAME[name] ?? name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())

export function checkTsx(source, fileName = 'file.tsx') {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const problems = []
  const seen = new Set()
  const report = (node, what) => {
    const at = node.getStart(file)
    if (seen.has(at)) return
    seen.add(at)
    problems.push(complaint(file.getLineAndCharacterOfPosition(at).line + 1, what, node.getText(file)))
  }

  // Every literal that can end up as the value, so that `on ? 'red' : 'none'` is checked on both sides.
  const literals = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return [[node, node.text]]
    if (ts.isTemplateExpression(node)) {
      const text = node.head.text + node.templateSpans.map((span) => 'var(--x)' + span.literal.text).join('')
      return [[node, text]]
    }
    if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)]
    if (ts.isBinaryExpression(node)) return [...literals(node.left), ...literals(node.right)]
    if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
      return node.expression ? literals(node.expression) : []
    return []
  }

  const checkPair = (name, value) => {
    if (!STYLE_NAME.test(name) && !name.startsWith('--')) return
    for (const [node, text] of literals(value)) {
      const what = problemWith(toCss(name), text)
      if (what) report(node, what)
    }
  }

  const visit = (node) => {
    if (ts.isJsxAttribute(node) && node.initializer) checkPair(node.name.getText(file), node.initializer)
    if (ts.isPropertyAssignment(node)) {
      const name = ts.isComputedPropertyName(node.name) ? node.name.expression : node.name
      checkPair(name.text ?? '', node.initializer)
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left)
    )
      checkPair(node.left.name.text, node.right)

    // element.animate(frames, { duration, easing }) takes its timing as plain values.
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'animate')
      for (const argument of node.arguments)
        if (ts.isNumericLiteral(argument)) report(argument, 'duration')
        else if (ts.isObjectLiteralExpression(argument))
          for (const entry of argument.properties)
            if (ts.isPropertyAssignment(entry) && /^(?:duration|delay|easing)$/.test(entry.name.getText(file)))
              for (const [literal, text] of literals(entry.initializer))
                if (text !== '0') report(literal, entry.name.getText(file) === 'easing' ? 'easing' : 'duration')

    // A colour kept in a constant is still a colour, wherever it is used later.
    if (ts.isStringLiteralLike(node) && !(ts.isJsxAttribute(node.parent) && node.parent.name.getText(file) === 'href')) {
      const text = node.text.trim()
      if (HEX.exec(text)?.[0] === text || /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(.*\)$/i.test(text))
        report(node, 'colour')
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return problems.sort((a, b) => a.line - b.line)
}

/** Essays are prose. Styling inside one belongs in a component. */
export function checkMdx(source) {
  return source
    .split('\n')
    .flatMap((text, i) => (/\s(?:style|fill|stroke|color)=/.test(text) ? [complaint(i + 1, 'style', text)] : []))
}

function checkFile(path) {
  const source = readFileSync(join(ROOT, path), 'utf8')
  if (path.endsWith('.css')) return path === TOKENS ? [] : checkCss(source)
  if (path.endsWith('.mdx')) return checkMdx(source)
  return checkTsx(source, path)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = FOLDERS.flatMap((folder) =>
    readdirSync(join(ROOT, folder), { encoding: 'utf8', recursive: true }).map((name) =>
      `${folder}/${name}`.replaceAll('\\', '/'),
    ),
  ).filter((path) => /\.(?:css|tsx?|mdx)$/.test(path))
  let count = 0
  for (const path of files)
    for (const { line, message } of checkFile(path)) {
      console.error(`${path}:${line}  ${message}`)
      count++
    }
  if (count > 0) {
    console.error(`\n${count} raw style ${count === 1 ? 'value' : 'values'}. Move each one to ${TOKENS} and use var(--name).`)
    process.exit(1)
  }
  console.log(`Token lint: ${files.length} files, no raw style values.`)
}
