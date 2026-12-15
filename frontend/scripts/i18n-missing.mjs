// Liste les textes français du code qui n'ont pas de traduction anglaise
// (ni dans i18n/en*.js via t(), ni dans i18n/en-app.js via domTranslate).
//   node scripts/i18n-missing.mjs            -> résumé par fichier
//   node scripts/i18n-missing.mjs --json     -> { fichier: [textes] }
// shortcut: heuristique (accents / mots français), quelques faux positifs possibles
// (valeurs techniques, textes des pages invités qui restent en français).
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseAst } from 'rolldown/parseAst'
import { createServer } from 'vite'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
const SRC = join(ROOT, 'src')
// Pages des invités : restent dans la langue de l'organisateur.
const SKIP = [/[\\/]i18n[\\/]/, /\.test\.jsx?$/, /[\\/]components[\\/]site[\\/]/, /I18n\.js$/]

const vite = await createServer({ root: ROOT, server: { middlewareMode: true }, logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { default: EN_APP } = await vite.ssrLoadModule('/src/i18n/en-app.js')
const { EN } = await vite.ssrLoadModule('/src/i18n/index.js')
const dom = await vite.ssrLoadModule('/src/i18n/domTranslate.js')
await vite.close()
const DICT = { ...EN_APP, ...EN }
dom.setDictionary(DICT)

const FRENCH = /[àâçéèêëîïôûùüœÀÉÈÊÇ’]|\b(le|la|les|des|du|de|un|une|vos|votre|vous|pour|avec|sans|et|ou|sur|dans|au|aux|est|pas|ne|nous|mon|ma|mes)\b/i
const normalize = (s) => s.replace(/\s+/g, ' ').trim()
// Texte à plusieurs mots ou mot français : l'interface est en français, donc à traduire.
const looksText = (s) => /[A-Za-zÀ-ÿ]{2}/.test(s) && (FRENCH.test(s) || /[A-Za-zÀ-ÿ]+ [A-Za-zÀ-ÿ]+/.test(s)) && !/^(https?:|\/|#|data:)/.test(s)
// Chaînes techniques : classes Tailwind, clés, identifiants.
const technical = (s) => /^[a-z0-9:/[\]().#%_-]+(\s+[a-z0-9:/[\]().#%_-]+)*$/.test(s) && !/[àâçéèêëîïôûùüœ]/i.test(s)

function translated(text) {
  return DICT[text] !== undefined || dom.translateText(text) !== null || Object.values(DICT).includes(text)
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(jsx?|mjs)$/.test(name) && !SKIP.some((r) => r.test(p))) out.push(p)
  }
  return out
}

function collect(node, found, parent) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) return node.forEach((n) => collect(n, found, parent))
  let text = null
  if (node.type === 'JSXText') text = node.value
  else if (node.type === 'Literal' && typeof node.value === 'string') {
    // Clés d'objet, imports, className : pas du texte affiché.
    const isKey = parent?.type === 'Property' && parent.key === node && !parent.computed
    const isImport = /Import|Export/.test(parent?.type ?? '')
    const isClass = parent?.type === 'JSXAttribute' && /^(className|style|href|to|src|id|type|name|key|role|translate)$/.test(parent.name?.name)
    if (!isKey && !isImport && !isClass) text = node.value
  } else if (node.type === 'TemplateLiteral') {
    // Chaque variante réelle : `${n} invité${n > 1 ? 's' : ''}` -> « 7 invité », « 7 invités ».
    for (const v of variants(node)) {
      const s = normalize(v)
      if (s && looksText(s) && !technical(s) && !translated(s)) {
        found.add(s)
        break
      }
    }
  }
  if (text !== null) {
    const s = normalize(text)
    if (s && looksText(s) && !technical(s) && !translated(s)) found.add(s)
  }
  for (const key in node) if (key !== 'type' && key !== 'start' && key !== 'end') collect(node[key], found, node)
}

// Valeurs possibles d'une expression dans un gabarit (au plus 16 variantes).
function values(e) {
  if (e.type === 'Literal' && typeof e.value === 'string') return [e.value]
  if (e.type === 'ConditionalExpression') return [...values(e.consequent), ...values(e.alternate)]
  if (e.type === 'LogicalExpression') return [...values(e.right), '']
  if (e.type === 'TemplateLiteral') return variants(e)
  return ['7']
}
function variants(t) {
  let out = [t.quasis[0].value.cooked]
  t.expressions.forEach((e, k) => {
    const vs = values(e)
    out = out.flatMap((o) => vs.map((v) => o + v + t.quasis[k + 1].value.cooked)).slice(0, 16)
  })
  return out
}

const report = {}
for (const file of walk(SRC)) {
  const code = readFileSync(file, 'utf8')
  let ast
  try {
    ast = parseAst(code, { lang: 'jsx' }, file)
  } catch (e) {
    console.error(`parse: ${file}: ${e.message}`)
    continue
  }
  const found = new Set()
  collect(ast, found, null)
  if (found.size) report[relative(SRC, file).replaceAll('\\', '/')] = [...found]
}

if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2))
else {
  const total = Object.values(report).reduce((n, l) => n + l.length, 0)
  for (const [f, l] of Object.entries(report).sort((a, b) => b[1].length - a[1].length)) console.log(`${String(l.length).padStart(4)}  ${f}`)
  console.log(`\n${total} textes sans traduction dans ${Object.keys(report).length} fichiers`)
}
