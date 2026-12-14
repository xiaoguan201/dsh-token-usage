/**
 * Browser-half render harness: evaluates client.js with a minimal React stub,
 * mounts the plugin's slot registrations on a fake Client context, and renders
 * the panel and expansion tree with a representative payload. It verifies the component tree
 * and branches without a browser (no layout or pixel assertions).
 *
 * Run with: node test/client.render.test.mjs
 */
import assert from 'node:assert/strict'

let capturedFactory
globalThis.window = {
  __ModuleLoader__: {
    load({ factory }) {
      capturedFactory = factory
    },
  },
}
await import('../client.js')
assert.ok(capturedFactory, 'client module registered its factory')

const Fragment = Symbol('Fragment')
let stateQueue = []
let deferredValueQueue = []
function makeReact() {
  return {
    Fragment,
    createElement(type, props, ...children) {
      const resolved = children.length === 0
        ? props?.children
        : children.length === 1 ? children[0] : children
      return { type, props: { ...(props ?? {}), children: resolved } }
    },
    useState(initial) {
      const value = stateQueue.length > 0 ? stateQueue.shift() : (typeof initial === 'function' ? initial() : initial)
      return [value, () => {}]
    },
    useMemo(factory) { return factory() },
    useDeferredValue(value) {
      return deferredValueQueue.length > 0 ? deferredValueQueue.shift() : value
    },
    useCallback(callback) { return callback },
    useRef(initial) { return { current: initial } },
    useEffect() {},
  }
}

const plugin = capturedFactory((name) => {
  if (name === 'react') return makeReact()
  throw new Error('unexpected require ' + name)
})
assert.ok(plugin && typeof plugin.apply === 'function')
assert.deepEqual(plugin.inject, ['slots', 'locale', 'theme'])

const slots = []
const dictionaries = []
const fakeCtx = {
  locale: {
    register(ns, dicts) { dictionaries.push({ ns, dicts }); return () => {} },
    bind() { return (key) => key },
  },
  slots: {
    inject(owner, callback) { return callback() },
    register(options, component) {
      slots.push({ options, component })
      return () => {}
    },
  },
  effect(callback) { callback(); return () => {} },
  get(name) {
    if (name === 'theme') {
      return {
        getTheme() {
          return { active: { colorScheme: 'dark' } }
        },
      }
    }
    return undefined
  },
}
plugin.apply(fakeCtx)
assert.equal(dictionaries.length, 1)
assert.equal(dictionaries[0].ns, 'token-usage')
assert.ok(dictionaries[0].dicts.zh && dictionaries[0].dicts.en)
assert.equal(slots.length, 3)
const main = slots.find((slot) => slot.options.name === 'main')
const icon = slots.find((slot) => slot.options.name === 'sidebar.panellist')
const dock = slots.find((slot) => slot.options.name === 'conversation.composer.dock')
assert.ok(main && icon && dock)
assert.equal(main.options.key, 'token-usage')
assert.equal(icon.options.id, 'token-usage')
assert.equal(dock.options.id, 'token-usage-compaction')
assert.equal(dock.options.order, 2)
assert.equal(dock.options.locale, 'token-usage')
assert.equal(main.options.locale, 'token-usage')
assert.equal(typeof main.options.inject, 'function')
assert.equal(typeof main.options.inject().useThemeMode, 'function')
stateQueue = []
assert.equal(main.options.inject().useThemeMode(), 'dark',
  'the injected theme hook reads the client theme snapshot')
assert.equal(dictionaries[0].dicts.zh.cardCalls, '{count} 次模型调用',
  'the calls card interpolates the real count instead of leaving {calls}')
assert.equal(dictionaries[0].dicts.en.cardCalls, 'model calls: {count}')

