import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const espree = require('espree')

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(scriptDir, '..')
const sourceDir = path.join(frontendDir, 'src')
const output = path.join(sourceDir, 'locales', 'ui-copy-source.json')
const visibleAttributes = new Set(['alt', 'aria-label', 'placeholder', 'title'])
const strings = new Set()

function add(value) {
  if (typeof value !== 'string') return
  const clean = value.replace(/\s+/g, ' ').trim()
  if (clean.length < 2 || clean.length > 500 || !/[\p{L}]{2}/u.test(clean)) return
  if (/^(https?:|javascript:|data:|#[\w-]+$)/i.test(clean)) return
  strings.add(clean)
}

function walk(node, jsxChildExpression = false, includeStaticUtilityLiterals = false) {
  if (!node || typeof node !== 'object') return
  if (node.type === 'JSXText') add(node.value)
  if (node.type === 'JSXAttribute' && visibleAttributes.has(node.name?.name) && node.value?.type === 'Literal') add(node.value.value)
  if (node.type === 'JSXExpressionContainer' && node.expression?.type !== 'JSXEmptyExpression') {
    if (node.expression.type === 'Literal' && typeof node.expression.value === 'string') add(node.expression.value)
    else if (node.expression.type === 'TemplateLiteral' && node.expression.expressions.length === 0) add(node.expression.quasis[0]?.value?.cooked)
    else walk(node.expression, true)
    return
  }
  if ((jsxChildExpression || includeStaticUtilityLiterals) && node.type === 'Literal' && typeof node.value === 'string') add(node.value)
  if (node.type === 'CallExpression' && ['t', 'i18n.t'].includes(node.callee?.name)) return
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range' || key === 'tokens' || key === 'comments') continue
    if (Array.isArray(value)) value.forEach((child) => walk(child, jsxChildExpression, includeStaticUtilityLiterals))
    else if (value && typeof value === 'object') walk(value, jsxChildExpression, includeStaticUtilityLiterals)
  }
}

async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) await visit(file)
    else if (/\.(jsx|js)$/.test(entry.name)) {
      const code = await readFile(file, 'utf8')
      const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } })
      walk(ast, false, file.endsWith(`${path.sep}utils${path.sep}catalog-filters.js`))
    }
  }
}

await visit(sourceDir)
await mkdir(path.dirname(output), { recursive: true })
await writeFile(output, `${JSON.stringify([...strings].sort(), null, 2)}\n`, 'utf8')
console.log(`Extracted ${strings.size} static UI strings to ${path.relative(frontendDir, output)}`)
