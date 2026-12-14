/**
 * Host half of the Workspace usage dashboard.
 *
 * It exposes one authenticated read-only Fetch route on the shared `/api`
 * channel. Every request folds persisted Session logs through
 * `sessionPersistence` / live Sessions; no model API is called and no session
 * file is written.
 *
 * Caching has three layers:
 * - live Sessions read their in-memory snapshot, and only the events appended
 *   since the previous refresh are folded into the remembered accumulator;
 * - unchanged persisted Sessions reuse their last folded record, keyed by a
 *   cross-restart file token plus the immutable header;
 * - the successful records are written to the DSH storage hub in the
 *   background so the first open after a Host restart does not decode the
 *   whole history again. The session log stays authoritative.
 */

import { stat } from 'node:fs/promises'
import {
  applySessionEvents,
  assemblePayload,
  computeSessionRecord,
  createSessionAccumulator,
  emptyUsage,
  snapshotSessionRecord,
} from './aggregate.js'
import { createRecordCache } from './record-cache.js'
import { compactionProjectionDefinition } from './compaction-projection.js'

export const name = 'token-usage'

/** The data services must be present; `connection` is attached optionally below. */
export const inject = ['sessionPersistence', 'sessionQuery', 'workspaceRegistry']

/** Exact Fetch route below the shared `/api` channel. */
const ROUTE_PATH = '/api/token-usage/stats'

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
}

const READ_CONCURRENCY = 3
const TOKEN_CONCURRENCY = 16

function errorMessage(error) {
  if (error instanceof Error) return error.message
  return String(error)
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: JSON_HEADERS })
}

function errorRecord(id, header, error) {
  return {
    id,
    parentId: typeof header?.parentSession === 'string' ? header.parentSession : null,
    origin: header?.origin === 'subagent' ? 'subagent' : null,
    headerDepth: typeof header?.delegationDepth === 'number' ? header.delegationDepth : 0,
    cwd: typeof header?.cwd === 'string' ? header.cwd : null,
    createdAt: typeof header?.createdAt === 'number' ? header.createdAt : 0,
    lastActiveAt: typeof header?.createdAt === 'number' ? header.createdAt : 0,
    agentPreset: typeof header?.agentPreset === 'string' ? header.agentPreset : null,
    title: '',
    label: null,
    assigned: [],
    descriptor: null,
    models: {},
    totals: emptyUsage(),
    days: {},
    compaction: { calls: 0, totalTokens: 0 },
    inheritedEventCount: 0,
    eventCount: 0,
    status: 'error',
    error: errorMessage(error),
    catalog: {},
  }
}