const usage = (tokens, output, cacheRead) => ({
  inputTokens: tokens,
  outputTokens: output,
  cacheReadTokens: cacheRead,
  cacheWriteTokens: 0,
  totalTokens: tokens + output + cacheRead,
  calls: 1,
})
const glm = usage(1200, 300, 4000)
const flash = usage(800, 200, 1600)
const rootTotals = {
  inputTokens: glm.inputTokens + flash.inputTokens,
  outputTokens: glm.outputTokens + flash.outputTokens,
  cacheReadTokens: glm.cacheReadTokens + flash.cacheReadTokens,
  cacheWriteTokens: 0,
  totalTokens: glm.totalTokens + flash.totalTokens,
  calls: 2,
}
const rootModels = {
  'zai-coding-cn/glm-5.4': glm,
  'deepseek-official/deepseek-flash': flash,
}
const now = Date.now()
const root = {
  id: 'session-root',
  parentId: null,
  origin: null,
  headerDepth: 0,
  cwd: 'D:\\Work\\Alpha',
  createdAt: now - 3600_000,
  lastActiveAt: now - 60_000,
  agentPreset: 'standard',
  title: 'Token dashboard review',
  label: null,
  assigned: [],
  descriptor: null,
  models: rootModels,
  totals: rootTotals,
  days: { '2026-12-03': { ...rootTotals, models: rootModels } },
  compaction: { calls: 0, totalTokens: 0 },
  inheritedEventCount: 0,
  eventCount: 20,
  status: 'ok',
  error: null,
  workspaceId: 'ws:alpha',
  isRoot: true,
  depth: 0,
  rootId: 'session-root',
}
const child = {
  ...root,
  id: 'child-1',
  parentId: 'session-root',
  origin: 'subagent',
  headerDepth: 1,
  createdAt: now - 1800_000,
  lastActiveAt: now - 120_000,
  title: '',
  label: 'Read files',
  assigned: [{ provider: 'deepseek-account', model: 'deepseek-flash', reasoningEffort: 'low' }],
  models: { 'deepseek-account/deepseek-flash': flash },
  totals: flash,
  days: { '2026-12-03': { ...flash, models: { 'deepseek-account/deepseek-flash': flash } } },
  workspaceId: 'ws:alpha',
  isRoot: false,
  depth: 1,
  rootId: 'session-root',
  inheritedEventCount: 5,
}
const forkRoot = {
  ...root,
  id: 'fork-main',
  parentId: 'session-root',
  origin: null,
  title: 'Forked conversation',
  createdAt: now - 1200_000,
  lastActiveAt: now - 300_000,
}
const forkChild = {
  ...child,
  id: 'fork-child',
  parentId: 'fork-main',
  createdAt: now - 900_000,
  lastActiveAt: now - 240_000,
  label: 'Fork child',
  rootId: 'fork-main',
}
const data = {
  ok: true,
  generatedAt: now,
  stats: { sessions: 4, cacheHits: 0, cacheMisses: 2, readMs: 12, failed: 0, failures: [] },
  workspaces: [{ id: 'ws:alpha', title: 'Alpha', path: 'D:\\Work\\Alpha' }],
  sessions: [root, child, forkRoot, forkChild],
}
const t = (key, params) => {
  if (params === undefined) return key
  return key + ' ' + Object.entries(params).map(([name, value]) => name + '=' + value).join(',')
}

function render(overrides) {
  stateQueue = [
    data,
    'ready',
    '',
    false,
    overrides.view ?? 'workspace',
    'all',
    '',
    '',
    '',
    overrides.expanded ?? new Set(),
  ]
  deferredValueQueue = []
  const props = { t }
  if (overrides.theme === 'dark') props.useThemeMode = () => 'dark'
  return main.component(props)
}

function walk(node, visit) {
  if (node === null || node === undefined) return
  if (Array.isArray(node)) {
    for (const item of node) walk(item, visit)
    return
  }
  if (typeof node !== 'object') return
  visit(node)
  // Expand plain function components so their markup and classes are visible.
  // Every nested component in this plugin is hook-free; the stateful panel is
  // invoked explicitly by the harness above.
  if (typeof node.type === 'function') {
    walk(node.type({ ...node.props }), visit)
    return
  }
  walk(node.props?.children, visit)
}

function classes(tree) {
  const found = new Set()
  walk(tree, (node) => {
    if (typeof node.type === 'string' && typeof node.props?.className === 'string') {
      for (const name of node.props.className.split(/\s+/)) if (name !== '') found.add(name)
    }
  })
  return found
}

