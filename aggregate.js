/**
 * Pure token/model aggregation for the Workspace usage dashboard.
 *
 * This module owns no DSH service and performs no I/O: it folds one persisted
 * Session log (already decoded by the Host half) into a portable record, then
 * assembles all records into the payload the browser panel consumes. Keeping
 * the fold pure makes it directly testable against real session files.
 *
 * Event vocabulary in use (verified against local logs):
 * - `session` header: `cwd`, `parentSession`, `origin: 'subagent'`,
 *   `delegationDepth`; `inheritedEventCount` comes from the persistence handle.
 * - `subagent/descriptor`: the child's assigned `agentProvider` / `agentModel`
 *   and human `label`.
 * - `subagent/catalog`: the parent's `childId` + `label` (fallback label).
 * - `assistant/message`: `data.usage` with `inputTokens`, `outputTokens`,
 *   `cacheReadTokens`, `cacheWriteTokens`; the authoritative model of each
 *   message is `data.message.source` (`{ kind: 'model', provider, model }`).
 * - `compaction/summary`: `data.provider` / `data.model` / `data.usage` for the
 *   summarization request (a real model call, counted separately).
 * - `assistant/chunk` also repeats a usage snapshot, so it is intentionally not
 *   folded: `assistant/message` is the committed per-step usage.
 */

const MODEL_UNKNOWN = 'unknown/unknown'

/**
 * Version of the folded record shape and fold semantics. The Host's persisted
 * record cache stores this next to each snapshot and discards a cache written
 * under another version, so bump it whenever this module changes what a
 * recorded session means.
 */
export const RECORD_VERSION = 2

const WINDOWS = typeof process !== 'undefined' && process.platform === 'win32'

export function emptyUsage() {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    totalTokens: 0,
    calls: 0,
  }
}