async function pool(items, limit, worker) {
  const results = new Array(items.length)
  let next = 0
  const size = Math.max(1, Math.min(limit, items.length))
  const runners = Array.from({ length: size }, async () => {
    for (;;) {
      const index = next
      next += 1
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

function headerFingerprint(header) {
  return JSON.stringify([
    header?.id ?? '',
    header?.version ?? '',
    header?.createdAt ?? 0,
    header?.cwd ?? null,
    header?.parentSession ?? null,
    header?.isSeeded ?? false,
    header?.origin ?? null,
    header?.delegationDepth ?? 0,
    header?.agentPreset ?? null,
  ])
}

/**
 * A change token for one persisted Session that survives a Host restart.
 *
 * `sessionPersistence` revisions are opaque and only promised comparable
 * within one service instance. The jsonl backend exposes the log's file
 * location, so its stat identity is used when available; other backends fall
 * back to the snapshot fields and header identity.
 */
async function snapshotToken(snapshot) {
  const header = headerFingerprint(snapshot?.header)
  const location = snapshot?.location
  if (location !== null && location !== undefined
    && location.kind === 'jsonl' && typeof location.path === 'string' && location.path !== '') {
    try {
      const info = await stat(location.path, { bigint: true })
      return `jsonl:${info.dev}:${info.ino}:${info.size}:${info.mtimeNs}:${info.ctimeNs}`
        + `|${snapshot?.revision ?? ''}|${snapshot?.formatStatus ?? ''}|${header}`
    } catch {
      // A materialized artifact can move; fall through to the snapshot fields.
    }
  }
  return `${snapshot?.revision ?? ''}|${snapshot?.sizeBytes ?? ''}|${snapshot?.eventCount ?? ''}|${snapshot?.formatStatus ?? ''}|${header}`
}

function liveSeqOf(session) {
  const seq = Number(session?.seq)
  return Number.isFinite(seq) && seq >= 0 ? seq : 0
}

function nextSeqOf(events, fallback) {
  if (events === null || events === undefined || typeof events[Symbol.iterator] !== 'function') return fallback
  let next = fallback
  for (const event of events) {
    const seq = Number(event?.seq)
    if (Number.isFinite(seq) && seq >= next) next = seq + 1
  }
  return next
}

async function readLiveEvents(liveSession, fromSeq) {
  if (typeof liveSession?.readEvents === 'function') {
    return fromSeq === undefined
      ? await liveSession.readEvents()
      : await liveSession.readEvents(fromSeq)
  }
  return undefined
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export async function apply(ctx) {
  /** id -> { kind, token, record, origin }; records are shared read-only snapshots. */
  const cache = new Map()
  /** id -> { token, record } for successful records safe to persist. */
  const persisted = new Map()
  /** id -> { session, seq, accumulator, record } for live incremental folding. */
  const liveStates = new Map()
  const diskCache = createRecordCache(ctx)
  let diskLoaded = false
  /** The one in-flight build, its force flag, and every caller waiting on it. */
  let pending = null
  let pendingForce = false

  ctx.effect(() => () => diskCache.dispose(), 'token-usage: persisted record cache')

  function liveSessions() {
    const sessions = ctx.get('sessions')
    if (sessions === null || sessions === undefined || typeof sessions.list !== 'function') return []
    try {
      return sessions.list()
    } catch {
      return []
    }
  }

  function workspaceEntities() {
    let list = []
    try {
      list = ctx.workspaceRegistry.list()
    } catch {
      list = []
    }
    return list.map((workspace) => ({
      id: String(workspace.id),
      path: typeof workspace.path === 'string' ? workspace.path : '',
      title: typeof workspace.title === 'string' ? workspace.title : '',
      sessionIds: Array.isArray(workspace.sessionIds) ? workspace.sessionIds.map(String) : [],
    }))
  }

  async function readPersisted(id) {
    const handle = await ctx.sessionPersistence.open(id, 'read')
    try {
      const result = await handle.read()
      return {
        header: handle.header,
        events: result.events,
        inheritedEventCount: handle.inheritedEventCount,
      }
    } finally {
      try {
        await handle.close()
      } catch {
        // A failed close must not hide the read result or replace the read error.
      }
    }
  }

  async function seedDiskCache() {
    if (diskLoaded) return
    diskLoaded = true
    const stored = await diskCache.load()
    for (const [id, entry] of stored) {
      persisted.set(id, entry)
      if (!cache.has(id)) {
        cache.set(id, { kind: 'persisted', token: entry.token, record: entry.record, origin: 'disk' })
      }
    }
  }

  async function fullLiveRecord(task) {
    const liveSession = task.liveSession
    const events = await readLiveEvents(liveSession)
    let reading = events === undefined
      ? undefined
      : {
        header: liveSession.header,
        inheritedEventCount: liveSession.inheritedEventCount,
        events,
      }
    if (reading === undefined) {
      // Defensive path for an older or stubbed Session object without
      // readEvents(): fall back to the validated query read.
      const snapshot = await ctx.sessionQuery.readSession(task.id)
      reading = {
        header: snapshot.session,
        events: snapshot.events,
        inheritedEventCount: snapshot.inheritedEventCount,
      }
    }
    const accumulator = createSessionAccumulator(reading.header, reading.inheritedEventCount)
    applySessionEvents(accumulator, reading.events)
    const record = snapshotSessionRecord(accumulator)
    // `readEvents()` captures its range when the call starts; events appended
    // while it resolves stay for the next incremental read instead of being
    // skipped. The remembered sequence is therefore the consumed log length,
    // not the Session's newer `seq`.
    const seq = nextSeqOf(reading.events, 0)
    liveStates.set(task.id, { session: liveSession, seq, accumulator, record })
    cache.set(task.id, { kind: 'live', token: `live:${seq}`, record, origin: 'memory' })
    return record
  }

  async function liveRecordFor(task, force) {
    const liveSession = task.liveSession
    const id = task.id
    const seq = liveSeqOf(liveSession)
    const state = liveStates.get(id)
    if (!force && state !== undefined && state.session === liveSession && seq >= state.seq) {
      if (seq === state.seq) {
        cache.set(id, { kind: 'live', token: `live:${seq}`, record: state.record, origin: 'memory' })
        return { record: state.record, hit: true }
      }
      if (typeof liveSession.readEvents === 'function') {
        try {
          const tail = await liveSession.readEvents(state.seq)
          applySessionEvents(state.accumulator, tail)
          state.seq = nextSeqOf(tail, state.seq)
          state.record = snapshotSessionRecord(state.accumulator)
          cache.set(id, { kind: 'live', token: `live:${state.seq}`, record: state.record, origin: 'memory' })
          return { record: state.record, hit: true }
        } catch {
          // Mid-append validation failure: rebuild from the current snapshot.
        }
      }
    }
    return { record: await fullLiveRecord(task), hit: false }
  }

  async function persistedRecordFor(task, force) {
    const id = task.id
    const token = task.token
    const cached = cache.get(id)
    if (!force && cached !== undefined && cached.kind === 'persisted' && cached.token === token) {
      const diskHit = cached.origin === 'disk'
      if (diskHit) cache.set(id, { ...cached, origin: 'memory' })
      if (cached.record.status === 'error') persisted.delete(id)
      else persisted.set(id, { token, record: cached.record })
      return { record: cached.record, hit: true, diskHit }
    }
    const reading = await readPersisted(id)
    const record = computeSessionRecord(reading)
    cache.set(id, { kind: 'persisted', token, record, origin: 'memory' })
    persisted.set(id, { token, record })
    return { record, hit: false, diskHit: false }
  }

  async function build(force) {
    const startedAt = Date.now()
    await seedDiskCache()
    const snapshots = await ctx.sessionPersistence.list()
    const live = liveSessions()
    const liveById = new Map(live.map((session) => [String(session.id), session]))
    const tokens = await pool(snapshots, TOKEN_CONCURRENCY, (snapshot) => snapshotToken(snapshot))

    /** @type {{ id: string, token?: string, snapshot?: object, liveSession?: object }[]} */
    const tasks = []
    const seen = new Set()
    for (let index = 0; index < snapshots.length; index += 1) {
      const snapshot = snapshots[index]
      const id = String(snapshot.header.id)
      seen.add(id)
      tasks.push({
        id,
        token: tokens[index],
        snapshot,
        liveSession: liveById.get(id),
      })
    }

    // A live Session that persistence does not list yet still has a readable
    // in-memory log.
    for (const session of live) {
      const id = String(session.id)
      if (seen.has(id)) continue
      seen.add(id)
      tasks.push({ id, liveSession: session })
    }

    const outcomes = await pool(tasks, READ_CONCURRENCY, async (task) => {
      if (task.liveSession !== undefined) {
        try {
          const liveResult = await liveRecordFor(task, force)
          if (task.snapshot !== undefined) {
            const kept = persisted.get(task.id)
            if (kept === undefined || kept.token !== task.token) persisted.delete(task.id)
          } else {
            persisted.delete(task.id)
          }
          return { record: liveResult.record, hit: liveResult.hit, diskHit: false }
        } catch (liveError) {
          if (task.snapshot === undefined) {
            persisted.delete(task.id)
            const header = task.liveSession?.header ?? {}
            return { record: errorRecord(task.id, header, liveError), hit: false, diskHit: false }
          }
          // A live read can fail while the durable prefix is still usable.
        }
      }
      try {
        const persistedResult = await persistedRecordFor(task, force)
        return { record: persistedResult.record, hit: persistedResult.hit, diskHit: persistedResult.diskHit }
      } catch (error) {
        const header = task.snapshot?.header ?? task.liveSession?.header ?? {}
        const record = errorRecord(task.id, header, error)
        if (task.snapshot !== undefined) {
          // Keep a persisted failure until its token changes, so a broken old
          // log cannot slow every refresh. A live-only failure retries.
          cache.set(task.id, { kind: 'persisted', token: task.token, record, origin: 'memory' })
          persisted.delete(task.id)
        } else {
          persisted.delete(task.id)
        }
        return { record, hit: false, diskHit: false }
      }
    })

    for (const id of Array.from(cache.keys())) {
      if (!seen.has(id)) cache.delete(id)
    }
    for (const id of Array.from(persisted.keys())) {
      if (!seen.has(id)) persisted.delete(id)
    }
    for (const [id, state] of Array.from(liveStates)) {
      if (liveById.get(id) !== state.session) liveStates.delete(id)
    }
    diskCache.save(persisted)

    const records = outcomes.map((outcome) => outcome.record)
    const cacheHits = outcomes.filter((outcome) => outcome.hit).length
    const diskHits = outcomes.filter((outcome) => outcome.diskHit).length
    const cacheMisses = outcomes.length - cacheHits
    const failed = records.filter((record) => record.status === 'error')
    return assemblePayload({
      records,
      workspaces: workspaceEntities(),
      stats: {
        readMs: Date.now() - startedAt,
        cacheHits,
        cacheMisses,
        memoryHits: cacheHits - diskHits,
        diskHits,
        failed: failed.length,
        failures: failed.slice(0, 20).map((record) => ({ id: record.id, error: record.error })),
        scannedAt: Date.now(),
      },
      now: Date.now(),
    })
  }

  async function ensureBuild(force) {
    for (;;) {
      if (pending === null) {
        pendingForce = force
        pending = build(force).finally(() => {
          pending = null
          pendingForce = false
        })
        return pending
      }
      // A forced rescan must not be swallowed by an in-flight incremental build:
      // wait for that build, then run again with the cache bypassed.
      if (!force || pendingForce) return pending
      await pending.catch(() => {})
    }
  }

  ctx.inject(['connection'], (connectionCtx) => {
    // `fetch.register` owns its own effect on the reading context, so the route
    // is removed when this plugin's connection child context disposes.
    connectionCtx.connection.fetch.register({
      path: ROUTE_PATH,
      methods: ['GET', 'HEAD'],
      requestBody: 'buffered',
      async fetch(request) {
        if (request.method === 'HEAD') return new Response(null, { status: 200, headers: JSON_HEADERS })
        const force = new URL(request.url).searchParams.get('refresh') === '1'
        try {
          return jsonResponse(await ensureBuild(force))
        } catch (error) {
          return jsonResponse({ ok: false, error: errorMessage(error), generatedAt: Date.now() }, 500)
        }
      },
    })
  })

  // Optional: profiles without the projection registry still get the
  // dashboard; the composer compaction pill just has no value to read.
  const projectionReady = ctx.inject(['sessionProjections'], async (projectionCtx) => {
    await projectionCtx.sessionProjections.register(compactionProjectionDefinition)
  })
  if (ctx.get('sessionProjections') !== undefined) await projectionReady
}