function countClass(tree, name) {
  let count = 0
  walk(tree, (node) => {
    if (typeof node.type === 'string' && typeof node.props?.className === 'string'
      && node.props.className.split(/\s+/).includes(name)) count += 1
  })
  return count
}

function texts(node, out = []) {
  if (node === null || node === undefined) return out
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node))
    return out
  }
  if (Array.isArray(node)) {
    for (const item of node) texts(item, out)
    return out
  }
  if (typeof node !== 'object') return out
  if (typeof node.type === 'function') {
    texts(node.type({ ...node.props }), out)
    return out
  }
  texts(node.props?.children, out)
  return out
}

const workspaceTree = render({ view: 'workspace' })
const workspaceClasses = classes(workspaceTree)
const workspaceText = texts(workspaceTree).join(' ')
assert.ok(workspaceText.includes('GLM 5.4'), 'version dots survive in GLM labels')
assert.ok(workspaceText.includes('DeepSeek Flash'), 'provider appears once in model labels')
assert.ok(!workspaceText.includes('GLM 5 4'), 'version dots are not turned into spaces')
assert.ok(!workspaceText.includes('DeepSeek DeepSeek'), 'provider is not repeated in model labels')
for (const expected of [
  'dsh-tu-root', 'dsh-tu-cards', 'dsh-tu-table', 'dsh-tu-table-card',
  'dsh-tu-usage-bar', 'dsh-tu-mix', 'dsh-tu-legend', 'dsh-tu-rank', 'dsh-tu-hitbar',
  'dsh-tu-hit-models', 'dsh-tu-refresh', 'dsh-tu-tabs',
]) {
  assert.ok(workspaceClasses.has(expected), 'workspace view renders ' + expected)
}
assert.ok(workspaceText.includes('cardModelRanking'), 'the model token ranking card is rendered')
assert.ok(workspaceText.includes('cardCacheHit'), 'the cache hit rate card is rendered')
assert.ok(workspaceText.includes('66.7%'), 'the cache hit card lists the DeepSeek group hit rate')
assert.ok(workspaceText.includes('76.9%'), 'the cache hit card lists the GLM hit rate')
assert.equal(countClass(workspaceTree, 'dsh-tu-usage-row'), 4,
  'the total card draws one proportional bar for each token component')
assert.equal(countClass(workspaceTree, 'dsh-tu-legend-row'), 2,
  'provider aliases merge into one model group and the legend stays deduplicated')
let rows = 0
walk(workspaceTree, (node) => { if (node.type === 'tr') rows += 1 })
assert.ok(rows >= 2, 'workspace table has a header and one workspace row')

const expandedTree = render({ view: 'workspace', expanded: new Set(['ws:ws:alpha']) })
assert.ok(classes(expandedTree).has('dsh-tu-ws-conv'), 'expanded workspace lists its conversations')
assert.equal(countClass(expandedTree, 'dsh-tu-ws-conv'), 2,
  'a user fork is a separate main conversation, not a subagent of its source')

const sessionTree = render({ view: 'session', expanded: new Set(['session-root', 'fork-main']) })
const sessionClasses = classes(sessionTree)
for (const expected of ['dsh-tu-expand-body', 'dsh-tu-expand-inner', 'dsh-tu-tree', 'dsh-tu-tree-root', 'dsh-tu-tree-item', 'dsh-tu-chips']) {
  assert.ok(sessionClasses.has(expected), 'session view renders ' + expected)
}
assert.equal(countClass(sessionTree, 'dsh-tu-expand-body'), 2, 'both main conversations expand independently')
assert.equal(countClass(sessionTree, 'dsh-tu-tree-item'), 2, 'each main conversation owns only its own subagent')
const sessionText = texts(sessionTree).join(' ')
assert.ok(!sessionText.includes('DeepSeek DeepSeek'), 'the assigned line does not repeat the provider')
assert.ok(sessionText.includes('DeepSeek Flash · low'), 'the assigned line shows model and reasoning effort')

