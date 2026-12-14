/**
 * Host-half wiring test: mounts `apply()` on a stub Context whose services are
 * backed by the real local session corpus, captures the registered authenticated
 * Fetch route, and exercises the response, caching, and error paths.
 *
 * Run with: node test/host.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import assert from 'node:assert/strict'
import { apply } from '../index.js'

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
      // Torn tail while appending.
    }
  }
  return parts.join('')
}

const sessions = []
const workspaces = []
for (const workspace of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (!workspace.isDirectory()) continue
  const workspacePath = path.join(ROOT, workspace.name)
  const sessionIds = []
  for (const directoryEntry of fs.readdirSync(workspacePath, { withFileTypes: true })) {
    if (!directoryEntry.isDirectory()) continue
    sessionIds.push(directoryEntry.name)
    const directory = path.join(workspacePath, directoryEntry.name)
    const logFile = fs.readdirSync(directory).find((name) => name.endsWith('.jsonl.zstd'))
    if (logFile === undefined) continue
    const file = path.join(directory, logFile)
    const events = decode(file)
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        try { return JSON.parse(line) } catch { return null }
      })
      .filter(Boolean)
    const header = events.find((event) => event.type === 'session')
    if (header === undefined) continue
    sessions.push({
      header,
      events,
      inheritedEventCount: 0,
      revision: String(fs.statSync(file).mtimeMs),
      eventCount: events.length,
      sizeBytes: fs.statSync(file).size,
    })
  }
  workspaces.push({ id: 'ws:' + workspace.name, path: workspacePath, title: workspace.name, sessionIds })
}
assert.ok(sessions.length > 0)
const byId = new Map(sessions.map((session) => [session.header.id, session]))

let capturedRoute
const persistence = {
  async list() {
    return sessions.map((session) => ({
      header: session.header,
      revision: session.revision,
      eventCount: session.eventCount,
      sizeBytes: session.sizeBytes,
      formatStatus: 'current',
    }))
  },
  async open(id) {
    const session = byId.get(id)
    if (session === undefined) throw new Error('missing session ' + id)
    return {
      header: session.header,
      inheritedEventCount: session.inheritedEventCount,
      async read() {
        return { eventState: 'detached', events: session.events }
      },
      async close() {},
    }
  },
}
const sessionQuery = {
  async readSession() {
    throw new Error('host test: no live sessions')
  },
}
const workspaceRegistry = {
  list() {
    return workspaces.map((workspace) => ({
      id: workspace.id,
      path: workspace.path,
      title: workspace.title,
      sessionIds: workspace.sessionIds,
    }))
  },
}

const disposers = []
const ctx = {
  sessionPersistence: persistence,
  sessionQuery,
  workspaceRegistry,
  get(name) {
    if (name === 'sessions') return { list: () => [] }
    return undefined
  },
  inject(dependencies, callback) {
    if (dependencies.includes('connection')) callback(ctx)
  },
  effect(callback) {
    const dispose = callback()
    disposers.push(dispose)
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
}

apply(ctx)
assert.ok(capturedRoute, 'apply registered the Fetch route')
assert.equal(capturedRoute.path, '/api/token-usage/stats')
assert.deepEqual(capturedRoute.methods, ['GET', 'HEAD'])
assert.equal(capturedRoute.requestBody, 'buffered')

async function call(url, init) {
  const response = await capturedRoute.fetch(new Request(url, init))
  const text = await response.text()
  return { response, text, body: text === '' ? null : JSON.parse(text) }
}

const first = await call('http://127.0.0.1:1/api/token-usage/stats')
assert.equal(first.response.status, 200)
assert.equal(first.body.ok, true)
assert.equal(first.body.sessions.length, sessions.length)
assert.equal(first.body.stats.cacheMisses, sessions.length, 'first call reads every session')
assert.equal(first.body.stats.cacheHits, 0)
assert.ok(first.body.stats.readMs >= 0)
assert.ok(first.body.workspaces.length >= 1)

let tokenTotal = 0
let modelKeys = new Set()
let subagents = 0
let labeled = 0
for (const session of first.body.sessions) {
  tokenTotal += session.totals.totalTokens
  for (const key of Object.keys(session.models)) modelKeys.add(key)
  if (session.parentId !== null) {
    subagents += 1
    if (session.label !== null) labeled += 1
    assert.equal(session.isRoot, false)
    assert.ok(session.depth >= 1)
  } else {
    assert.equal(session.isRoot, true)
    assert.equal(session.depth, 0)
  }
  assert.ok(typeof session.workspaceId === 'string' && session.workspaceId !== '')
}
assert.ok(tokenTotal > 0)
assert.equal(subagents, sessions.filter((session) => session.header.parentSession !== undefined).length)
assert.equal(labeled, subagents, 'every subagent got a label from descriptor or catalog')
console.log('route payload: ' + sessions.length + ' sessions · ' + subagents + ' subagents · '
  + tokenTotal.toLocaleString() + ' tokens · ' + modelKeys.size + ' models')

const second = await call('http://127.0.0.1:1/api/token-usage/stats')
assert.equal(second.response.status, 200)
assert.equal(second.body.stats.cacheHits, sessions.length, 'unchanged revisions reuse every record')
assert.equal(second.body.stats.cacheMisses, 0)
assert.equal(second.body.sessions.length, sessions.length)

const forced = await call('http://127.0.0.1:1/api/token-usage/stats?refresh=1')
assert.equal(forced.body.stats.cacheMisses, sessions.length, 'refresh=1 bypasses the cache')

const head = await capturedRoute.fetch(new Request('http://127.0.0.1:1/api/token-usage/stats', { method: 'HEAD' }))
assert.equal(head.status, 200)
assert.equal(await head.text(), '')

// A persistence failure is isolated to one session and reported as a warning.
const failing = {
  ...persistence,
  async open(id) {
    if (id === sessions[0].header.id) throw new Error('synthetic corrupt log')
    return persistence.open(id)
  },
}
let failingCaptured
const failingCtx = {
  ...ctx,
  sessionPersistence: failing,
  connection: {
    fetch: {
      register(route) {
        failingCaptured = route
        return async () => {}
      },
    },
  },
}
failingCtx.inject = (dependencies, callback) => {
  if (dependencies.includes('connection')) callback(failingCtx)
}
apply(failingCtx)
const survived = await failingCaptured.fetch(new Request('http://127.0.0.1:1/api/token-usage/stats?refresh=1'))
const survivedBody = await survived.json()
assert.equal(survived.status, 200)
assert.equal(survivedBody.stats.failed, 1)
assert.equal(survivedBody.sessions.length, sessions.length)
assert.ok(survivedBody.stats.failures[0].error.includes('synthetic corrupt log'))
console.log('failure isolation: 1 failed, ' + survivedBody.sessions.length + ' sessions still returned')

console.log('OK')