function number(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

/**
 * Turn one reported `TokenUsage` into the canonical record buckets.
 *
 * `inputTokens`, `cacheReadTokens`, and `cacheWriteTokens` do not overlap, so
 * the canonical total is their sum plus `outputTokens`. `totalTokens` from a
 * provider is intentionally not trusted for the fold because adapters differ
 * on whether cache buckets are included.
 */
export function normalizeUsage(usage) {
  const inputTokens = number(usage?.inputTokens)
  const outputTokens = number(usage?.outputTokens)
  const cacheReadTokens = number(usage?.cacheReadTokens)
  const cacheWriteTokens = number(usage?.cacheWriteTokens)
  return {
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    totalTokens: inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens,
    calls: 1,
  }
}

export function addUsage(target, usage) {
  target.inputTokens += usage.inputTokens
  target.outputTokens += usage.outputTokens
  target.cacheReadTokens += usage.cacheReadTokens
  target.cacheWriteTokens += usage.cacheWriteTokens
  target.totalTokens += usage.totalTokens
  target.calls += usage.calls
  return target
}

/** Local calendar day of one event time (`YYYY-MM-DD`). */
export function dayKey(time) {
  const date = new Date(number(time))
  if (Number.isNaN(date.getTime())) return '1970-01-01'
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function textOf(content) {
  if (!Array.isArray(content)) return ''
  for (const block of content) {
    if (block && block.type === 'text' && typeof block.text === 'string') {
      const text = block.text.replace(/\s+/g, ' ').trim()
      if (text !== '') return text
    }
  }
  return ''
}

function modelKeyOf(provider, model) {
  return `${provider}/${model}`
}

function modelEntry(models, provider, model) {
  const key = modelKeyOf(provider, model)
  let entry = models[key]
  if (entry === undefined) {
    entry = { provider, model, ...emptyUsage() }
    models[key] = entry
  }
  return { key, entry }
}

function dayBucket(days, key) {
  let bucket = days[key]
  if (bucket === undefined) {
    bucket = { ...emptyUsage(), models: {} }
    days[key] = bucket
  }
  return bucket
}

/**
 * Read the model a committed assistant message actually used.
 *
 * The log records the producing provider/model on the message source; that is
 * the routed truth, so it wins over any session-level selection. A message
 * without a model source falls back to the most recent selection observed in
 * the same log.
 */
function messageModel(data, current) {
  const source = data?.message?.source
  if (source !== null && typeof source === 'object' && source.kind === 'model') {
    if (typeof source.provider === 'string' && typeof source.model === 'string') {
      return { provider: source.provider, model: source.model }
    }
  }
  return current
}

function recordUsage(record, usage, model, time) {
  const normalized = normalizeUsage(usage)
  addUsage(record.totals, normalized)
  const { key, entry } = modelEntry(record.models, model.provider, model.model)
  addUsage(entry, normalized)
  const bucket = dayBucket(record.days, dayKey(time))
  addUsage(bucket, normalized)
  const dayModel = modelEntry(bucket.models, model.provider, model.model)
  addUsage(dayModel.entry, normalized)
  return key
}

function initialRecord(header, startSeq) {
  return {
    id: String(header.id ?? ''),
    parentId: typeof header.parentSession === 'string' ? header.parentSession : null,
    origin: header.origin === 'subagent' ? 'subagent' : null,
    headerDepth: number(header.delegationDepth),
    cwd: typeof header.cwd === 'string' ? header.cwd : null,
    createdAt: number(header.createdAt),
    lastActiveAt: number(header.createdAt),
    agentPreset: typeof header.agentPreset === 'string' ? header.agentPreset : null,
    title: '',
    label: null,
    assigned: [],
    descriptor: null,
    models: {},
    totals: emptyUsage(),
    days: {},
    compaction: { calls: 0, totalTokens: 0 },
    inheritedEventCount: startSeq,
    eventCount: 0,
    status: 'ok',
    error: null,
    catalog: {},
  }
}

/**
 * Create the mutable fold state for one session log.
 *
 * The fold is split into init/apply so the Host can keep a live Session's
 * state in memory and apply only the events appended after its previous
 * refresh instead of rebuilding the whole record on every panel refresh.
 *
 * @param {object} header - Session header.
 * @param {number} inheritedEventCount - Length of the inherited fork prefix.
 * @returns {object} fold state accepted by `applySessionEvents`.
 */
export function createSessionAccumulator(header, inheritedEventCount) {
  const startSeq = number(inheritedEventCount)
  return {
    record: initialRecord(header ?? {}, startSeq),
    startSeq,
    currentProvider: null,
    currentModel: null,
    fallbackTitle: '',
  }
}

/**
 * Fold one event into a session accumulator. Events at or above the inherited
 * cut count toward usage; inherited metadata still supplies the title and
 * subagent descriptor so a fork keeps its display identity.
 *
 * @param {object} state - Accumulator from `createSessionAccumulator`.
 * @param {object} event - Session event.
 * @returns {object} the same accumulator.
 */
export function applySessionEvent(state, event) {
  if (event === null || typeof event !== 'object') return state
  const record = state.record
  const inherited = number(event.seq) < state.startSeq
  const data = event.data ?? {}
  const markOwn = (ownEvent) => {
    record.eventCount += 1
    const time = number(ownEvent.time)
    if (time > record.lastActiveAt) record.lastActiveAt = time
  }

  // Display metadata may live in the fork prefix: a forked main Session
  // inherits its title, and a forked subagent may inherit its descriptor
  // label and spawn-time model. Usage itself stays excluded below.
  if (event.type === 'session/title') {
    if (typeof data.title === 'string' && data.title.trim() !== '') record.title = data.title.trim()
    if (!inherited) markOwn(event)
    return state
  }
  if (event.type === 'user/message') {
    if (state.fallbackTitle === '') state.fallbackTitle = textOf(data.content)
    if (!inherited) markOwn(event)
    return state
  }
  if (event.type === 'subagent/descriptor') {
    record.descriptor = {
      label: typeof data.label === 'string' ? data.label : null,
      mode: typeof data.mode === 'string' ? data.mode : null,
      provider: typeof data.provider === 'string' ? data.provider : null,
      reasoningEffort: typeof data.agentReasoningEffort === 'string' ? data.agentReasoningEffort : null,
    }
    if (typeof data.label === 'string' && data.label.trim() !== '') record.label = data.label.trim()
    if (typeof data.agentProvider === 'string' && typeof data.agentModel === 'string') {
      record.assigned = [{
        provider: data.agentProvider,
        model: data.agentModel,
        reasoningEffort: typeof data.agentReasoningEffort === 'string' ? data.agentReasoningEffort : null,
      }]
      if (!inherited) {
        state.currentProvider = data.agentProvider
        state.currentModel = data.agentModel
      }
    }
    if (!inherited) markOwn(event)
    return state
  }
  if (inherited) return state

  markOwn(event)
  const time = number(event.time)

  switch (event.type) {
    case 'model/selection':
      if (typeof data.provider === 'string' && typeof data.model === 'string') {
        state.currentProvider = data.provider
        state.currentModel = data.model
      }
      break
    case 'request/header': {
      const config = data.header?.config
      if (typeof config?.provider === 'string' && typeof config?.model === 'string') {
        state.currentProvider = config.provider
        state.currentModel = config.model
      }
      break
    }
    case 'request/context':
      if (typeof data.provider === 'string' && typeof data.model === 'string') {
        state.currentProvider = data.provider
        state.currentModel = data.model
      }
      break
    case 'subagent/catalog':
      if (typeof data.childId === 'string') {
        record.catalog[data.childId] = {
          label: typeof data.label === 'string' ? data.label : null,
          childCreatedAt: number(data.childCreatedAt),
        }
      }
      break
    case 'assistant/message': {
      if (data.usage === null || typeof data.usage !== 'object') break
      const model = messageModel(data, state.currentProvider === null || state.currentModel === null
        ? null
        : { provider: state.currentProvider, model: state.currentModel })
      const resolved = model ?? { provider: 'unknown', model: 'unknown' }
      recordUsage(record, data.usage, resolved, time)
      break
    }
    case 'compaction/summary': {
      // A committed compaction summary is one completed compaction even when
      // its optional usage report is absent. Token accounting still requires
      // the usage object.
      record.compaction.calls += 1
      if (data.usage === null || typeof data.usage !== 'object') break
      const provider = typeof data.provider === 'string' ? data.provider
        : (state.currentProvider ?? 'unknown')
      const model = typeof data.model === 'string' ? data.model
        : (state.currentModel ?? 'unknown')
      recordUsage(record, data.usage, { provider, model }, time)
      record.compaction.totalTokens += normalizeUsage(data.usage).totalTokens
      break
    }
    default:
      break
  }
  return state
}

/**
 * Fold a batch of events into the accumulator.
 *
 * @param {object} state - Accumulator from `createSessionAccumulator`.
 * @param {Iterable<object>} events - Session events.
 * @returns {object} the same accumulator.
 */
export function applySessionEvents(state, events) {
  if (events === null || events === undefined || typeof events[Symbol.iterator] !== 'function') return state
  for (const event of events) applySessionEvent(state, event)
  return state
}

function cloneModels(models) {
  const copy = {}
  for (const [key, entry] of Object.entries(models ?? {})) copy[key] = { ...entry }
  return copy
}

function cloneRecord(record) {
  const days = {}
  for (const [key, bucket] of Object.entries(record.days)) {
    days[key] = { ...bucket, models: cloneModels(bucket.models) }
  }
  return {
    ...record,
    assigned: record.assigned.map((entry) => ({ ...entry })),
    descriptor: record.descriptor === null ? null : { ...record.descriptor },
    models: cloneModels(record.models),
    totals: { ...record.totals },
    days,
    compaction: { ...record.compaction },
    catalog: Object.fromEntries(Object.entries(record.catalog).map(([id, entry]) => [id, { ...entry }])),
  }
}

/**
 * Finish the session-wide fallbacks and return an immutable snapshot of the
 * accumulator. The Host keeps the accumulator for later incremental events;
 * the snapshot it publishes never shares nested objects with that mutable
 * state, so a cached payload cannot change underneath the browser.
 *
 * @param {object} state - Accumulator from `createSessionAccumulator`.
 * @returns {object} portable session usage record.
 */
export function snapshotSessionRecord(state) {
  const record = state.record
  if (record.title === '') record.title = state.fallbackTitle.slice(0, 80)
  if (record.assigned.length === 0 && record.origin === 'subagent'
    && state.currentProvider !== null && state.currentModel !== null && state.currentProvider !== 'unknown') {
    record.assigned = [{ provider: state.currentProvider, model: state.currentModel, reasoningEffort: null }]
  }
  return cloneRecord(record)
}

/**
 * Fold one persisted session log into a usage record.
 *
 * Events below `inheritedEventCount` are the fork prefix copied from the
 * parent; they are skipped entirely so a forked child counts only what it
 * produced itself.
 *
 * @param {{ header?: object, events?: object[], inheritedEventCount?: number }} reading
 * @returns {object} portable session usage record.
 */
export function computeSessionRecord(reading) {
  const state = createSessionAccumulator(reading?.header ?? {}, reading?.inheritedEventCount)
  applySessionEvents(state, Array.isArray(reading?.events) ? reading.events : [])
  return snapshotSessionRecord(state)
}

/** Normalize a workspace/session path for joins (separator style plus Windows case). */
export function normalizePath(value) {
  const path = String(value ?? '').replace(/\\/g, '/').replace(/\/+$/, '')
  return WINDOWS ? path.toLowerCase() : path
}

function baseName(value) {
  const parts = String(value ?? '').split(/[\\/]/).filter((part) => part !== '')
  return parts.length === 0 ? '' : parts[parts.length - 1]
}

/** A subagent edge: current logs mark `origin`, legacy logs only carry a depth. */
function isSubagentRecord(record) {
  if (record === undefined || record === null) return false
  if (record.origin === 'subagent') return true
  if (record.origin !== null && record.origin !== undefined) return false
  return record.parentId !== null && record.parentId !== undefined && number(record.headerDepth) > 0
}

function rootIdOf(records, startId) {
  let current = startId
  const visited = new Set()
  for (;;) {
    if (visited.has(current)) return startId
    visited.add(current)
    const record = records.get(current)
    if (record === undefined || record.parentId === null) return current
    // A main conversation is its own root even when it was forked from
    // another conversation; only subagent ancestry continues upward.
    if (!isSubagentRecord(record)) return current
    const parent = records.get(record.parentId)
    if (parent === undefined || parent.id === current) return current
    current = parent.id
  }
}

function depthOf(records, startId) {
  let current = startId
  let depth = 0
  const visited = new Set([startId])
  for (;;) {
    const record = records.get(current)
    if (record === undefined || record.parentId === null) return depth
    if (!isSubagentRecord(record)) return depth
    const parent = records.get(record.parentId)
    if (parent === undefined || visited.has(parent.id)) return depth
    visited.add(parent.id)
    depth += 1
    current = parent.id
  }
}

/**
 * Join session records with workspace identities and lineage, producing the
 * flat, already-grouped payload the panel renders.
 *
 * @param {{
 *   records: object[],
 *   workspaces?: { id: string, path: string, title: string, sessionIds?: string[] }[],
 *   stats?: object,
 *   now?: number,
 * }} input
 * @returns {object}
 */
export function assemblePayload(input) {
  const now = number(input?.now)
  const records = Array.isArray(input?.records) ? input.records : []
  const byId = new Map(records.map((record) => [record.id, record]))

  const catalogLabels = new Map()
  for (const record of records) {
    if (record.catalog === undefined) continue
    for (const [childId, entry] of Object.entries(record.catalog)) {
      if (entry !== null && typeof entry === 'object' && typeof entry.label === 'string' && entry.label !== '') {
        catalogLabels.set(childId, entry.label)
      }
    }
  }

  const workspaceViews = new Map()
  const workspaceBySession = new Map()
  const workspaceByPath = new Map()
  for (const workspace of input?.workspaces ?? []) {
    const id = String(workspace.id)
    const path = typeof workspace.path === 'string' ? workspace.path : ''
    workspaceViews.set(id, { id, path, title: workspace.title || baseName(path) || id })
    for (const sessionId of workspace.sessionIds ?? []) workspaceBySession.set(String(sessionId), id)
    if (path !== '') workspaceByPath.set(normalizePath(path), id)
  }

  const sessions = []
  for (const record of records) {
    const parent = record.parentId === null ? undefined : byId.get(record.parentId)
    // Only subagent edges belong to a conversation's subagent tree. A user
    // fork also carries `parentSession`, but it is an independent main
    // conversation and must stay a root.
    const isRoot = !isSubagentRecord(record) || parent === undefined || parent.id === record.id
    const label = record.label ?? catalogLabels.get(record.id) ?? null

    let workspaceId = workspaceBySession.get(record.id)
    if (workspaceId === undefined && record.cwd !== null) workspaceId = workspaceByPath.get(normalizePath(record.cwd))
    if (workspaceId === undefined) {
      workspaceId = `path:${normalizePath(record.cwd ?? '')}`
      if (!workspaceViews.has(workspaceId)) {
        workspaceViews.set(workspaceId, {
          id: workspaceId,
          path: record.cwd ?? '',
          title: baseName(record.cwd ?? ''),
        })
      }
    }

    sessions.push({
      ...record,
      catalog: undefined,
      label,
      title: record.title !== '' ? record.title : (label ?? ''),
      workspaceId,
      isRoot,
      depth: isRoot ? 0 : depthOf(byId, record.id),
      rootId: isRoot ? record.id : rootIdOf(byId, record.id),
    })
  }

  sessions.sort((left, right) => right.lastActiveAt - left.lastActiveAt)

  return {
    ok: true,
    generatedAt: now,
    // The Host's local calendar day anchors the browser's range filter, so a
    // remote browser and the day buckets on disk agree on what "today" is.
    hostToday: dayKey(now),
    stats: {
      ...input?.stats,
      sessions: sessions.length,
    },
    workspaces: Array.from(workspaceViews.values()).sort((left, right) => left.title.localeCompare(right.title)),
    sessions,
  }
}

export { MODEL_UNKNOWN }