const labelModels = {
  'anthropic/claude-sonnet-4.5': flash,
  'google/gemini-2.5-pro': glm,
  'deepseek-official/deepseek-v3.1': flash,
}
const labelRoot = {
  ...root,
  id: 'label-root',
  title: 'Model label test',
  models: labelModels,
  totals: {
    inputTokens: flash.inputTokens * 2 + glm.inputTokens,
    outputTokens: flash.outputTokens * 2 + glm.outputTokens,
    cacheReadTokens: flash.cacheReadTokens * 2 + glm.cacheReadTokens,
    cacheWriteTokens: 0,
    totalTokens: flash.totalTokens * 2 + glm.totalTokens,
    calls: 3,
  },
  days: {},
  rootId: 'label-root',
}
stateQueue = [{ ...data, sessions: [labelRoot] }, 'ready', '', false, 'workspace', 'all', '', '', '', new Set()]
const labelText = texts(main.component({ t })).join(' ')
assert.ok(labelText.includes('Claude Sonnet 4.5'), 'anthropic version labels keep the dot')
assert.ok(labelText.includes('Gemini 2.5 Pro'), 'google labels use the provider once and keep the dot')
assert.ok(labelText.includes('DeepSeek V3.1'), 'deepseek version labels keep the dot')
assert.ok(!labelText.includes('Claude Sonnet 4 5'))
assert.ok(!labelText.includes('Gemini 2.5 Pro Gemini'))

const darkTree = render({ view: 'workspace', theme: 'dark' })
let rootTheme
walk(darkTree, (node) => {
  if (typeof node.type === 'string' && node.props?.className === 'dsh-tu-root') rootTheme = node.props['data-tu-theme']
})
assert.equal(rootTheme, 'dark', 'the panel follows the client theme mode')

stateQueue = [data, 'ready', '', false, 'session', 'all', 'ws:missing', '', '', new Set()]
const staleWorkspaceTree = main.component({ t })
assert.ok(classes(staleWorkspaceTree).has('dsh-tu-table'),
  'an unavailable workspace selection falls back to all conversations')

stateQueue = [data, 'ready', '', false, 'session', 'all', '', '', 'no such conversation', new Set()]
const emptyTree = main.component({ t })
assert.ok(classes(emptyTree).has('dsh-tu-empty'), 'a title search with no match shows the empty state')
assert.ok(classes(emptyTree).has('dsh-tu-btn'), 'active filters offer a clear-filters action')

deferredValueQueue = ['']
stateQueue = [{ ...data, sessions: [], workspaces: [] }, 'ready', '', false, 'workspace', 'all', '', '', 'not applied yet', new Set()]
const deferredEmptyTree = main.component({ t })
assert.ok(texts(deferredEmptyTree).join(' ').includes('emptyNoData'),
  'the empty-state decision follows the same deferred search query as the results')

stateQueue = [{ ...data, sessions: [], workspaces: [] }, 'ready', '', false, 'workspace', 'all', '', '', '', new Set()]
const noDataTree = main.component({ t })
assert.ok(classes(noDataTree).has('dsh-tu-empty'), 'a fresh install shows the no-data state')
assert.ok(texts(noDataTree).join(' ').includes('emptyNoData'), 'no-data copy differs from filter-empty copy')
assert.ok(!classes(noDataTree).has('dsh-tu-btn'), 'no-data empty state has no no-op clear button')

const legacyOrphan = {
  ...root,
  id: 'legacy-orphan',
  parentId: 'missing-parent',
  origin: null,
  headerDepth: 1,
  isRoot: true,
  title: 'Legacy orphan',
  workspaceId: 'ws:alpha',
  rootId: 'legacy-orphan',
  depth: 0,
}
stateQueue = [{ ...data, sessions: [legacyOrphan] }, 'ready', '', false, 'session', 'all', '', '', '', new Set()]
const orphanTree = main.component({ t })
assert.ok(texts(orphanTree).join(' ').includes('rowOrphan'),
  'a legacy orphan subagent is labelled as an orphan')
assert.ok(classes(orphanTree).has('dsh-tu-table'), 'the legacy orphan is still listed as a conversation')

const compactedRoot = {
  ...root,
  id: 'compacted-root',
  title: 'Compacted conversation',
  rootId: 'compacted-root',
  compaction: { calls: 2, totalTokens: 12000 },
}
stateQueue = [{ ...data, sessions: [compactedRoot] }, 'ready', '', false, 'session', 'all', '', '', '', new Set()]
const compactedTree = main.component({ t })
const compactedText = texts(compactedTree).join(' ')
assert.ok(classes(compactedTree).has('dsh-tu-chip-compaction'),
  'a conversation with compactions shows the compaction badge')
