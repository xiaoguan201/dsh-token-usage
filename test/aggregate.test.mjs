/**
 * Verification for the pure aggregation module against the real local session
 * corpus. Run with: node test/aggregate.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import assert from 'node:assert/strict'
import { computeSessionRecord, assemblePayload } from '../aggregate.js'

const ROOT = process.argv[2] ?? path.join(process.env.USERPROFILE ?? '', '.dsh', 'sessions')
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])

function decode(file) {
  const buffer = fs.readFileSync(file)
  const offsets = []
  let index = buffer.indexOf(MAGIC, 0)
  while (index !== -1) {
    offsets.push(index)
    index = buffer.indexOf(MAGIC, index + 4)
  }
  const parts = []
  for (let i = 0; i < offsets.length; i += 1) {
    const start = offsets[i]
    const end = i + 1 < offsets.length ? offsets[i + 1] : buffer.length
    try {
      parts.push(zlib.zstdDecompressSync(buffer.subarray(start, end)).toString('utf8'))
    } catch {
      // A torn last frame is normal while a session is appending.
    }
  }
  return parts.join('')
}

function usageTotal(value) {
  if (value === null || typeof value !== 'object') return 0
  return (value.inputTokens ?? 0) + (value.outputTokens ?? 0)
    + (value.cacheReadTokens ?? 0) + (value.cacheWriteTokens ?? 0)
}

const readings = []
for (const workspace of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (!workspace.isDirectory()) continue
  const workspacePath = path.join(ROOT, workspace.name)
  for (const sessionDirectory of fs.readdirSync(workspacePath, { withFileTypes: true })) {
    if (!sessionDirectory.isDirectory()) continue
    const directory = path.join(workspacePath, sessionDirectory.name)
    const logFile = fs.readdirSync(directory).find((name) => name.endsWith('.jsonl.zstd'))
    if (logFile === undefined) continue
    const events = decode(path.join(directory, logFile))
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        try { return JSON.parse(line) } catch { return null }
      })
      .filter(Boolean)
    const header = events.find((event) => event.type === 'session')
    if (header === undefined) continue
    readings.push({ header, events, inheritedEventCount: 0 })
  }
}

console.log('corpus: ' + readings.length + ' sessions')
assert.ok(readings.length > 0, 'expected at least one session file')

let corpusTotal = 0
let modelKeys = new Set()
let subagents = 0
for (const reading of readings) {
  const record = computeSessionRecord(reading)

  let expectedTotal = 0
  let expectedCalls = 0
  for (const event of reading.events) {
    if (event.type === 'assistant/message' && event.data?.usage) {
      expectedTotal += usageTotal(event.data.usage)
      expectedCalls += 1
    }
    if (event.type === 'compaction/summary' && event.data?.usage) {
      expectedTotal += usageTotal(event.data.usage)
      expectedCalls += 1
    }
  }
  assert.equal(record.totals.totalTokens, expectedTotal, 'folded total matches raw usage for ' + record.id)
  assert.equal(record.totals.calls, expectedCalls, 'folded call count matches for ' + record.id)

  const dayTotal = Object.values(record.days).reduce((sum, bucket) => sum + bucket.totalTokens, 0)
  assert.equal(dayTotal, record.totals.totalTokens, 'per-day buckets sum to the total for ' + record.id)

  const modelTotal = Object.values(record.models).reduce((sum, entry) => sum + entry.totalTokens, 0)
  assert.equal(modelTotal, record.totals.totalTokens, 'per-model buckets sum to the total for ' + record.id)

  if (reading.header.origin === 'subagent') {
    subagents += 1
    assert.equal(record.origin, 'subagent', 'origin copied for ' + record.id)
    assert.notEqual(record.parentId, null, 'subagent has a parent for ' + record.id)
    if (record.assigned.length > 0) {
      const descriptor = reading.events.find((event) => event.type === 'subagent/descriptor')
      if (descriptor?.data?.agentProvider && descriptor?.data?.agentModel) {
        assert.equal(record.assigned[0].provider, descriptor.data.agentProvider)
        assert.equal(record.assigned[0].model, descriptor.data.agentModel)
      }
    }
  }

  for (const key of Object.keys(record.models)) modelKeys.add(key)
  corpusTotal += record.totals.totalTokens
}

console.log('subagent sessions: ' + subagents)
console.log('distinct models: ' + Array.from(modelKeys).sort().join(', '))
console.log('corpus tokens (sum of session records): ' + corpusTotal.toLocaleString())

// Fork inheritance: replay a real log cut so the inherited prefix must be skipped.
const sample = readings.find((reading) => reading.events.length > 12)
assert.ok(sample, 'need a session with enough events')
const cutSeq = sample.events[Math.min(9, sample.events.length - 1)].seq
const inheritedRecord = computeSessionRecord({ ...sample, inheritedEventCount: cutSeq + 1 })
let ownTotal = 0
for (const event of sample.events) {
  if (event.seq < cutSeq + 1) continue
  if (event.type === 'assistant/message' && event.data?.usage) ownTotal += usageTotal(event.data.usage)
  if (event.type === 'compaction/summary' && event.data?.usage) ownTotal += usageTotal(event.data.usage)
}
assert.equal(inheritedRecord.totals.totalTokens, ownTotal, 'inherited prefix was excluded')
assert.equal(inheritedRecord.inheritedEventCount, cutSeq + 1)
console.log('fork cut check: excluded seq < ' + (cutSeq + 1) + ', kept ' + ownTotal + ' tokens')

// Lineage, labels, and workspace joins.
const records = readings.map((reading) => computeSessionRecord(reading))
const workspaces = []
for (const workspace of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (!workspace.isDirectory()) continue
  const workspacePath = path.join(ROOT, workspace.name)
  workspaces.push({
    id: 'ws:' + workspace.name,
    path: workspacePath,
    title: workspace.name,
    sessionIds: fs.readdirSync(path.join(ROOT, workspace.name))
      .filter((name) => name.startsWith('session-') || /^[0-9a-f-]{36}$/.test(name)),
  })
}
const payload = assemblePayload({ records, workspaces, stats: {}, now: Date.now() })
assert.equal(payload.ok, true)
assert.equal(payload.sessions.length, records.length)
assert.ok(payload.workspaces.length >= 1)

const byId = new Map(payload.sessions.map((session) => [session.id, session]))
let roots = 0
let labeledChildren = 0
for (const session of payload.sessions) {
  const parent = session.parentId === null ? undefined : byId.get(session.parentId)
  if (session.origin !== 'subagent') {
    assert.equal(session.isRoot, true, 'main conversation is a root: ' + session.id)
    assert.equal(session.depth, 0)
    assert.equal(session.rootId, session.id)
    roots += 1
  } else {
    assert.equal(session.isRoot, false)
    assert.equal(session.rootId, byId.get(session.parentId).rootId)
    assert.ok(session.depth >= 1)
    if (session.label !== null) labeledChildren += 1
  }
  assert.ok(typeof session.workspaceId === 'string' && session.workspaceId.length > 0)
}
console.log('roots: ' + roots + ' · labeled subagents: ' + labeledChildren)

// A user fork carries `parentSession` but is still an independent main
// conversation; only `origin: 'subagent'` edges join a subagent tree.
function minimalRecord(id, parentId, origin) {
  return {
    id,
    parentId,
    origin,
    headerDepth: origin === 'subagent' ? 1 : 0,
    cwd: 'D:\\Work\\Alpha',
    createdAt: 1000,
    lastActiveAt: 2000,
    agentPreset: 'standard',
    title: id,
    label: null,
    assigned: [],
    descriptor: null,
    models: {},
    totals: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 0, calls: 0 },
    days: {},
    compaction: { calls: 0, totalTokens: 0 },
    inheritedEventCount: 0,
    eventCount: 0,
    status: 'ok',
    error: null,
    catalog: {},
  }
}
const forkPayload = assemblePayload({
  records: [
    minimalRecord('fork-parent', null, null),
    minimalRecord('fork-main', 'fork-parent', null),
    minimalRecord('fork-sub', 'fork-main', 'subagent'),
  ],
  workspaces: [{ id: 'ws:alpha', path: 'D:\\Work\\Alpha', title: 'Alpha', sessionIds: [] }],
  stats: {},
  now: Date.now(),
})
const forkById = new Map(forkPayload.sessions.map((session) => [session.id, session]))
assert.equal(forkById.get('fork-main').isRoot, true, 'user fork is a main conversation')
assert.equal(forkById.get('fork-main').depth, 0)
assert.equal(forkById.get('fork-main').rootId, 'fork-main')
assert.equal(forkById.get('fork-sub').isRoot, false)
assert.equal(forkById.get('fork-sub').depth, 1)
assert.equal(forkById.get('fork-sub').rootId, 'fork-main')
assert.equal(forkById.get('fork-parent').rootId, 'fork-parent')

// Inherited metadata is kept for display, inherited usage is not.
const forkReading = {
  header: { id: 'fork-reading', createdAt: 1000, cwd: 'D:\\Work\\Alpha', parentSession: 'origin', isSeeded: true },
  inheritedEventCount: 3,
  events: [
    { type: 'session/title', seq: 0, time: 1000, data: { title: 'Inherited title' } },
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: 'old prompt' }] } },
    {
      type: 'assistant/message', seq: 2, time: 1000,
      data: { message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } }, usage: { inputTokens: 100, outputTokens: 100 } },
    },
    {
      type: 'assistant/message', seq: 3, time: 2000,
      data: { message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' } }, usage: { inputTokens: 10, outputTokens: 5 } },
    },
  ],
}
const forkReadingRecord = computeSessionRecord(forkReading)
assert.equal(forkReadingRecord.title, 'Inherited title', 'forked main keeps its inherited title')
assert.equal(forkReadingRecord.totals.totalTokens, 15, 'only the post-cut usage is counted')
assert.equal(forkReadingRecord.eventCount, 1)
console.log('fork lineage and inherited-metadata checks: OK')
console.log('OK')
