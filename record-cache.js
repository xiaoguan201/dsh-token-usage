/**
 * Optional persisted cache of folded session records.
 *
 * The Host's in-memory cache already makes repeated refreshes cheap. This
 * module keeps the same derived records in the DSH storage hub so the first
 * open after a Host restart can reuse unchanged sessions instead of decoding
 * every historical log again. It is deliberately fail-soft: a missing storage
 * service, an unreadable unit, or a write failure only disables persistence;
 * the dashboard keeps working from the session logs and its memory cache.
 *
 * Storage is a derived cache, never a source of truth. Every entry carries the
 * cross-restart snapshot token computed by the Host, and an entry from a
 * different aggregate version is discarded.
 */

import { RECORD_VERSION } from './aggregate.js'

const UNIT = {
  name: 'token_usage_cache',
  version: 1,
  tables: ['cache'],
  hasGlobal: false,
  layout: 'single',
}
const CACHE_VERSION = 1
const TABLE = 'cache'
const KEY = 'state'

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizeEntry(id, raw) {
  if (!isObject(raw) || typeof raw.token !== 'string') return null
  const record = raw.record
  if (!isObject(record) || record.id !== id || record.status !== 'ok') return null
  if (!isObject(record.totals) || !isObject(record.models) || !isObject(record.days)) return null
  return { token: raw.token, record }
}

function cloneEntries(entries) {
  return new Map(entries)
}

function sameEntries(left, right) {
  if (left.size !== right.size) return false
  for (const [id, entry] of left) {
    const other = right.get(id)
    if (other === undefined || other.token !== entry.token || other.record !== entry.record) return false
  }
  return true
}

function errorText(error) {
  if (error instanceof Error) return error.message
  return String(error)
}

/**
 * Create the persisted record cache bound to one plugin context.
 *
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function createRecordCache(ctx) {
  const warned = new Set()
  let unit
  let state = 'idle'
  let loading
  let entries = new Map()
  let revision = 0
  let writtenRevision = 0
  let writing = null
  let disposed = false

  function warn(key, message, error) {
    if (warned.has(key)) return
    warned.add(key)
    try {
      ctx.logger?.warn?.(`token-usage: ${message}${error === undefined ? '' : `: ${errorText(error)}`}`)
    } catch {
      // Logging is best effort and must never affect the dashboard.
    }
  }

  function storageService() {
    try {
      return ctx.get('storage')
    } catch {
      return undefined
    }
  }

  async function openUnit() {
    const storage = storageService()
    if (storage === null || storage === undefined) return undefined
    const registry = storage.backend
    if (registry === null || registry === undefined
      || typeof registry.names !== 'function' || typeof registry.get !== 'function') return undefined
    let names = []
    try {
      names = registry.names()
    } catch {
      return undefined
    }
    if (!Array.isArray(names) || names.length === 0) return undefined
    const ordered = names.includes('json')
      ? ['json', ...names.filter((name) => name !== 'json')]
      : names
    for (const name of ordered) {
      let backend
      try {
        backend = registry.get(name)
      } catch {
        continue
      }
      if (backend === null || backend === undefined
        || backend.kv === null || backend.kv === undefined
        || typeof backend.kv.open !== 'function') continue
      try {
        return await backend.kv.open(UNIT)
      } catch (error) {
        warn(`open:${name}`, `record cache backend "${name}" could not open its unit`, error)
      }
    }
    return undefined
  }

  /**
   * Load the stored records once. Resolves with the entries to seed the
   * Host's memory cache; failures resolve with an empty map.
   *
   * @returns {Promise<Map<string, { token: string, record: object }>>}
   */
  function load() {
    if (state === 'ready' || state === 'disabled') return Promise.resolve(cloneEntries(entries))
    if (loading !== undefined) return loading
    loading = (async () => {
      if (disposed) return new Map()
      try {
        const opened = await openUnit()
        if (opened === undefined) {
          state = 'disabled'
          return new Map()
        }
        unit = opened
        const data = await unit.loadAll()
        const stored = data?.tables?.[TABLE]?.[KEY]
        if (isObject(stored) && stored.version === CACHE_VERSION
          && stored.aggregateVersion === RECORD_VERSION && isObject(stored.records)) {
          for (const [id, raw] of Object.entries(stored.records)) {
            const entry = normalizeEntry(id, raw)
            if (entry !== null) entries.set(id, entry)
          }
        }
        state = 'ready'
        return cloneEntries(entries)
      } catch (error) {
        warn('load', 'record cache could not be loaded; continuing without it', error)
        state = 'disabled'
        const failed = unit
        unit = undefined
        if (failed !== undefined) {
          try {
            await failed.close()
          } catch {
            // A failed close must not hide the load failure.
          }
        }
        return new Map()
      } finally {
        loading = undefined
      }
    })()
    return loading
  }

  function storedValue(source = entries) {
    return {
      version: CACHE_VERSION,
      aggregateVersion: RECORD_VERSION,
      records: Object.fromEntries(source),
    }
  }

  function kickWrite() {
    if (writing !== null || disposed || state !== 'ready' || unit === undefined) return
    if (revision === writtenRevision) return
    const activeUnit = unit
    const target = entries
    const targetRevision = revision
    writing = (async () => {
      try {
        await activeUnit.putRecord(TABLE, KEY, storedValue(target))
        writtenRevision = targetRevision
      } catch (error) {
        warn('write', 'record cache write failed; disabling the persisted cache', error)
        state = 'disabled'
        const failed = unit
        unit = undefined
        if (failed !== undefined) {
          try {
            await failed.close()
          } catch {
            // The write failure is already reported.
          }
        }
      } finally {
        writing = null
        if (!disposed && state === 'ready' && revision !== writtenRevision) kickWrite()
      }
    })()
  }

  /**
   * Offer the current complete successful-record map to the persisted cache.
   * The write happens in the background and coalesces repeated offers; the
   * caller never waits on storage.
   *
   * @param {Iterable<[string, { token: string, record: object }]>} nextEntries
   */
  function save(nextEntries) {
    if (state !== 'ready' || unit === undefined || disposed) return
    const next = new Map()
    if (nextEntries !== null && nextEntries !== undefined
      && typeof nextEntries[Symbol.iterator] === 'function') {
      for (const [id, raw] of nextEntries) {
        const entry = normalizeEntry(id, raw)
        if (entry !== null) next.set(id, entry)
      }
    }
    if (sameEntries(entries, next)) return
    entries = next
    revision += 1
    kickWrite()
  }

  /** Flush the latest snapshot and release the storage unit. */
  async function dispose() {
    if (disposed) return
    disposed = true
    if (loading !== undefined) {
      try {
        await loading
      } catch {
        // load() already converts failures into an empty map.
      }
    }
    if (writing !== null) {
      try {
        await writing
      } catch {
        // kickWrite() already reports failures internally.
      }
    }
    if (unit !== undefined && state === 'ready' && revision !== writtenRevision) {
      try {
        await unit.putRecord(TABLE, KEY, storedValue())
        writtenRevision = revision
      } catch (error) {
        warn('dispose', 'record cache could not persist its last snapshot', error)
      }
    }
    const closing = unit
    unit = undefined
    if (closing !== undefined) {
      try {
        await closing.close()
      } catch {
        // Closing a derived cache must not fail plugin teardown.
      }
    }
  }

  return { load, save, dispose }
}
