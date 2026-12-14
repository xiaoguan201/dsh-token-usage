/**
 * Host-side session projection unit for the composer's compaction reading.
 *
 * The unit folds committed `compaction/summary` events into a small JSON
 * state. The session-projection registry drives it for live Sessions and the
 * projection cache checkpoints it for cold reads, so the client pill updates
 * with no Fetch route, polling, or whole-log rescan.
 *
 * `stateSchema` / `viewSchema` expose only the `.parse(value)` face used by
 * the installed DSH runtime; keeping the validators here avoids adding zod as
 * a runtime dependency to this linked local plugin.
 */

export const COMPACTION_PROJECTION_KEY = 'tokenUsageCompaction'
export const COMPACTION_PROJECTION_VERSION = 1

export function compactionTokensOf(usage) {
  if (usage === null || typeof usage !== 'object') return 0
  return (Number(usage.inputTokens) || 0)
    + (Number(usage.outputTokens) || 0)
    + (Number(usage.cacheReadTokens) || 0)
    + (Number(usage.cacheWriteTokens) || 0)
}

function parseCompactionState(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('compaction projection state must be an object')
  }
  const { calls, totalTokens } = value
  if (!Number.isSafeInteger(calls) || calls < 0) {
    throw new TypeError('compaction projection state calls must be a non-negative integer')
  }
  if (typeof totalTokens !== 'number' || !Number.isFinite(totalTokens) || totalTokens < 0) {
    throw new TypeError('compaction projection state totalTokens must be a non-negative number')
  }
  return { calls, totalTokens }
}

const compactionStateSchema = { parse: parseCompactionState }

export const compactionProjectionDefinition = {
  key: COMPACTION_PROJECTION_KEY,
  stateSchema: compactionStateSchema,
  init: () => ({ calls: 0, totalTokens: 0 }),
  apply(state, event) {
    if (event === null || typeof event !== 'object' || event.type !== 'compaction/summary') return state
    return {
      calls: state.calls + 1,
      totalTokens: state.totalTokens + compactionTokensOf(event.data?.usage),
    }
  },
  wire: {
    viewSchema: compactionStateSchema,
    view: (state) => state,
    summary: false,
  },
  stateVersion: COMPACTION_PROJECTION_VERSION,
}
