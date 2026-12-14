/**
 * Deterministic Host tests for the persisted record cache and live-Session
 * incremental folding. The fixture sessions are synthetic, so this file does
 * not depend on the local DSH corpus.
 *
 * Run with: node test/cache.test.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { apply, inject, name } from '../index.js'
import { applySessionEvents, createSessionAccumulator, snapshotSessionRecord } from '../aggregate.js'
import {
  COMPACTION_PROJECTION_KEY,
  compactionProjectionDefinition,
} from '../compaction-projection.js'

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function memoryStorage() {
  const documents = new Map()
  const openUnits = new Set()
  const backend = {
    kv: {
      async open(descriptor) {
        if (openUnits.has(descriptor.name)) throw new Error('unit already open: ' + descriptor.name)
        openUnits.add(descriptor.name)
        if (!documents.has(descriptor.name)) documents.set(descriptor.name, { tables: {}, global: null })
        const document = documents.get(descriptor.name)
        let closed = false
        const check = () => {
          if (closed) throw new Error('unit closed')
        }
        return {
          async loadAll() {
            check()
            return clone(document)
          },
          async putRecord(table, key, value) {
            check()
            if (!document.tables[table]) document.tables[table] = {}
            document.tables[table][key] = clone(value)
          },
          async deleteRecord(table, key) {
            check()
            if (document.tables[table]) delete document.tables[table][key]
          },
          async deleteRecords(table, keys) {
            check()
            if (!document.tables[table]) return
            for (const key of keys) delete document.tables[table][key]
          },
          async setGlobal(value) {
            check()
            document.global = clone(value)
          },
          async close() {
            closed = true
            openUnits.delete(descriptor.name)
          },
          async backupRecord() {
            throw new Error('backupRecord is not supported by this fixture')
          },
        }
      },
    },
  }
  return {
    documents,
    service: {
      backend: {
        names: () => ['json'],
        get: (backendName) => (backendName === 'json' ? backend : undefined),
      },
    },
  }
}

function sessionFixture() {
  const rootHeader = {
    version: 4,
    id: 'fixture-root',
    createdAt: 1_700_000_000_000,
    cwd: 'D:\\Work\\Alpha',
    isSeeded: false,
  }
  const childHeader = {
    version: 4,
    id: 'fixture-child',
    createdAt: 1_700_000_001_000,
    cwd: 'D:\\Work\\Alpha',
    parentSession: 'fixture-root',
    origin: 'subagent',
    delegationDepth: 1,
    isSeeded: false,
  }
  const rootEvents = [
    { type: 'session', seq: 0, time: 1_700_000_000_000, data: rootHeader },
    { type: 'session/title', seq: 1, time: 1_700_000_000_100, data: { title: 'Fixture conversation' } },
    { type: 'model/selection', seq: 2, time: 1_700_000_000_200, data: { provider: 'p', model: 'm' } },
    {
      type: 'assistant/message',
      seq: 3,
      time: 1_700_000_000_300,
      data: {
        message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
        usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 30 },
      },
    },
  ]
  const childEvents = [
    { type: 'session', seq: 0, time: 1_700_000_001_000, data: childHeader },
    {
      type: 'subagent/descriptor',
      seq: 1,
      time: 1_700_000_001_100,
      data: { agentProvider: 'p', agentModel: 'm', agentReasoningEffort: 'low', label: 'Fixture child' },
    },
    {
      type: 'assistant/message',
      seq: 2,
      time: 1_700_000_001_200,
      data: {
        message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
        usage: { inputTokens: 10, outputTokens: 5 },
      },
    },
  ]
  return [
    { header: rootHeader, events: rootEvents },
    { header: childHeader, events: childEvents },
  ]
}

function snapshotOf(session, revision) {
  return {
    header: clone(session.header),
    formatStatus: 'current',
    revision,
    eventCount: session.events.length,
    sizeBytes: session.events.length * 100,
  }
}

function harness({ sessions, live = [], storage, snapshotMeta }) {
  const reads = []
  const byId = new Map(sessions.map((session) => [session.header.id, session]))
  const persistence = {
    async list() {
      return sessions.map((session) => {
        const base = snapshotOf(session, 'rev:' + session.header.id + ':' + session.events.length)
        const override = snapshotMeta?.get?.(session.header.id)
        return override === undefined ? base : { ...base, ...override }
      })
    },
    async open(id) {
      reads.push(id)
      const session = byId.get(id)
      if (session === undefined) throw new Error('missing session ' + id)
      return {
        header: session.header,
        inheritedEventCount: 0,
        async read() {
          return { eventState: 'detached', events: session.events }
        },
        async close() {},
      }
    },
  }
  const workspaceRegistry = {
    list: () => [{
      id: 'ws:alpha',
      path: 'D:\\Work\\Alpha',
      title: 'Alpha',
      sessionIds: sessions.map((session) => session.header.id),
    }],
  }
  const disposers = []
  let capturedRoute
  const ctx = {
    sessionPersistence: persistence,
    sessionQuery: {
      async readSession() {
        throw new Error('fixture has no query-backed sessions')
      },
    },
    workspaceRegistry,
    get(serviceName) {
      if (serviceName === 'sessions') return { list: () => live }
      if (serviceName === 'storage') return storage?.service
      return undefined
    },
    inject(dependencies, callback) {
      if (dependencies.includes('connection')) callback(ctx)
    },
    effect(callback) {
      const dispose = callback()
      if (typeof dispose === 'function') disposers.push(dispose)
      return () => {}
    },
    connection: {
      fetch: {
        register(route) {
          capturedRoute = route
          return async () => {}
        },
      },
    },
    logger: { warn() {} },
  }
  apply(ctx)
  assert.ok(capturedRoute)
  return {
    reads,
    async call(url = 'http://127.0.0.1:1/api/token-usage/stats') {
      const response = await capturedRoute.fetch(new Request(url))
      const body = await response.json()
      assert.equal(response.status, 200)
      return body
    },
    async dispose() {
      for (const dispose of disposers.reverse()) await dispose()
    },
  }
}

// --- persisted cache survives a plugin reload --------------------------------
const storage = memoryStorage()
const sessions = sessionFixture()
const first = harness({ sessions, storage })
const firstPayload = await first.call()
assert.equal(firstPayload.sessions.length, 2)
assert.equal(firstPayload.stats.cacheMisses, 2)
assert.equal(firstPayload.stats.cacheHits, 0)
assert.equal(firstPayload.stats.diskHits, 0)
assert.equal(first.reads.length, 2)
const rootRecord = firstPayload.sessions.find((session) => session.id === 'fixture-root')
const childRecord = firstPayload.sessions.find((session) => session.id === 'fixture-child')
assert.equal(rootRecord.totals.totalTokens, 150)
assert.equal(childRecord.totals.totalTokens, 15)
assert.equal(childRecord.label, 'Fixture child')
assert.ok(storage.documents.has('token_usage_cache'), 'the first scan persisted the record cache')
await first.dispose()

const second = harness({ sessions, storage })
const secondPayload = await second.call()
assert.equal(secondPayload.sessions.length, 2)
assert.equal(secondPayload.stats.cacheMisses, 0, 'a new Host process reuses the persisted records')
assert.equal(secondPayload.stats.cacheHits, 2)
assert.equal(secondPayload.stats.diskHits, 2)
assert.equal(second.reads.length, 0, 'no session log was opened for unchanged cached sessions')
const cachedRoot = secondPayload.sessions.find((session) => session.id === 'fixture-root')
assert.equal(cachedRoot.totals.totalTokens, 150)
assert.equal(cachedRoot.title, 'Fixture conversation')
assert.equal(cachedRoot.days[Object.keys(cachedRoot.days)[0]].totalTokens, 150)

// One changed session is re-read; the other stays cached.
const root = sessions[0]
root.events.push({
  type: 'assistant/message',
  seq: root.events.length,
  time: 1_700_000_002_000,
  data: {
    message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
    usage: { inputTokens: 1_000, outputTokens: 100 },
  },
})
const thirdPayload = await second.call()
assert.equal(thirdPayload.sessions.length, 2)
assert.equal(thirdPayload.stats.cacheMisses, 1, 'only the changed session is re-read')
assert.equal(thirdPayload.stats.cacheHits, 1)
assert.equal(thirdPayload.stats.diskHits, 0)
assert.deepEqual(second.reads, ['fixture-root'])
const changedRoot = thirdPayload.sessions.find((session) => session.id === 'fixture-root')
assert.equal(changedRoot.totals.totalTokens, 1_250)
await second.dispose()

// A historical log keeps the corpus-level revision in its cache token: a child
// change can invalidate the parent even when the parent's own file stat is
// unchanged.
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-token-usage-cache-'))
const historicalLog = path.join(tempDir, 'session.v3.jsonl')
fs.writeFileSync(historicalLog, 'fixture log\n')
try {
  const historicalStorage = memoryStorage()
  const historicalSessions = sessionFixture()
  const historicalMeta = new Map()
  historicalMeta.set('fixture-root', {
    formatStatus: 'migration-required',
    revision: 'historical-root-a',
    location: { kind: 'jsonl', path: historicalLog },
  })
  historicalMeta.set('fixture-child', {
    formatStatus: 'migration-required',
    revision: 'historical-child-a',
    location: { kind: 'jsonl', path: historicalLog },
  })
  const historicalFirst = harness({
    sessions: historicalSessions,
    storage: historicalStorage,
    snapshotMeta: historicalMeta,
  })
  const historicalFirstPayload = await historicalFirst.call()
  assert.equal(historicalFirstPayload.stats.cacheMisses, 2)
  await historicalFirst.dispose()

  historicalMeta.set('fixture-root', {
    formatStatus: 'migration-required',
    revision: 'historical-root-b',
    location: { kind: 'jsonl', path: historicalLog },
  })
  const historicalSecond = harness({
    sessions: historicalSessions,
    storage: historicalStorage,
    snapshotMeta: historicalMeta,
  })
  const historicalSecondPayload = await historicalSecond.call()
  assert.equal(historicalSecondPayload.stats.cacheMisses, 1,
    'a historical revision change invalidates even when the file stat is unchanged')
  assert.equal(historicalSecondPayload.stats.cacheHits, 1)
  assert.deepEqual(historicalSecond.reads, ['fixture-root'])
  await historicalSecond.dispose()
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true })
}

// --- live sessions fold only the appended tail --------------------------------
const liveRootHeader = {
  version: 4,
  id: 'live-root',
  createdAt: 1_700_000_010_000,
  cwd: 'D:\\Work\\Alpha',
  isSeeded: false,
}
const liveEventsArray = [
  { type: 'session', seq: 0, time: 1_700_000_010_000, data: liveRootHeader },
  { type: 'model/selection', seq: 1, time: 1_700_000_010_100, data: { provider: 'p', model: 'm' } },
  {
    type: 'assistant/message',
    seq: 2,
    time: 1_700_000_010_200,
    data: {
      message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
      usage: { inputTokens: 100, outputTokens: 10 },
    },
  },
]
const liveCalls = []
const liveSession = {
  id: 'live-root',
  header: liveRootHeader,
  inheritedEventCount: 0,
  seq: liveEventsArray.length,
  async readEvents(fromSeq) {
    liveCalls.push(fromSeq)
    return fromSeq === undefined ? liveEventsArray.slice() : liveEventsArray.slice(fromSeq)
  },
}
const liveHarness = harness({ sessions: [], live: [liveSession] })
const liveFirst = await liveHarness.call()
assert.equal(liveFirst.sessions.length, 1)
assert.equal(liveFirst.sessions[0].totals.totalTokens, 110)
assert.equal(liveFirst.stats.cacheMisses, 1)
assert.equal(liveFirst.stats.cacheHits, 0)
assert.deepEqual(liveCalls, [undefined])

liveEventsArray.push({
  type: 'assistant/message',
  seq: liveEventsArray.length,
  time: 1_700_000_010_300,
  data: {
    message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
    usage: { inputTokens: 20, outputTokens: 5 },
  },
})
liveSession.seq = liveEventsArray.length
const liveSecond = await liveHarness.call()
assert.equal(liveSecond.sessions[0].totals.totalTokens, 135)
assert.equal(liveSecond.stats.cacheMisses, 0)
assert.equal(liveSecond.stats.cacheHits, 1)
assert.deepEqual(liveCalls, [undefined, 3], 'only the newly appended events were read')

const liveForced = await liveHarness.call('http://127.0.0.1:1/api/token-usage/stats?refresh=1')
assert.equal(liveForced.sessions[0].totals.totalTokens, 135)
assert.equal(liveForced.stats.cacheMisses, 1)
assert.deepEqual(liveCalls, [undefined, 3, undefined], 'refresh=1 rebuilds the live record from its snapshot')
await liveHarness.dispose()

// --- an event appended while readEvents() resolves is not skipped ------------
const raceHeader = {
  version: 4,
  id: 'live-race',
  createdAt: 1_700_000_030_000,
  cwd: 'D:\\Work\\Alpha',
  isSeeded: false,
}
const raceEvents = [
  { type: 'session', seq: 0, time: 1_700_000_030_000, data: raceHeader },
  { type: 'model/selection', seq: 1, time: 1_700_000_030_100, data: { provider: 'p', model: 'm' } },
  {
    type: 'assistant/message',
    seq: 2,
    time: 1_700_000_030_200,
    data: {
      message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
      usage: { inputTokens: 100, outputTokens: 10 },
    },
  },
]
const raceCalls = []
let raceInjected = false
const raceLive = {
  id: 'live-race',
  header: raceHeader,
  inheritedEventCount: 0,
  seq: raceEvents.length,
  async readEvents(fromSeq) {
    const snapshot = fromSeq === undefined ? raceEvents.slice() : raceEvents.slice(fromSeq)
    raceCalls.push(fromSeq)
    if (!raceInjected) {
      raceInjected = true
      raceEvents.push({
        type: 'assistant/message',
        seq: raceEvents.length,
        time: 1_700_000_030_300,
        data: {
          message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
          usage: { inputTokens: 20, outputTokens: 5 },
        },
      })
      raceLive.seq = raceEvents.length
    }
    return snapshot
  },
}
const raceHarness = harness({ sessions: [], live: [raceLive] })
const raceFirst = await raceHarness.call()
assert.equal(raceFirst.sessions[0].totals.totalTokens, 110,
  'the first record covers only the snapshot captured at call start')
const raceSecond = await raceHarness.call()
assert.equal(raceSecond.sessions[0].totals.totalTokens, 135,
  'the event appended during the read is folded on the next refresh')
assert.deepEqual(raceCalls, [undefined, 3],
  'the tail resumes at the consumed log length, not at the newer Session.seq')
await raceHarness.dispose()

// --- incremental fold equals the one-shot fold --------------------------------
function syntheticEvents() {
  const header = { id: 'fold-check', createdAt: 1_700_000_020_000, cwd: 'D:\\Work\\Alpha' }
  return {
    header,
    events: [
      { type: 'session', seq: 0, time: 1_700_000_020_000, data: header },
      { type: 'session/title', seq: 1, time: 1_700_000_020_100, data: { title: 'Fold check' } },
      { type: 'model/selection', seq: 2, time: 1_700_000_020_200, data: { provider: 'p', model: 'm' } },
      {
        type: 'assistant/message',
        seq: 3,
        time: 1_700_000_020_300,
        data: {
          message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } },
          usage: { inputTokens: 10, outputTokens: 2, cacheWriteTokens: 3 },
        },
      },
      {
        type: 'compaction/summary',
        seq: 4,
        time: 1_700_000_020_400,
        data: { provider: 'p', model: 'm', usage: { inputTokens: 5, outputTokens: 1 } },
      },
    ],
  }
}
const foldFixture = syntheticEvents()
const oneShot = createSessionAccumulator(foldFixture.header, 0)
applySessionEvents(oneShot, foldFixture.events)
const chunked = createSessionAccumulator(foldFixture.header, 0)
for (const event of foldFixture.events) applySessionEvents(chunked, [event])
assert.deepEqual(snapshotSessionRecord(chunked), snapshotSessionRecord(oneShot),
  'event-by-event folding matches the full fold')
assert.equal(snapshotSessionRecord(oneShot).totals.totalTokens, 21)

// A compaction/summary event counts as one compaction even without an
// optional usage report; token totals only include reported usage.
const compactionFold = createSessionAccumulator(foldFixture.header, 0)
applySessionEvents(compactionFold, [
  { type: 'compaction/summary', seq: 0, time: 1_700_000_021_000, data: {} },
  {
    type: 'compaction/summary',
    seq: 1,
    time: 1_700_000_021_100,
    data: { provider: 'p', model: 'm', usage: { inputTokens: 3, outputTokens: 4 } },
  },
])
const compactionFoldRecord = snapshotSessionRecord(compactionFold)
assert.equal(compactionFoldRecord.compaction.calls, 2)
assert.equal(compactionFoldRecord.compaction.totalTokens, 7)

// The chat composer reads the same fact from this host projection unit.
let projected = compactionProjectionDefinition.init()
assert.deepEqual(projected, { calls: 0, totalTokens: 0 })
const unchanged = compactionProjectionDefinition.apply(projected, { type: 'assistant/message' })
assert.equal(unchanged, projected, 'unrelated events keep the projection state reference')
projected = compactionProjectionDefinition.apply(projected, {
  type: 'compaction/summary',
  data: { usage: { inputTokens: 5, outputTokens: 1, cacheReadTokens: 2 } },
})
projected = compactionProjectionDefinition.apply(projected, { type: 'compaction/summary', data: {} })
assert.deepEqual(projected, { calls: 2, totalTokens: 8 })
assert.equal(compactionProjectionDefinition.wire.view(projected), projected)
assert.deepEqual(compactionProjectionDefinition.wire.viewSchema.parse(projected), projected)
assert.equal(compactionProjectionDefinition.key, COMPACTION_PROJECTION_KEY)
assert.throws(() => compactionProjectionDefinition.stateSchema.parse({ calls: -1, totalTokens: 0 }))

const registeredProjections = []
const projectionService = {
  register(definition) {
    registeredProjections.push(definition)
    return Promise.resolve({ dispose: async () => {} })
  },
}
const projectionCtx = {
  sessionPersistence: {},
  sessionQuery: {},
  workspaceRegistry: {},
  get(serviceName) {
    if (serviceName === 'sessionProjections') return projectionService
    return undefined
  },
  effect(callback) {
    callback()
    return () => {}
  },
  inject(dependencies, callback) {
    if (!dependencies.includes('sessionProjections')) return Promise.resolve()
    return Promise.resolve(callback({ ...projectionCtx, sessionProjections: projectionService }))
  },
}
await apply(projectionCtx)
assert.equal(registeredProjections.length, 1)
assert.equal(registeredProjections[0].key, COMPACTION_PROJECTION_KEY)

assert.equal(name, 'token-usage')
assert.deepEqual(inject, ['sessionPersistence', 'sessionQuery', 'workspaceRegistry'])
console.log('cache and incremental-fold tests: OK')