assert.ok(compactedText.includes('compactionCount count=2'),
  'the compaction badge displays the recorded compaction count')

const failedData = {
  ...data,
  stats: { ...data.stats, failed: 1, failures: [{ id: 'session-broken', error: 'synthetic read failure' }] },
}
stateQueue = [failedData, 'ready', '', false, 'workspace', 'all', '', '', '', new Set()]
const failedTree = main.component({ t })
assert.ok(classes(failedTree).has('dsh-tu-alert'), 'read failures collapse into a compact alert')
assert.ok(classes(failedTree).has('dsh-tu-alert-chip'))

// The sidebar icon renders an SVG at the requested size.
const iconTree = icon.component({ size: 16, active: false })
assert.equal(iconTree.type, 'svg')
assert.equal(iconTree.props.width, 16)

const roundingUsage = {
  inputTokens: 999999,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  totalTokens: 999999,
  calls: 1,
}
const roundingRoot = {
  ...root,
  id: 'rounding-root',
  title: 'Rounding test',
  models: { 'p/m': roundingUsage },
  totals: roundingUsage,
  days: {},
  rootId: 'rounding-root',
}
stateQueue = [{ ...data, sessions: [roundingRoot] }, 'ready', '', false, 'workspace', 'all', '', '', '', new Set()]
const roundingText = texts(main.component({ t })).join(' ')
assert.ok(roundingText.includes('1M'), 'a rounded value promotes to the next unit')
assert.ok(!roundingText.includes('1000K'), 'token formatting does not overflow a unit')

const cacheUsage = {
  inputTokens: 100,
  outputTokens: 10,
  cacheReadTokens: 100,
  cacheWriteTokens: 0,
  totalTokens: 210,
  calls: 1,
}
const cacheRoot = {
  ...root,
  id: 'cache-root',
  title: 'Cache rate test',
  models: { 'p/m': cacheUsage },
  totals: cacheUsage,
  days: {},
  rootId: 'cache-root',
}
stateQueue = [{ ...data, sessions: [cacheRoot] }, 'ready', '', false, 'workspace', 'all', '', '', '', new Set()]
const cacheText = texts(main.component({ t })).join(' ')
assert.ok(cacheText.includes('50%'),
  'cache hit rate is cache reads over input + cache read + cache write')

const spacedWorkspace = { id: 'path:/home/user/My Project', title: 'My Project', path: '/home/user/My Project' }
const spacedRoot = {
  ...root,
  id: 'spaced-root',
  title: 'Spaced workspace',
  workspaceId: spacedWorkspace.id,
  rootId: 'spaced-root',
}
stateQueue = [
  { ...data, sessions: [spacedRoot], workspaces: [spacedWorkspace] },
  'ready', '', false, 'workspace', 'all', '', '', '', new Set(['ws:' + spacedWorkspace.id]),
]
const spacedTree = main.component({ t })
const domIds = []
walk(spacedTree, (node) => {
  if (typeof node.type !== 'string') return
  for (const name of ['id', 'aria-controls', 'aria-labelledby']) {
    if (typeof node.props?.[name] === 'string') domIds.push(node.props[name])
  }
})
assert.ok(domIds.length > 0)
assert.ok(domIds.every((value) => !/\s/.test(value)), 'workspace paths never leak into DOM ids or ARIA IDREFs')

const dockTree = dock.component({
  t,
  useProjection: (key) => (key === 'tokenUsageCompaction' ? { calls: 2, totalTokens: 12000 } : undefined),
})
assert.ok(classes(dockTree).has('dsh-tu-compact-pill'),
  'the composer dock registers a compaction pill')
assert.ok(texts(dockTree).join(' ').includes('compactionCount count=2'),
  'the composer pill displays the projected compaction count')
assert.equal(dock.component({ t, useProjection: () => undefined }), null,
  'the composer pill stays hidden before a compaction is recorded')

console.log('client render harness: workspace, session, expansion, theme, empty, and icon branches OK')
