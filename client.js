window.__ModuleLoader__.load({
  id: '@local/dsh-token-usage',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'token-usage'
    const PANEL_ID = 'token-usage'
    /** Must match COMPACTION_PROJECTION_KEY in the Host half. */
    const COMPACTION_PROJECTION_KEY = 'tokenUsageCompaction'
    const COMPACTION_DOCK_ID = 'token-usage-compaction'

    // ------------------------------------------------------------------
    // Dictionaries (flat keys; `{name}` placeholders are resolved by the
    // host locale service).
    // ------------------------------------------------------------------
    const zh = {
      nav: '工作区用量',
      title: '工作区用量',
      subtitle: '按工作区与对话统计本地会话日志的 Token 用量，并还原每个主对话及其子智能体实际使用的模型（只读）。',
      refresh: '刷新统计',
      refreshBusy: '正在刷新…',
      rescan: '重新扫描',
      rescanHint: '忽略缓存，重新读取全部会话日志',
      loading: '正在扫描本地会话日志…',
      loadingHint: '首次扫描会读取全部历史会话并写入本地缓存，之后按会话文件版本增量刷新。',
      loadError: '无法读取用量数据。',
      retry: '重试',
      empty: '所选筛选条件下没有 Token 用量。',
      emptyHint: '试试放宽时间范围、切换工作区/模型或清空标题搜索。',
      emptyNoData: '还没有可统计的本地会话用量。',
      emptyNoDataHint: '开始一段对话并产生模型调用后，刷新统计即可在这里看到用量。',
      viewWorkspace: '按工作区',
      viewSession: '按对话与子智能体',
      filterWorkspace: '工作区',
      filterAllWorkspaces: '全部工作区',
      filterModel: '模型',
      filterAllModels: '全部模型',
      filterSearch: '对话标题',
      filterSearchPlaceholder: '搜索对话标题…',
      filterRange: '时间范围',
      rangeToday: '今天',
      range7d: '近7天',
      range30d: '近30天',
      rangeAll: '全部',
      cardTotalRange: '累计总 Token · {range}',
      cardInput: '输入',
      cardOutput: '输出',
      cardCacheRead: '缓存读',
      cardCacheWrite: '缓存写',
      cardWorkspaces: '活跃工作区',
      cardWorkspacesHint: '平均每工作区 {avg} Token',
      cardConversations: '主对话',
      cardConversationsHint: '子智能体 {subagents} 个',
      cardModels: '模型占比',
      cardModelsHint: '{models} 个模型',
      cardModelRanking: '模型 Token 排行',
      cardModelRankingHint: '按 Token 降序',
      cardCacheHit: '缓存命中率',
      cardCacheHitHint: '总体 · 缓存读 {read} / 输入类 {prompt}',
      cardCacheHitTitle: '缓存读 Token ÷（输入 + 缓存读 + 缓存写）',
      cardCalls: '{count} 次模型调用',
      tableWorkspace: '工作区',
      tableConversations: '主对话',
      tableTokens: '总 Token',
      tableModels: '模型分布',
      tableConversation: '对话',
      tableLastActive: '最后活跃',
      tableOwn: '主会话',
      tableSubagents: '子智能体',
      tableCombined: '合计',
      rowNoTitle: '未命名对话',
      rowReadFailed: '读取失败',
      rowOrphan: '孤儿子智能体',
      filterReset: '清除筛选',
      viewsLabel: '视图',
      treeOwn: '本对话自身',
      treeSubagents: '子智能体',
      treeTotal: '合计',
      treeAssigned: '分配',
      treeNoUsage: '暂无用量。',
      treeNoSubagents: '该主对话没有派发子智能体。',
      treeCompaction: '压缩摘要',
      compactionCount: '压缩 {count} 次',
      compactionTitle: '累计压缩摘要 {count} 次 · {tokens} Token',
      treeForkNote: 'fork 子会话已跳过继承自父会话的 {count} 条历史事件。',
      statsShort: '更新于 {time} · {sessions} 个会话 · 用时 {ms} ms',
      statsTitle: '读取 {read} 个会话 · 内存缓存 {memory} · 磁盘缓存 {disk} · 用时 {ms} ms',
      statsFailedShort: '{count} 个会话读取失败',
      statsFailures: '读取失败的会话',
      refreshFailed: '刷新失败',
      errorTimeout: '请求超时，请重试。',
      errorHttp: '服务器返回 {status}。',
      errorInvalidPayload: '用量数据格式无效。',
      errorNetwork: '无法连接本地服务。',
      statsFailuresTruncated: '仅显示前 {shown} 个，共 {count} 个',
      unitTokens: 'Token',
      otherModels: '其他 {count} 个模型',
      viewInConversations: '在对话视图中查看',
      statsModelScoped: '已按模型 {model} 过滤，仅统计该模型的用量。',
      unknownWorkspace: '未知工作区',
      modelCalls: '{count} 次调用',
    }

    const en = {
      nav: 'Workspace usage',
      title: 'Workspace usage',
      subtitle: 'Token usage from local session logs by workspace and conversation, with the real model used by each conversation and its subagents (read-only).',
      refresh: 'Refresh',
      refreshBusy: 'Refreshing…',
      rescan: 'Rescan',
      rescanHint: 'Ignore the cache and re-read every session log',
      loading: 'Scanning local session logs…',
      loadingHint: 'The first scan reads every stored session and caches the result; later loads only re-read logs whose version changed.',
      loadError: 'Could not read usage data.',
      retry: 'Retry',
      empty: 'No token usage matches the current filters.',
      emptyHint: 'Try a wider time range, another workspace or model, or a shorter title search.',
      emptyNoData: 'No local session usage has been recorded yet.',
      emptyNoDataHint: 'Start a conversation and make a model call, then refresh to see its usage here.',
      viewWorkspace: 'By workspace',
      viewSession: 'By conversation & subagents',
      filterWorkspace: 'Workspace',
      filterAllWorkspaces: 'All workspaces',
      filterModel: 'Model',
      filterAllModels: 'All models',
      filterSearch: 'Conversation title',
      filterSearchPlaceholder: 'Search conversation titles…',
      filterRange: 'Time range',
      rangeToday: 'Today',
      range7d: '7 days',
      range30d: '30 days',
      rangeAll: 'All time',
      cardTotalRange: 'Total tokens · {range}',
      cardInput: 'Input',
      cardOutput: 'Output',
      cardCacheRead: 'Cache read',
      cardCacheWrite: 'Cache write',
      cardWorkspaces: 'Active workspaces',
      cardWorkspacesHint: '{avg} tokens per workspace',
      cardConversations: 'Conversations',
      cardConversationsHint: 'subagents: {subagents}',
      cardModels: 'Model mix',
      cardModelsHint: 'models: {models}',
      cardModelRanking: 'Model token ranking',
      cardModelRankingHint: 'ranked by tokens',
      cardCacheHit: 'Cache hit rate',
      cardCacheHitHint: 'overall · cache read {read} / prompt tokens {prompt}',
      cardCacheHitTitle: 'Cache-read tokens ÷ (input + cache read + cache write)',
      cardCalls: 'model calls: {count}',
      tableWorkspace: 'Workspace',
      tableConversations: 'Conversations',
      tableTokens: 'Tokens',
      tableModels: 'Model mix',
      tableConversation: 'Conversation',
      tableLastActive: 'Last active',
      tableOwn: 'Main session',
      tableSubagents: 'Subagents',
      tableCombined: 'Total',
      rowNoTitle: 'Untitled conversation',
      rowReadFailed: 'Read failed',
      rowOrphan: 'Orphan subagent',
      filterReset: 'Clear filters',
      viewsLabel: 'Views',
      treeOwn: 'This conversation',
      treeSubagents: 'Subagents',
      treeTotal: 'Total',
      treeAssigned: 'Assigned',
      treeNoUsage: 'No usage.',
      treeNoSubagents: 'This conversation spawned no subagents.',
      treeCompaction: 'Compaction summaries',
      compactionCount: 'compactions: {count}',
      compactionTitle: 'compaction summaries: {count} · {tokens} tokens',
      treeForkNote: 'inherited parent events skipped: {count}',
      statsShort: 'Updated {time} · sessions: {sessions} · {ms} ms',
      statsTitle: 'sessions read: {read} · memory hits: {memory} · disk hits: {disk} · {ms} ms',
      statsFailedShort: 'failed reads: {count}',
      statsFailures: 'Sessions that failed to read',
      refreshFailed: 'Refresh failed',
      errorTimeout: 'The request timed out. Try again.',
      errorHttp: 'The server returned {status}.',
      errorInvalidPayload: 'The usage payload is invalid.',
      errorNetwork: 'Could not reach the local service.',
      statsFailuresTruncated: 'showing {shown} of {count}',
      unitTokens: 'tokens',
      otherModels: 'more models: {count}',
      viewInConversations: 'Open in conversation view',
      statsModelScoped: 'Filtered to {model}; only that model\u2019s usage is counted.',
      unknownWorkspace: 'Unknown workspace',
      modelCalls: 'calls: {count}',
    }

    function fallbackT(key, params) {
      const template = zh[key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
    }

    // ------------------------------------------------------------------
    // Formatting and usage helpers
    // ------------------------------------------------------------------
    function emptyUsage() {
      return { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 0, calls: 0 }
    }

    function addUsage(target, usage) {
      if (!usage) return target
      target.inputTokens += Number(usage.inputTokens) || 0
      target.outputTokens += Number(usage.outputTokens) || 0
      target.cacheReadTokens += Number(usage.cacheReadTokens) || 0
      target.cacheWriteTokens += Number(usage.cacheWriteTokens) || 0
      target.totalTokens += Number(usage.totalTokens) || 0
      target.calls += Number(usage.calls) || 0
      return target
    }

    function fmtTokens(value) {
      const n = Number(value)
      if (!Number.isFinite(n)) return '0'
      if (n < 1e3) return String(Math.round(n))
      const units = [[1e3, 'K'], [1e6, 'M'], [1e9, 'B'], [1e12, 'T']]
      let index = 0
      for (let i = units.length - 1; i >= 0; i -= 1) {
        if (n >= units[i][0]) {
          index = i
          break
        }
      }
      let scaled = n / units[index][0]
      let text = trimFixed(scaled)
      if (Number(text) >= 1000 && index < units.length - 1) {
        index += 1
        scaled = n / units[index][0]
        text = trimFixed(scaled)
      }
      return text + units[index][1]
    }

    function trimFixed(value) {
      return value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
    }

    function fmtFull(value) {
      const n = Number(value)
      return Number.isFinite(n) ? n.toLocaleString() : '0'
    }

    function fmtPct(value, total) {
      if (!total || total <= 0) return '0%'
      return (value / total * 100).toFixed(1).replace(/\.0$/, '') + '%'
    }

    function two(value) {
      return String(value).padStart(2, '0')
    }

    function fmtDateTime(ms) {
      const date = new Date(Number(ms))
      if (Number.isNaN(date.getTime())) return '—'
      return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`
    }

    function fmtShortDateTime(ms) {
      const date = new Date(Number(ms))
      if (Number.isNaN(date.getTime())) return '—'
      const now = new Date()
      const year = date.getFullYear() === now.getFullYear() ? '' : date.getFullYear() + '-'
      return `${year}${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`
    }

    function fmtClock(ms) {
      const date = new Date(Number(ms))
      if (Number.isNaN(date.getTime())) return '—'
      return `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`
    }

    function dayKeyOf(date) {
      return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
    }

    /** Shift one calendar-day key without crossing a browser timezone. */
    function shiftDayKey(key, days) {
      const parts = String(key).split('-').map(Number)
      if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return key
      const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
      date.setUTCDate(date.getUTCDate() - days)
      return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`
    }

    function rangeCutoff(range, todayKey) {
      if (range === 'all') return ''
      if (range === 'today') return todayKey
      return shiftDayKey(todayKey, range === '7d' ? 6 : 29)
    }

    function rangeLabelOf(range, t) {
      return t('range' + range.charAt(0).toUpperCase() + range.slice(1))
    }

    /**
     * Canonicalize provider aliases for display and filter grouping. The Host
     * payload keeps the real provider/model per message; this layer only merges
     * aliases such as `deepseek-account` and `deepseek-official` for the UI.
     */
    function canonicalProvider(provider) {
      const value = String(provider ?? '').toLowerCase()
      if (value === 'deepseek' || value.startsWith('deepseek')) return 'deepseek'
      if (value === 'zai' || value === 'zhipu' || value === 'bigmodel' || value.startsWith('zai')) return 'zai'
      if (value === 'openai' || value === 'azure' || value === 'azure-openai') return 'openai'
      if (value === 'anthropic' || value === 'claude') return 'anthropic'
      if (value === 'google' || value === 'gemini') return 'google'
      return value || 'unknown'
    }

    function providerLabel(canonical) {
      switch (canonical) {
        case 'deepseek': return 'DeepSeek'
        case 'zai': return 'GLM'
        case 'openai': return 'GPT'
        case 'anthropic': return 'Claude'
        case 'google': return 'Gemini'
        case 'unknown': return 'Unknown'
        default: return String(canonical).replace(/\b([a-z])/g, (match, letter) => letter.toUpperCase())
      }
    }

    function prettyWords(value) {
      return value
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b([a-z])/g, (match, letter) => letter.toUpperCase())
    }

    /** One concise display name; the raw provider/model stays in the tooltip. */
    function modelDisplayName(canonical, model) {
      const raw = String(model ?? '').trim()
      const label = providerLabel(canonical)
      if (raw === '') return label
      let rest = raw
      if (canonical === 'deepseek') rest = raw.replace(/^deepseek[^a-z0-9]*/i, '')
      else if (canonical === 'zai') rest = raw.replace(/^glm[^a-z0-9]*/i, '')
      else if (canonical === 'anthropic') rest = raw.replace(/^claude[^a-z0-9]*/i, '')
      else if (canonical === 'openai' && /^gpt/i.test(raw)) {
        return 'GPT-' + raw.replace(/^gpt[^a-z0-9]*/i, '')
      }
      const pretty = prettyWords(rest)
      if (pretty === '') return label
      if (pretty.toLowerCase().startsWith(label.toLowerCase())) return pretty
      return label + ' ' + pretty
    }

    function parseRawKey(rawKey) {
      const slash = rawKey.indexOf('/')
      return slash === -1
        ? { provider: 'unknown', model: rawKey }
        : { provider: rawKey.slice(0, slash), model: rawKey.slice(slash + 1) }
    }

    function canonicalKeyOfRaw(rawKey) {
      const { provider, model } = parseRawKey(rawKey)
      return canonicalProvider(provider) + '|' + model.toLowerCase()
    }

    const PROVIDER_COLORS = {
      deepseek: '#4d6bfe',
      zai: '#0f9f8f',
      openai: '#8b5cf6',
      anthropic: '#d97757',
      google: '#22a06b',
      unknown: '#94a3b8',
    }

    /** Colour bars for the four parts of the total token card. */
    const USAGE_COLORS = {
      input: '#4d6bfe',
      output: '#22a06b',
      cacheRead: '#8b5cf6',
      cacheWrite: '#d97706',
    }

    function modelColor(entry) {
      return PROVIDER_COLORS[entry.provider] || PROVIDER_COLORS.unknown
    }

    /** Full-opacity for the leading model of a provider, lighter variants after. */
    function modelOpacity(index) {
      return [1, 0.84, 0.68, 0.54, 0.44][index % 5]
    }

    function collectModel(map, rawKey, usage) {
      if (!usage) return
      const key = canonicalKeyOfRaw(rawKey)
      let entry = map.get(key)
      if (entry === undefined) {
        const { provider, model } = parseRawKey(rawKey)
        const canonical = canonicalProvider(provider)
        entry = {
          key,
          provider: canonical,
          providerLabel: providerLabel(canonical),
          model,
          label: modelDisplayName(canonical, model),
          rawKeys: [],
          usage: emptyUsage(),
        }
        map.set(key, entry)
      }
      if (!entry.rawKeys.includes(rawKey)) entry.rawKeys.push(rawKey)
      addUsage(entry.usage, usage)
    }

    function mergeModel(map, entry) {
      let target = map.get(entry.key)
      if (target === undefined) {
        target = {
          ...entry,
          rawKeys: [...entry.rawKeys],
          usage: emptyUsage(),
        }
        map.set(entry.key, target)
      } else {
        for (const rawKey of entry.rawKeys) {
          if (!target.rawKeys.includes(rawKey)) target.rawKeys.push(rawKey)
        }
      }
      addUsage(target.usage, entry.usage)
    }

    function sortModels(map) {
      return Array.from(map.values()).sort((left, right) => right.usage.totalTokens - left.usage.totalTokens)
    }

    function usageInRange(record, range, cutoff, modelKey) {
      const out = emptyUsage()
      if (!record) return out
      if (range === 'all') {
        if (!modelKey) {
          addUsage(out, record.totals)
          return out
        }
        for (const [rawKey, usage] of Object.entries(record.models || {})) {
          if (canonicalKeyOfRaw(rawKey) === modelKey) addUsage(out, usage)
        }
        return out
      }
      if (!modelKey) {
        for (const [day, bucket] of Object.entries(record.days || {})) {
          if (day >= cutoff) addUsage(out, bucket)
        }
        return out
      }
      for (const [day, bucket] of Object.entries(record.days || {})) {
        if (day < cutoff) continue
        for (const [rawKey, usage] of Object.entries(bucket.models || {})) {
          if (canonicalKeyOfRaw(rawKey) === modelKey) addUsage(out, usage)
        }
      }
      return out
    }

    function modelsFor(record, range, cutoff, modelKey) {
      const map = new Map()
      if (!record) return []
      if (range === 'all') {
        for (const [rawKey, usage] of Object.entries(record.models || {})) {
          if (modelKey && canonicalKeyOfRaw(rawKey) !== modelKey) continue
          collectModel(map, rawKey, usage)
        }
        return sortModels(map)
      }
      for (const [day, bucket] of Object.entries(record.days || {})) {
        if (day < cutoff) continue
        for (const [rawKey, usage] of Object.entries(bucket.models || {})) {
          if (modelKey && canonicalKeyOfRaw(rawKey) !== modelKey) continue
          collectModel(map, rawKey, usage)
        }
      }
      return sortModels(map)
    }

    /**
     * A subagent edge: current logs mark `origin`, legacy logs only carry a
     * depth. A forked main conversation also carries `parentId`, so it is not
     * a subagent unless `isRoot` explicitly says it is.
     */
    function isSubagentSession(session) {
      return session.origin === 'subagent'
        || ((session.origin === null || session.origin === undefined)
          && Number(session.headerDepth) > 0 && typeof session.parentId === 'string')
    }

    // DOM ids/ARIA IDREFs must stay safe when a raw workspace id is a path
    // such as `path:/home/user/My Project`. React keys keep the raw identity.
    const domTokens = new Map()
    let domTokenSeq = 0
    function domToken(prefix, raw) {
      const key = prefix + '\u0000' + String(raw)
      let token = domTokens.get(key)
      if (token === undefined) {
        domTokenSeq += 1
        token = prefix + '-' + domTokenSeq.toString(36)
        domTokens.set(key, token)
      }
      return token
    }

    function buildIndex(data) {
      const sessions = Array.isArray(data?.sessions) ? data.sessions : []
      const byId = new Map(sessions.map((session) => [session.id, session]))
      const children = new Map()
      for (const session of sessions) {
        // A forked main conversation also carries `parentId`; it is a root, not
        // a subagent edge, so it must not appear under its source conversation.
        if (session.isRoot === true || !isSubagentSession(session)) continue
        const parentId = session.parentId
        if (typeof parentId !== 'string' || parentId === session.id || !byId.has(parentId)) continue
        const list = children.get(parentId)
        if (list === undefined) children.set(parentId, [session.id])
        else list.push(session.id)
      }
      for (const list of children.values()) {
        list.sort((left, right) => (
          (byId.get(left)?.createdAt || 0) - (byId.get(right)?.createdAt || 0)
        ))
      }
      const roots = sessions.filter((session) => (
        session.isRoot === true
        || !isSubagentSession(session)
        || session.parentId === null || session.parentId === undefined || !byId.has(session.parentId)
      ))
      const workspaceById = new Map((data?.workspaces || []).map((workspace) => [workspace.id, workspace]))
      return { sessions, byId, children, roots, workspaceById }
    }

    function descendantsOf(index, rootId) {
      const out = []
      const visited = new Set([rootId])
      const visit = (parentId) => {
        for (const childId of index.children.get(parentId) || []) {
          if (visited.has(childId)) continue
          visited.add(childId)
          const record = index.byId.get(childId)
          if (record === undefined) continue
          out.push(record)
          visit(childId)
        }
      }
      visit(rootId)
      return out
    }

    /**
     * Fold every root conversation's range/model usage once. Workspace and
     * title filters only narrow this ready list, so typing in the title search
     * does not re-aggregate every model and day bucket.
     */
    function collectGroups(index, range, cutoff, modelKey) {
      const groups = []
      for (const root of index.roots) {
        const descendants = descendantsOf(index, root.id)
        const own = usageInRange(root, range, cutoff, modelKey)
        const ownModels = modelsFor(root, range, cutoff, modelKey)
        const subs = descendants.map((record) => ({
          record,
          usage: usageInRange(record, range, cutoff, modelKey),
          models: modelsFor(record, range, cutoff, modelKey),
        }))
        const subTotal = emptyUsage()
        for (const sub of subs) addUsage(subTotal, sub.usage)
        const total = emptyUsage()
        addUsage(total, own)
        addUsage(total, subTotal)
        if (total.totalTokens <= 0) continue
        let lastActiveAt = Number(root.lastActiveAt) || 0
        for (const record of descendants) lastActiveAt = Math.max(lastActiveAt, Number(record.lastActiveAt) || 0)
        const modelMap = new Map()
        for (const entry of ownModels) mergeModel(modelMap, entry)
        for (const sub of subs) {
          for (const entry of sub.models) mergeModel(modelMap, entry)
        }
        groups.push({
          root,
          descendants,
          subs,
          own,
          ownModels,
          subTotal,
          total,
          models: sortModels(modelMap),
          lastActiveAt,
        })
      }
      groups.sort((left, right) => right.lastActiveAt - left.lastActiveAt)
      return groups
    }

    function computeDashboard(data, filters, prepared) {
      const index = prepared?.index ?? buildIndex(data)
      const todayKey = typeof data?.hostToday === 'string' && data.hostToday !== ''
        ? data.hostToday
        : dayKeyOf(new Date())
      const cutoff = prepared?.cutoff ?? rangeCutoff(filters.range, todayKey)
      const allGroups = prepared?.allGroups ?? collectGroups(index, filters.range, cutoff, filters.modelKey)
      const query = filters.query.trim().toLowerCase()
      const groups = []
      for (const group of allGroups) {
        if (filters.workspaceId !== '' && group.root.workspaceId !== filters.workspaceId) continue
        if (query !== '' && !String(group.root.title || '').toLowerCase().includes(query)) continue
        groups.push(group)
      }

      const totals = emptyUsage()
      const modelTotals = new Map()
      const workspaceMap = new Map()
      for (const group of groups) {
        addUsage(totals, group.total)
        for (const entry of group.models) mergeModel(modelTotals, entry)
        const workspaceId = group.root.workspaceId
        let workspace = workspaceMap.get(workspaceId)
        if (workspace === undefined) {
          workspace = {
            id: workspaceId,
            info: index.workspaceById.get(workspaceId) || { id: workspaceId, title: workspaceId, path: '' },
            groups: [],
            usage: emptyUsage(),
            models: new Map(),
          }
          workspaceMap.set(workspaceId, workspace)
        }
        workspace.groups.push(group)
        addUsage(workspace.usage, group.total)
        for (const entry of group.models) mergeModel(workspace.models, entry)
      }

      const workspaces = Array.from(workspaceMap.values())
        .map((workspace) => ({ ...workspace, models: sortModels(workspace.models) }))
        .sort((left, right) => right.usage.totalTokens - left.usage.totalTokens)

      let subagentCount = 0
      for (const group of groups) subagentCount += group.descendants.length

      return {
        index,
        groups,
        workspaces,
        totals,
        models: sortModels(modelTotals),
        workspaceCount: workspaces.length,
        subagentCount,
        cutoff,
      }
    }

    function modelOptionsOf(data) {
      const map = new Map()
      const sessions = Array.isArray(data?.sessions) ? data.sessions : []
      for (const session of sessions) {
        if (!session || typeof session !== 'object') continue
        for (const [rawKey, usage] of Object.entries(session.models || {})) collectModel(map, rawKey, usage)
      }
      return sortModels(map)
    }

    // ------------------------------------------------------------------
    // Host transport
    // ------------------------------------------------------------------
    function transportError(code, message, detail) {
      const error = new Error(message || code)
      error.code = code
      if (detail !== undefined) error.detail = detail
      return error
    }

    function formatTransportError(value, t) {
      if (value === null || value === undefined || value === '') return ''
      if (typeof value === 'string') return value
      const code = value.code
      const detail = typeof value.detail === 'string' && value.detail !== '' ? value.detail : ''
      let text
      if (code === 'timeout') text = t('errorTimeout')
      else if (code === 'http') text = t('errorHttp', { status: value.status ?? '' })
      else if (code === 'invalid-payload') text = t('errorInvalidPayload')
      else if (code === 'network') text = t('errorNetwork')
      else text = value.message ? value.message : String(value)
      return detail === '' ? text : text + ' · ' + detail
    }

    async function fetchStats(force) {
      const transport = globalThis.__DSH_TRANSPORT__
      const doFetch = transport !== undefined && typeof transport.fetch === 'function'
        ? transport.fetch.bind(transport)
        : globalThis.fetch.bind(globalThis)
      const path = 'api/token-usage/stats' + (force ? '?refresh=1' : '')
      let timer = 0
      const timeout = new Promise((_resolve, reject) => {
        if (typeof setTimeout !== 'function') return
        timer = setTimeout(() => reject(transportError('timeout', 'request timed out')), 180000)
      })
      try {
        let response
        try {
          response = await Promise.race([
            doFetch(path, { method: 'GET', headers: { accept: 'application/json' } }),
            timeout,
          ])
        } catch (failure) {
          if (failure !== null && typeof failure === 'object' && typeof failure.code === 'string') throw failure
          const detail = failure && failure.message ? failure.message : String(failure)
          throw transportError('network', detail, detail)
        }
        if (!response.ok) {
          let detail
          try {
            const body = await response.json()
            if (body && typeof body.error === 'string' && body.error !== '') detail = body.error
          } catch {
            // A non-JSON error body keeps the status line only.
          }
          const error = transportError('http', 'HTTP ' + response.status + (detail ? ': ' + detail : ''), detail)
          error.status = response.status
          throw error
        }
        let body
        try {
          body = await response.json()
        } catch (failure) {
          const detail = failure && failure.message ? failure.message : undefined
          throw transportError('invalid-payload', 'invalid usage payload', detail)
        }
        if (body === null || typeof body !== 'object' || body.ok !== true) {
          const detail = body && typeof body.error === 'string' && body.error !== '' ? body.error : undefined
          throw transportError('invalid-payload', detail ?? 'invalid usage payload', detail)
        }
        if (!Array.isArray(body.sessions) || !Array.isArray(body.workspaces)) {
          throw transportError('invalid-payload', 'invalid usage payload')
        }
        const sessions = body.sessions.filter((session) => (
          session !== null && typeof session === 'object' && typeof session.id === 'string'
        ))
        const workspaces = body.workspaces.filter((workspace) => (
          workspace !== null && typeof workspace === 'object' && typeof workspace.id === 'string'
        ))
        const failures = Array.isArray(body.stats?.failures)
          ? body.stats.failures.filter((failure) => (
            failure !== null && typeof failure === 'object'
              && typeof failure.id === 'string' && typeof failure.error === 'string'
          ))
          : []
        const stats = body.stats !== null && typeof body.stats === 'object' && !Array.isArray(body.stats)
          ? { ...body.stats, failures }
          : { failures }
        return { ...body, sessions, workspaces, stats }
      } finally {
        if (timer !== 0) clearTimeout(timer)
      }
    }

    // ------------------------------------------------------------------
    // Small presentational pieces
    // ------------------------------------------------------------------
    function IconUsage({ size }) {
      const edge = typeof size === 'number' && size > 0 ? size : 18
      return h('svg', {
        width: edge,
        height: edge,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        style: { display: 'block' },
      },
        h('path', { d: 'M4.2 19.2h15.6', stroke: 'currentColor', strokeWidth: '1.7', strokeLinecap: 'round' }),
        h('rect', { x: '5.4', y: '12.6', width: '3.3', height: '5', rx: '1', fill: 'currentColor' }),
        h('rect', { x: '10.4', y: '8.6', width: '3.3', height: '9', rx: '1', fill: 'currentColor', opacity: '0.82' }),
        h('rect', { x: '15.4', y: '4.8', width: '3.3', height: '12.8', rx: '1', fill: 'currentColor', opacity: '0.64' }),
      )
    }

    function IconCompaction() {
      return h('svg', {
        width: '14',
        height: '14',
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': true,
      },
        h('path', {
          d: 'M2.5 4.5 6 8l-3.5 3.5M13.5 4.5 10 8l3.5 3.5',
          stroke: 'currentColor',
          strokeWidth: '1.4',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }))
    }

    const DOCK_PILL_CSS = `.dsh-tu-compact-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  max-width: 100%;
  padding: 1px 8px;
  border-radius: var(--dsw-radius-sm, 6px);
  color: var(--dsw-alias-label-tertiary);
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dsh-tu-compact-pill svg { width: 14px; height: 14px; flex: none; }
.dsh-tu-compact-pill-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
`

    /**
     * Small reading in the chat composer dock. The host registers the
     * `tokenUsageCompaction` session projection, so useProjection subscribes
     * to the live value without any Fetch call or polling.
     */
    function CompactionDockPill(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT
      const useProjection = typeof props.useProjection === 'function'
        ? props.useProjection
        : () => undefined
      const value = useProjection(COMPACTION_PROJECTION_KEY)
      const count = Number(value?.calls) || 0
      if (count <= 0) return null
      const tokens = Number(value?.totalTokens) || 0
      const title = t('compactionTitle', { count, tokens: fmtFull(tokens) })
      return h(React.Fragment, null,
        h('style', { key: 'dsh-tu-dock-style' }, DOCK_PILL_CSS),
        h('span', {
          key: 'dsh-tu-compaction-pill',
          className: 'dsh-tu-compact-pill',
          'data-dsh-tu-compaction': 'true',
          title,
          'aria-label': title,
        },
          h(IconCompaction),
          h('span', { className: 'dsh-tu-compact-pill-label' }, t('compactionCount', { count }))))
    }

    function RefreshIcon({ spinning }) {
      return h('svg', {
        className: 'dsh-tu-refresh-icon' + (spinning ? ' is-spinning' : ''),
        width: '14',
        height: '14',
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': true,
      },
        h('path', { d: 'M13.1 6.6A5.4 5.4 0 1 0 13 10.4', stroke: 'currentColor', strokeWidth: '1.6', strokeLinecap: 'round' }),
        h('path', { d: 'M13.1 2.9v3.9H9.2', stroke: 'currentColor', strokeWidth: '1.6', strokeLinecap: 'round', strokeLinejoin: 'round' }),
      )
    }

    function chipTint(entry, index) {
      const color = modelColor(entry)
      const opacity = modelOpacity(index)
      return {
        background: `color-mix(in srgb, ${color} ${Math.round(9 + opacity * 5)}%, var(--tu-surface))`,
        borderColor: `color-mix(in srgb, ${color} ${Math.round(20 + opacity * 16)}%, var(--tu-border))`,
      }
    }

    function modelTitle(entry, t) {
      return `${entry.rawKeys.join(' · ')} · ${fmtFull(entry.usage.totalTokens)} ${t('unitTokens')}`
        + ` · ${t('cardInput')} ${fmtFull(entry.usage.inputTokens)}`
        + ` · ${t('cardOutput')} ${fmtFull(entry.usage.outputTokens)}`
        + ` · ${t('cardCacheRead')} ${fmtFull(entry.usage.cacheReadTokens)}`
        + ` · ${t('modelCalls', { count: entry.usage.calls })}`
    }

    function Chip({ entry, index, suffix, t }) {
      return h('span', { className: 'dsh-tu-chip', style: chipTint(entry, index), title: modelTitle(entry, t) },
        h('span', { className: 'dsh-tu-chip-dot', style: { background: modelColor(entry), opacity: modelOpacity(index) } }),
        h('span', { className: 'dsh-tu-chip-name' }, entry.label + (suffix ? ' · ' + suffix : '')),
        h('span', { className: 'dsh-tu-chip-tokens' }, fmtTokens(entry.usage.totalTokens)),
      )
    }

    function ModelChips({ models, t, limit }) {
      if (!models || models.length === 0) return h('span', { className: 'dsh-tu-muted' }, '—')
      const shown = limit === undefined ? models : models.slice(0, limit)
      const rest = models.length - shown.length
      const labelCounts = new Map()
      for (const entry of models) labelCounts.set(entry.label, (labelCounts.get(entry.label) || 0) + 1)
      const providerSeen = new Map()
      return h('div', { className: 'dsh-tu-chips' },
        shown.map((entry) => {
          const index = providerSeen.get(entry.provider) || 0
          providerSeen.set(entry.provider, index + 1)
          return h(Chip, {
            key: entry.key,
            entry,
            index,
            t,
            suffix: (labelCounts.get(entry.label) || 0) > 1 ? entry.provider : '',
          })
        }),
        rest > 0
          ? h('span', {
            key: 'more',
            className: 'dsh-tu-chip dsh-tu-chip-more',
            title: models.slice(shown.length).map((entry) => entry.rawKeys.join(' / ')).join(' · '),
          }, '+' + rest)
          : null,
      )
    }

    function NumCell({ usage, t, strong }) {
      const title = `${t('cardInput')} ${fmtFull(usage.inputTokens)} · ${t('cardOutput')} ${fmtFull(usage.outputTokens)}`
        + ` · ${t('cardCacheRead')} ${fmtFull(usage.cacheReadTokens)} · ${t('cardCacheWrite')} ${fmtFull(usage.cacheWriteTokens)}`
        + ` · ${t('treeTotal')} ${fmtFull(usage.totalTokens)}`
      return h('div', { className: 'dsh-tu-num' + (strong ? ' is-strong' : ''), title }, fmtTokens(usage.totalTokens))
    }

    function AnimatedExpand({ open, id, children }) {
      const [mounted, setMounted] = React.useState(open)
      const [expanded, setExpanded] = React.useState(open)
      React.useEffect(() => {
        if (open) {
          setMounted(true)
          let frame = null
          const activate = () => setExpanded(true)
          if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(activate)
          else activate()
          return () => {
            if (frame !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
          }
        }
        setExpanded(false)
        const timer = typeof setTimeout === 'function' ? setTimeout(() => setMounted(false), 320) : 0
        return () => {
          if (timer !== 0) clearTimeout(timer)
        }
      }, [open])
      return h('div', {
        id,
        className: 'dsh-tu-expand-inner' + (expanded ? ' is-open' : ''),
        'aria-hidden': expanded ? undefined : 'true',
        inert: expanded ? undefined : true,
      }, h('div', { className: 'dsh-tu-expand-clip' }, mounted ? children() : null))
    }

    function NameToggle({ open, label, onToggle, controls }) {
      return h('button', {
        type: 'button',
        className: 'dsh-tu-name-toggle',
        onClick: (event) => {
          event.stopPropagation()
          onToggle()
        },
        'aria-expanded': open,
        'aria-controls': controls,
        title: label,
      },
        h('span', { className: 'dsh-tu-caret', 'aria-hidden': true }, '▸'),
        h('span', { className: 'dsh-tu-name-text' }, label))
    }

    function Card({ label, value, hint, children, title }) {
      return h('section', { className: 'dsh-tu-card', title },
        h('div', { className: 'dsh-tu-card-label' }, label),
        value === undefined ? null : h('div', { className: 'dsh-tu-card-value' }, value),
        children || null,
        hint === undefined ? null : h('div', { className: 'dsh-tu-hint' }, hint),
      )
    }

    function UsageBreakdown({ usage, t }) {
      const total = Math.max(0, Number(usage?.totalTokens) || 0)
      const items = [
        [t('cardInput'), usage.inputTokens, USAGE_COLORS.input],
        [t('cardOutput'), usage.outputTokens, USAGE_COLORS.output],
        [t('cardCacheRead'), usage.cacheReadTokens, USAGE_COLORS.cacheRead],
        [t('cardCacheWrite'), usage.cacheWriteTokens, USAGE_COLORS.cacheWrite],
      ]
      return h('div', { className: 'dsh-tu-usage-bars' }, items.map(([label, value, color]) => {
        const tokens = Number(value) || 0
        const width = total > 0
          ? Math.max(0, Math.min(100, tokens / total * 100))
          : 0
        return h('div', {
          key: label,
          className: 'dsh-tu-usage-row',
          title: `${label} ${fmtFull(tokens)} · ${fmtPct(tokens, total)}`,
        },
          h('div', { className: 'dsh-tu-usage-head' },
            h('span', { className: 'dsh-tu-usage-name' },
              h('span', { className: 'dsh-tu-usage-dot', style: { background: color } }),
              label),
            h('span', { className: 'dsh-tu-usage-value' }, fmtTokens(tokens))),
          h('span', { className: 'dsh-tu-usage-bar', 'aria-hidden': true },
            h('span', {
              className: 'dsh-tu-usage-fill',
              style: {
                width: width + '%',
                background: color,
                minWidth: tokens > 0 ? '2px' : undefined,
              },
            })))
      }))
    }

    function ModelMix({ models, total, t }) {
      if (!models || models.length === 0) return h('p', { className: 'dsh-tu-note' }, t('treeNoUsage'))
      const top = models.slice(0, 5)
      const rest = models.slice(5)
      const restTokens = rest.reduce((sum, entry) => sum + entry.usage.totalTokens, 0)
      const denominator = total > 0 ? total : models.reduce((sum, entry) => sum + entry.usage.totalTokens, 0)
      const providerSeen = new Map()
      const segments = top.map((entry) => {
        const index = providerSeen.get(entry.provider) || 0
        providerSeen.set(entry.provider, index + 1)
        return {
          key: entry.key,
          label: entry.label,
          color: modelColor(entry),
          opacity: modelOpacity(index),
          tokens: entry.usage.totalTokens,
          title: modelTitle(entry, t),
        }
      })
      if (restTokens > 0) {
        segments.push({
          key: '__other__',
          label: t('otherModels', { count: rest.length }),
          color: 'var(--tu-muted)',
          opacity: 0.5,
          tokens: restTokens,
          title: rest.map((entry) => entry.rawKeys.join(' / ')).join(' · '),
        })
      }
      return h('div', { className: 'dsh-tu-mix' },
        h('div', { className: 'dsh-tu-mix-bar', 'aria-hidden': true }, segments.map((segment) => h('span', {
          key: segment.key,
          className: 'dsh-tu-mix-seg',
          style: {
            width: denominator > 0 ? segment.tokens / denominator * 100 + '%' : '0%',
            background: segment.color,
            opacity: segment.opacity,
          },
        }))),
        h('div', { className: 'dsh-tu-legend' }, segments.map((segment) => h('div', { key: segment.key, className: 'dsh-tu-legend-row' },
          h('span', { className: 'dsh-tu-legend-name' },
            h('span', { className: 'dsh-tu-chip-dot', style: { background: segment.color, opacity: segment.opacity } }),
            h('span', { className: 'dsh-tu-legend-text', title: segment.title }, segment.label)),
          h('span', { className: 'dsh-tu-legend-pct' }, fmtPct(segment.tokens, denominator)),
        ))),
      )
    }

    function cacheHitStats(usage) {
      const hitTokens = Number(usage?.cacheReadTokens) || 0
      const promptTokens = (Number(usage?.inputTokens) || 0)
        + hitTokens
        + (Number(usage?.cacheWriteTokens) || 0)
      return {
        hitTokens,
        promptTokens,
        ratio: promptTokens > 0 ? hitTokens / promptTokens : 0,
      }
    }

    function CacheHitBar({ usage, t }) {
      const stats = cacheHitStats(usage)
      const width = stats.promptTokens > 0
        ? Math.max(0, Math.min(100, stats.hitTokens / stats.promptTokens * 100))
        : 0
      return h('div', { className: 'dsh-tu-hitbar', title: t('cardCacheHitTitle'), 'aria-hidden': true },
        h('span', { className: 'dsh-tu-hitbar-hit', style: { width: width + '%' } }),
        h('span', { className: 'dsh-tu-hitbar-miss', style: { width: (100 - width) + '%' } }))
    }

    function CacheHitModels({ models, t }) {
      if (!models || models.length === 0) return null
      const top = models.slice(0, 5)
      const rest = models.slice(5)
      return h('div', { className: 'dsh-tu-hit-models' },
        top.map((entry) => {
          const hit = cacheHitStats(entry.usage)
          return h('div', {
            key: entry.key,
            className: 'dsh-tu-hit-model-row',
            title: modelTitle(entry, t),
          },
            h('span', { className: 'dsh-tu-hit-model-dot', style: { background: modelColor(entry) } }),
            h('span', { className: 'dsh-tu-hit-model-name' }, entry.label),
            h('span', { className: 'dsh-tu-hit-model-pct' },
              hit.promptTokens > 0 ? fmtPct(hit.hitTokens, hit.promptTokens) : '—'))
        }),
        rest.length > 0
          ? h('div', { className: 'dsh-tu-note' }, t('otherModels', { count: rest.length }))
          : null)
    }

    function ModelRanking({ models, total, t }) {
      if (!models || models.length === 0) return h('p', { className: 'dsh-tu-note' }, t('treeNoUsage'))
      const top = models.slice(0, 5)
      const rest = models.slice(5)
      const denominator = total > 0
        ? total
        : models.reduce((sum, entry) => sum + (Number(entry.usage.totalTokens) || 0), 0)
      return h('div', { className: 'dsh-tu-rank-wrap' },
        h('ol', { className: 'dsh-tu-rank' }, top.map((entry, index) => {
          const tokens = Number(entry.usage.totalTokens) || 0
          const width = denominator > 0
            ? Math.max(0, Math.min(100, tokens / denominator * 100))
            : 0
          return h('li', { key: entry.key, className: 'dsh-tu-rank-row', title: modelTitle(entry, t) },
            h('div', { className: 'dsh-tu-rank-head' },
              h('span', { className: 'dsh-tu-rank-index' }, String(index + 1)),
              h('span', { className: 'dsh-tu-rank-dot', style: { background: modelColor(entry) } }),
              h('span', { className: 'dsh-tu-rank-name' }, entry.label),
              h('span', { className: 'dsh-tu-rank-tokens' }, fmtTokens(tokens))),
            h('span', { className: 'dsh-tu-rank-bar', 'aria-hidden': true },
              h('span', {
                className: 'dsh-tu-rank-fill',
                style: { width: width + '%', background: modelColor(entry) },
              })))
        })),
        rest.length > 0
          ? h('div', { className: 'dsh-tu-note' }, t('otherModels', { count: rest.length }))
          : null)
    }

    function TreeMetrics({ usage, t }) {
      return h('div', { className: 'dsh-tu-tree-metrics' },
        h('span', { className: 'dsh-tu-tree-total', title: fmtFull(usage.totalTokens) + ' ' + t('unitTokens') }, fmtTokens(usage.totalTokens)),
        h('span', { className: 'dsh-tu-tree-calls' }, t('modelCalls', { count: usage.calls })),
      )
    }

    function TreeIo({ usage, t }) {
      return h('div', { className: 'dsh-tu-tree-io' },
        h('span', null, t('cardInput') + ' ' + fmtTokens(usage.inputTokens)),
        h('span', null, t('cardOutput') + ' ' + fmtTokens(usage.outputTokens)),
        h('span', null, t('cardCacheRead') + ' ' + fmtTokens(usage.cacheReadTokens)),
        h('span', null, t('treeTotal') + ' ' + fmtTokens(usage.totalTokens)),
      )
    }

    function CompactionBadge({ compaction, t }) {
      const count = Number(compaction?.calls) || 0
      if (count <= 0) return null
      const tokens = Number(compaction?.totalTokens) || 0
      return h('span', {
        className: 'dsh-tu-chip dsh-tu-chip-compaction',
        title: t('compactionTitle', { count, tokens: fmtFull(tokens) }),
      }, t('compactionCount', { count }))
    }

    function assignedText(record) {
      const assigned = Array.isArray(record.assigned) ? record.assigned : []
      return assigned.map((entry) => {
        const canonical = canonicalProvider(entry.provider)
        return modelDisplayName(canonical, entry.model)
          + (entry.reasoningEffort ? ' · ' + entry.reasoningEffort : '')
      })
    }

    function SubagentNode({ sub, models, t }) {
      const record = sub.record
      const usage = sub.usage
      const assigned = assignedText(record)
      const indent = Math.max(0, Number(record.depth) - 1) * 12
      return h('div', { className: 'dsh-tu-tree-item', style: indent > 0 ? { marginLeft: 14 + indent + 'px' } : undefined },
        h('div', { className: 'dsh-tu-tree-card' },
          h('div', { className: 'dsh-tu-tree-head' },
            h('div', { className: 'dsh-tu-tree-title' },
              h('strong', null, record.label || record.title || t('rowNoTitle')),
              h('small', { title: record.id }, record.id)),
            h(TreeMetrics, { usage, t })),
          assigned.length > 0
            ? h('div', { className: 'dsh-tu-tree-assigned' },
              h('span', { className: 'dsh-tu-muted' }, t('treeAssigned')),
              h('span', { title: (record.assigned || []).map((entry) => entry.provider + '/' + entry.model).join(' · ') }, assigned.join(' / ')))
            : null,
          models.length > 0
            ? h(ModelChips, { models, t })
            : h('span', { className: 'dsh-tu-note' }, t('treeNoUsage')),
          h(TreeIo, { usage, t }),
          record.status === 'error' || (Number(record.compaction?.calls) || 0) > 0
            ? h('div', { className: 'dsh-tu-chips' },
              record.status === 'error'
                ? h('span', { className: 'dsh-tu-chip dsh-tu-chip-error' }, t('rowReadFailed'))
                : null,
              h(CompactionBadge, { compaction: record.compaction, t }))
            : null,
          record.inheritedEventCount > 0
            ? h('div', { className: 'dsh-tu-note' }, t('treeForkNote', { count: record.inheritedEventCount }))
            : null,
        ),
      )
    }

    function ConversationExpansion({ group, modelKey, t }) {
      const ownModels = group.ownModels || []
      return h('div', { className: 'dsh-tu-expand-body' },
        h('div', { className: 'dsh-tu-tree' },
          h('div', { className: 'dsh-tu-tree-root' },
            h('div', { className: 'dsh-tu-tree-head' },
              h('div', { className: 'dsh-tu-tree-title' },
                h('strong', null, t('treeOwn')),
                h('small', null, fmtDateTime(group.root.createdAt))),
              h(TreeMetrics, { usage: group.own, t })),
            ownModels.length > 0
              ? h(ModelChips, { models: ownModels, t })
              : h('span', { className: 'dsh-tu-note' }, t('treeNoUsage')),
            h(TreeIo, { usage: group.own, t }),
            modelKey === '' && group.root.compaction && group.root.compaction.calls > 0
              ? h('div', { className: 'dsh-tu-note' }, t('treeCompaction') + ': '
                + t('modelCalls', { count: group.root.compaction.calls }) + ' · '
                + fmtFull(group.root.compaction.totalTokens) + ' ' + t('unitTokens'))
              : null,
          ),
          group.subs.length > 0
            ? h('div', { className: 'dsh-tu-tree-section-title' }, t('treeSubagents') + ' · ' + group.subs.length)
            : h('div', { className: 'dsh-tu-note' }, t('treeNoSubagents')),
          group.subs.map((sub) => h(SubagentNode, {
            key: sub.record.id,
            sub,
            models: sub.models || [],
            t,
          })),
        ),
      )
    }

    function WorkspaceConversation({ group, t, onOpen }) {
      return h('button', {
        type: 'button',
        className: 'dsh-tu-ws-conv',
        onClick: (event) => {
          event.stopPropagation()
          onOpen(group.root.id)
        },
        title: t('viewInConversations'),
      },
        h('div', { className: 'dsh-tu-ws-conv-top' },
          h('span', { className: 'dsh-tu-ws-conv-title' }, group.root.title || t('rowNoTitle')),
          h(CompactionBadge, { compaction: group.root.compaction, t }),
          h('span', { className: 'dsh-tu-ws-conv-tokens' }, fmtTokens(group.total.totalTokens))),
        h('div', { className: 'dsh-tu-ws-conv-bottom' },
          h('span', {
            className: 'dsh-tu-ws-conv-time',
            title: fmtDateTime(group.lastActiveAt),
          }, fmtShortDateTime(group.lastActiveAt)),
          h(ModelChips, { models: group.models, t, limit: 2 })),
      )
    }

    function RefreshControl({ busy, onRefresh, onRescan, t }) {
      const main = h('button', {
        type: 'button',
        className: 'dsh-tu-refresh-main',
        onClick: onRefresh,
        disabled: busy,
        title: t('refresh'),
        'aria-label': busy ? t('refreshBusy') : t('refresh'),
      },
        h(RefreshIcon, { spinning: busy }),
        h('span', { className: 'dsh-tu-refresh-label' }, busy ? t('refreshBusy') : t('refresh')))
      const menu = h('div', { className: 'dsh-tu-menu' },
        h('button', {
          type: 'button',
          className: 'dsh-tu-menu-item',
          disabled: busy,
          onClick: (event) => {
            if (busy) return
            const details = event.currentTarget.closest('details')
            const summary = details === null ? null : details.querySelector('summary')
            if (details !== null) details.open = false
            if (summary !== null && typeof summary.focus === 'function') summary.focus()
            onRescan()
          },
        },
          h('span', null, t('rescan')),
          h('small', null, t('rescanHint'))))
      const more = h('details', { className: 'dsh-tu-more', onKeyDown: closeDetailsOnEscape },
        h('summary', { className: 'dsh-tu-refresh-more', title: t('rescan'), 'aria-label': t('rescan') }, '▾'),
        menu)
      return h('div', { className: 'dsh-tu-refresh' }, main, more)
    }

    function closeDetailsOnEscape(event) {
      if (event.key !== 'Escape') return
      const details = event.currentTarget
      if (details === null || details === undefined || details.open !== true) return
      details.open = false
      const summary = typeof details.querySelector === 'function' ? details.querySelector('summary') : null
      if (summary !== null && typeof summary.focus === 'function') summary.focus()
    }

    function FailureAlert({ count, failures, t }) {
      if (!count) return null
      const shown = Array.isArray(failures) ? failures : []
      const items = shown.map((failure) => h('li', { key: failure.id },
        h('code', null, failure.id), ' — ', String(failure.error || '')))
      const pop = h('div', { className: 'dsh-tu-alert-pop' },
        h('div', { className: 'dsh-tu-alert-title' }, t('statsFailures')),
        count > shown.length
          ? h('div', { className: 'dsh-tu-note' }, t('statsFailuresTruncated', { shown: shown.length, count }))
          : null,
        h('ul', { className: 'dsh-tu-failure-list' }, items))
      return h('details', { className: 'dsh-tu-alert', 'aria-live': 'polite', onKeyDown: closeDetailsOnEscape },
        h('summary', { className: 'dsh-tu-alert-chip' },
          h('span', { className: 'dsh-tu-alert-dot', 'aria-hidden': true }),
          t('statsFailedShort', { count }),
          h('span', { className: 'dsh-tu-alert-caret', 'aria-hidden': true }, '▾')),
        pop)
    }

    function ErrorAlert({ message, t }) {
      return h('details', { className: 'dsh-tu-alert is-error', 'aria-live': 'polite', onKeyDown: closeDetailsOnEscape },
        h('summary', { className: 'dsh-tu-alert-chip' },
          t('refreshFailed'),
          h('span', { className: 'dsh-tu-alert-caret', 'aria-hidden': true }, '▾')),
        h('div', { className: 'dsh-tu-alert-pop' }, String(message)),
      )
    }

    const useDeferredQuery = typeof React.useDeferredValue === 'function'
      ? React.useDeferredValue
      : (value) => value

    // The main slot unmounts when another sidebar page is selected. Keeping
    // the last payload and filter choices here lets a returning dashboard
    // render immediately while its background refresh catches up.
    function readStoredFilters() {
      try {
        const storage = globalThis.sessionStorage
        if (storage === null || storage === undefined) return null
        const parsed = JSON.parse(storage.getItem('dsh-token-usage:panel') || 'null')
        return parsed !== null && typeof parsed === 'object' ? parsed : null
      } catch {
        return null
      }
    }
    const storedFilters = readStoredFilters()
    const panelMemory = {
      data: null,
      view: storedFilters?.view === 'session' ? 'session' : 'workspace',
      range: ['today', '7d', '30d', 'all'].includes(storedFilters?.range) ? storedFilters.range : 'all',
      workspaceId: typeof storedFilters?.workspaceId === 'string' ? storedFilters.workspaceId : '',
      modelKey: typeof storedFilters?.modelKey === 'string' ? storedFilters.modelKey : '',
      query: typeof storedFilters?.query === 'string' ? storedFilters.query : '',
    }

    function TokenUsagePanel(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT
      const themeMode = typeof props.useThemeMode === 'function' ? props.useThemeMode() : 'light'
      const [data, setData] = React.useState(() => panelMemory.data)
      const [status, setStatus] = React.useState(() => (panelMemory.data === null ? 'loading' : 'ready'))
      const [error, setError] = React.useState(null)
      const [refreshing, setRefreshing] = React.useState(false)
      const [view, setViewState] = React.useState(() => panelMemory.view)
      const [range, setRangeState] = React.useState(() => panelMemory.range)
      const [workspaceId, setWorkspaceIdState] = React.useState(() => panelMemory.workspaceId)
      const [modelKey, setModelKeyState] = React.useState(() => panelMemory.modelKey)
      const [query, setQueryState] = React.useState(() => panelMemory.query)
      const [expanded, setExpanded] = React.useState(() => new Set())
      const requestSeq = React.useRef(0)
      const pendingFocus = React.useRef(null)

      const setView = (value) => { panelMemory.view = value; setViewState(value) }
      const setRange = (value) => { panelMemory.range = value; setRangeState(value) }
      const setWorkspaceId = (value) => { panelMemory.workspaceId = value; setWorkspaceIdState(value) }
      const setModelKey = (value) => { panelMemory.modelKey = value; setModelKeyState(value) }
      const setQuery = (value) => { panelMemory.query = value; setQueryState(value) }

      React.useEffect(() => {
        try {
          const storage = globalThis.sessionStorage
          if (storage === null || storage === undefined) return
          storage.setItem('dsh-token-usage:panel', JSON.stringify({
            view,
            range,
            workspaceId,
            modelKey,
            query,
          }))
        } catch {
          // Private-mode or unavailable storage only loses the remembered filters.
        }
      }, [view, range, workspaceId, modelKey, query])

      const runRefresh = React.useCallback((force) => {
        requestSeq.current += 1
        const seq = requestSeq.current
        setStatus((current) => (current === 'error' ? 'loading' : current))
        setRefreshing(true)
        setError(null)
        fetchStats(force)
          .then((payload) => {
            if (seq !== requestSeq.current) return
            panelMemory.data = payload
            setData(payload)
            setStatus('ready')
            setError(null)
          })
          .catch((failure) => {
            if (seq !== requestSeq.current) return
            setError(failure)
            setStatus((current) => (current === 'ready' ? 'ready' : 'error'))
          })
          .finally(() => {
            if (seq === requestSeq.current) setRefreshing(false)
          })
      }, [])

      React.useEffect(() => {
        runRefresh(false)
        return () => {
          // Ignore any late response after this panel leaves the tree.
          requestSeq.current += 1
        }
      }, [runRefresh])

      const modelOptions = React.useMemo(() => modelOptionsOf(data), [data])
      const modelLabelCounts = React.useMemo(() => {
        const counts = new Map()
        for (const entry of modelOptions) counts.set(entry.label, (counts.get(entry.label) || 0) + 1)
        return counts
      }, [modelOptions])
      const modelOptionLabel = (entry) => (
        (modelLabelCounts.get(entry.label) || 0) > 1 ? entry.label + ' · ' + entry.provider : entry.label
      )
      const workspaceOptions = React.useMemo(() => {
        if (data === null) return []
        const used = new Set((data.sessions || [])
          .filter((session) => session.isRoot === true)
          .map((session) => session.workspaceId))
        return (data.workspaces || [])
          .filter((workspace) => used.has(workspace.id))
          .sort((left, right) => String(left.title || '').localeCompare(String(right.title || '')))
      }, [data])
      const workspaceTitleCounts = React.useMemo(() => {
        const counts = new Map()
        for (const workspace of workspaceOptions) counts.set(workspace.title || '', (counts.get(workspace.title || '') || 0) + 1)
        return counts
      }, [workspaceOptions])
      const workspaceOptionLabel = (workspace) => {
        const title = workspace.title || workspace.path || workspace.id
        return (workspaceTitleCounts.get(workspace.title || '') || 0) > 1
          ? title + ' · ' + workspace.path
          : title
      }
      const workspaceIdAvailable = data === null
        || workspaceId === ''
        || workspaceOptions.some((workspace) => workspace.id === workspaceId)
      const modelKeyAvailable = data === null
        || modelKey === ''
        || modelOptions.some((entry) => entry.key === modelKey)
      const activeWorkspaceId = workspaceIdAvailable ? workspaceId : ''
      const activeModelKey = modelKeyAvailable ? modelKey : ''

      React.useEffect(() => {
        // A refresh can remove the last conversation of a selected workspace
        // or model. Drop the stale selection instead of showing an empty table
        // whose select visually falls back to "all".
        if (!workspaceIdAvailable) setWorkspaceId('')
        if (!modelKeyAvailable) setModelKey('')
      }, [workspaceIdAvailable, modelKeyAvailable])

      const deferredQuery = useDeferredQuery(query)
      const index = React.useMemo(() => (data === null ? null : buildIndex(data)), [data])
      const cutoff = React.useMemo(() => {
        if (data === null) return ''
        const todayKey = typeof data.hostToday === 'string' && data.hostToday !== ''
          ? data.hostToday
          : dayKeyOf(new Date())
        return rangeCutoff(range, todayKey)
      }, [data, range])
      const allGroups = React.useMemo(
        () => (index === null ? [] : collectGroups(index, range, cutoff, activeModelKey)),
        [index, range, cutoff, activeModelKey],
      )
      const dashboard = React.useMemo(
        () => (data === null ? null : computeDashboard(data, {
          range,
          workspaceId: activeWorkspaceId,
          modelKey: activeModelKey,
          query: deferredQuery,
        }, { index, cutoff, allGroups })),
        [data, range, activeWorkspaceId, activeModelKey, deferredQuery, index, cutoff, allGroups],
      )
      const selectedModel = modelOptions.find((entry) => entry.key === activeModelKey)
      const selectedModelLabel = selectedModel === undefined
        ? (activeModelKey.includes('|') ? activeModelKey.slice(activeModelKey.indexOf('|') + 1) : activeModelKey)
        : modelOptionLabel(selectedModel)

      const toggle = (id) => {
        setExpanded((previous) => {
          const next = new Set(previous)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }
      const resetFilters = () => {
        setRange('all')
        setWorkspaceId('')
        setModelKey('')
        setQuery('')
      }
      const openConversation = (id) => {
        setView('session')
        setExpanded((previous) => {
          const next = new Set(previous)
          next.add(id)
          return next
        })
        pendingFocus.current = id
      }

      React.useEffect(() => {
        if (view !== 'session' || pendingFocus.current === null || typeof document === 'undefined') return
        const row = document.getElementById(domToken('dsh-tu-row', pendingFocus.current))
        if (row === null) return
        pendingFocus.current = null
        const toggle = row.querySelector('.dsh-tu-name-toggle')
        if (toggle !== null && typeof toggle.focus === 'function') toggle.focus({ preventScroll: true })
        let reduced = false
        try {
          reduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        } catch {
          reduced = false
        }
        if (typeof row.scrollIntoView === 'function') {
          row.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
        }
      }, [view, expanded, data])

      const rangeChoices = [
        ['today', t('rangeToday')],
        ['7d', t('range7d')],
        ['30d', t('range30d')],
        ['all', t('rangeAll')],
      ]
      const rangeLabel = rangeLabelOf(range, t)
      const errorText = formatTransportError(error, t)
      const statusText = data === null
        ? null
        : t('statsShort', {
          time: fmtClock(data.generatedAt),
          sessions: data.stats?.sessions ?? 0,
          ms: data.stats?.readMs ?? 0,
        })
      const statusTitle = data === null
        ? undefined
        : t('statsTitle', {
          read: data.stats?.cacheMisses ?? 0,
          memory: data.stats?.memoryHits ?? Math.max(0, (data.stats?.cacheHits ?? 0) - (data.stats?.diskHits ?? 0)),
          disk: data.stats?.diskHits ?? 0,
          ms: data.stats?.readMs ?? 0,
        })
      const failureCount = data?.stats?.failed ?? 0
      const failures = Array.isArray(data?.stats?.failures) ? data.stats.failures : []

      const head = h('header', { className: 'dsh-tu-head' },
        h('div', { className: 'dsh-tu-head-main' },
          h('div', { className: 'dsh-tu-head-icon' }, h(IconUsage, { size: 18 })),
          h('div', { className: 'dsh-tu-head-copy' },
            h('h1', { className: 'dsh-tu-title' }, t('title')),
            h('p', { className: 'dsh-tu-sub' }, t('subtitle')))),
        h('div', { className: 'dsh-tu-head-actions' },
          h(FailureAlert, { count: failureCount, failures, t }),
          data !== null && errorText !== '' ? h(ErrorAlert, { message: errorText, t }) : null,
          h(RefreshControl, {
            busy: refreshing,
            onRefresh: () => runRefresh(false),
            onRescan: () => runRefresh(true),
            t,
          })),
        h('div', { className: 'dsh-tu-status', title: statusTitle, role: 'status', 'aria-live': 'polite' }, statusText),
      )

      const toolbar = h('div', { className: 'dsh-tu-toolbar' },
        h('div', { className: 'dsh-tu-field' },
          h('label', { htmlFor: 'dsh-tu-workspace' }, t('filterWorkspace')),
          h('select', {
            id: 'dsh-tu-workspace',
            className: 'dsh-tu-select',
            value: activeWorkspaceId,
            onChange: (event) => setWorkspaceId(event.target.value),
          },
            h('option', { value: '' }, t('filterAllWorkspaces')),
            workspaceOptions.map((workspace) => h('option', { key: workspace.id, value: workspace.id }, workspaceOptionLabel(workspace))))),
        h('div', { className: 'dsh-tu-field' },
          h('label', { htmlFor: 'dsh-tu-model' }, t('filterModel')),
          h('select', {
            id: 'dsh-tu-model',
            className: 'dsh-tu-select',
            value: activeModelKey,
            onChange: (event) => setModelKey(event.target.value),
          },
            h('option', { value: '' }, t('filterAllModels')),
            modelOptions.map((entry) => h('option', { key: entry.key, value: entry.key }, modelOptionLabel(entry))))),
        h('div', { className: 'dsh-tu-field' },
          h('span', { className: 'dsh-tu-field-label' }, t('filterRange')),
          h('div', { className: 'dsh-tu-seg', role: 'group', 'aria-label': t('filterRange') },
            rangeChoices.map(([value, label]) => h('button', {
              key: value,
              type: 'button',
              className: 'dsh-tu-seg-btn' + (range === value ? ' is-active' : ''),
              'aria-pressed': range === value,
              onClick: () => setRange(value),
            }, label)))),
        h('div', { className: 'dsh-tu-field dsh-tu-search' },
          h('label', { htmlFor: 'dsh-tu-search' }, t('filterSearch')),
          h('input', {
            id: 'dsh-tu-search',
            className: 'dsh-tu-input',
            type: 'search',
            value: query,
            placeholder: t('filterSearchPlaceholder'),
            onChange: (event) => setQuery(event.target.value),
          })),
      )

      const cacheStats = dashboard === null ? null : cacheHitStats(dashboard.totals)
      const cards = dashboard === null ? null : h('div', { className: 'dsh-tu-cards' },
        h(Card, {
          label: t('cardTotalRange', { range: rangeLabel }),
          value: fmtTokens(dashboard.totals.totalTokens),
          hint: t('cardCalls', { count: fmtFull(dashboard.totals.calls) }),
          children: h(UsageBreakdown, { usage: dashboard.totals, t }),
        }),
        h(Card, {
          label: t('cardModels'),
          hint: t('cardModelsHint', { models: dashboard.models.length }),
          children: h(ModelMix, { models: dashboard.models, total: dashboard.totals.totalTokens, t }),
        }),
        h(Card, {
          label: t('cardModelRanking'),
          hint: t('cardModelRankingHint'),
          children: h(ModelRanking, { models: dashboard.models, total: dashboard.totals.totalTokens, t }),
        }),
        h(Card, {
          label: t('cardCacheHit'),
          value: cacheStats.promptTokens > 0
            ? fmtPct(cacheStats.hitTokens, cacheStats.promptTokens)
            : '—',
          title: t('cardCacheHitTitle'),
          hint: t('cardCacheHitHint', {
            read: fmtTokens(cacheStats.hitTokens),
            prompt: fmtTokens(cacheStats.promptTokens),
          }),
          children: h('div', { className: 'dsh-tu-cache-body' },
            h(CacheHitBar, { usage: dashboard.totals, t }),
            h(CacheHitModels, { models: dashboard.models, t })),
        }),
      )

      const modelScoped = activeModelKey !== '' && dashboard !== null
        ? t('statsModelScoped', { model: selectedModelLabel })
        : null
      const hasActiveFilters = range !== 'all'
        || activeWorkspaceId !== ''
        || activeModelKey !== ''
        || deferredQuery.trim() !== ''
      const queryPending = query !== deferredQuery
      const switchTabByKey = (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight'
          && event.key !== 'Home' && event.key !== 'End') return
        event.preventDefault()
        const next = event.key === 'Home' ? 'workspace'
          : event.key === 'End' ? 'session'
            : view === 'workspace' ? 'session' : 'workspace'
        setView(next)
        if (typeof document !== 'undefined') {
          const tab = document.getElementById(next === 'workspace' ? 'dsh-tu-tab-workspace' : 'dsh-tu-tab-session')
          if (tab !== null && typeof tab.focus === 'function') tab.focus()
        }
      }
      const viewTabs = h('div', { className: 'dsh-tu-views' },
        h('div', {
          className: 'dsh-tu-tabs',
          role: 'tablist',
          'aria-label': t('viewsLabel'),
          onKeyDown: switchTabByKey,
        },
          h('button', {
            type: 'button',
            role: 'tab',
            id: 'dsh-tu-tab-workspace',
            'aria-controls': 'dsh-tu-view',
            'aria-selected': view === 'workspace',
            tabIndex: view === 'workspace' ? 0 : -1,
            className: 'dsh-tu-tab' + (view === 'workspace' ? ' is-active' : ''),
            onClick: () => setView('workspace'),
          }, t('viewWorkspace'), h('span', { className: 'dsh-tu-tab-count' }, String(dashboard?.workspaceCount ?? 0))),
          h('button', {
            type: 'button',
            role: 'tab',
            id: 'dsh-tu-tab-session',
            'aria-controls': 'dsh-tu-view',
            'aria-selected': view === 'session',
            tabIndex: view === 'session' ? 0 : -1,
            className: 'dsh-tu-tab' + (view === 'session' ? ' is-active' : ''),
            onClick: () => setView('session'),
          }, t('viewSession'), h('span', { className: 'dsh-tu-tab-count' }, String(dashboard?.groups.length ?? 0)))),
        modelScoped === null ? null : h('div', { className: 'dsh-tu-scope' }, modelScoped),
      )

      let body = null
      if (status === 'loading' && data === null) {
        body = h('div', { className: 'dsh-tu-loading', role: 'status', 'aria-live': 'polite' },
          h('span', { className: 'dsh-tu-spinner', 'aria-hidden': true }),
          h('div', null, t('loading')),
          h('div', { className: 'dsh-tu-note' }, t('loadingHint')))
      } else if (status === 'error' && data === null) {
        body = h('div', { className: 'dsh-tu-error', role: 'alert' },
          h('div', null, t('loadError')),
          h('div', { className: 'dsh-tu-note', style: { marginTop: '6px' } }, errorText),
          h('button', {
            type: 'button',
            className: 'dsh-tu-btn',
            style: { marginTop: '10px' },
            disabled: refreshing,
            onClick: () => runRefresh(false),
          }, t('retry')))
      } else if (dashboard === null || dashboard.groups.length === 0) {
        body = h('div', { className: 'dsh-tu-table-card' },
          h('div', { className: 'dsh-tu-empty' },
            h('div', null, hasActiveFilters ? t('empty') : t('emptyNoData')),
            h('div', { className: 'dsh-tu-note', style: { marginTop: '6px' } },
              hasActiveFilters ? t('emptyHint') : t('emptyNoDataHint')),
            hasActiveFilters
              ? h('button', {
                type: 'button',
                className: 'dsh-tu-btn',
                style: { marginTop: '12px' },
                onClick: resetFilters,
              }, t('filterReset'))
              : null))
      } else if (view === 'workspace') {
        body = h('div', { className: 'dsh-tu-table-card' },
          h('div', {
            className: 'dsh-tu-table-scroll',
            role: 'region',
            tabIndex: 0,
            'aria-label': t('viewWorkspace'),
          },
            h('table', { className: 'dsh-tu-table' },
              h('colgroup', null,
                h('col', { style: { width: '40%' } }),
                h('col', { style: { width: '10%' } }),
                h('col', { style: { width: '16%' } }),
                h('col', { style: { width: '34%' } })),
              h('thead', null, h('tr', null,
                h('th', { scope: 'col' }, t('tableWorkspace')),
                h('th', { scope: 'col', className: 'dsh-tu-right' }, t('tableConversations')),
                h('th', { scope: 'col', className: 'dsh-tu-right' }, t('tableTokens')),
                h('th', { scope: 'col' }, t('tableModels')))),
              h('tbody', null, dashboard.workspaces.map((workspace) => {
                const isOpen = expanded.has('ws:' + workspace.id)
                const expandId = domToken('dsh-tu-expand-ws', workspace.id)
                return h(React.Fragment, { key: workspace.id },
                  h('tr', {
                    className: 'dsh-tu-row' + (isOpen ? ' is-open' : ''),
                    onClick: () => toggle('ws:' + workspace.id),
                  },
                    h('td', null,
                      h('div', { className: 'dsh-tu-name' },
                        h('div', { className: 'dsh-tu-name-title' },
                          h(NameToggle, {
                            open: isOpen,
                            label: workspace.info.title || workspace.info.path || t('unknownWorkspace'),
                            onToggle: () => toggle('ws:' + workspace.id),
                            controls: expandId,
                          })),
                        workspace.info.path
                          ? h('div', { className: 'dsh-tu-name-path', title: workspace.info.path }, workspace.info.path)
                          : null)),
                    h('td', { className: 'dsh-tu-right' }, fmtFull(workspace.groups.length)),
                    h('td', { className: 'dsh-tu-right dsh-tu-strong', title: fmtFull(workspace.usage.totalTokens) }, fmtTokens(workspace.usage.totalTokens)),
                    h('td', null, h(ModelChips, { models: workspace.models, t, limit: 3 }))),
                  h('tr', { className: 'dsh-tu-expand-row' },
                    h('td', { colSpan: 4 },
                      h(AnimatedExpand, {
                        open: isOpen,
                        id: expandId,
                      }, () => h('div', { className: 'dsh-tu-ws-list' }, workspace.groups.map((group) => h(WorkspaceConversation, {
                        key: group.root.id,
                        group,
                        t,
                        onOpen: openConversation,
                      })))))),
                )
              })))))
      } else {
        body = h('div', { className: 'dsh-tu-table-card' },
          h('div', {
            className: 'dsh-tu-table-scroll',
            role: 'region',
            tabIndex: 0,
            'aria-label': t('viewSession'),
          },
            h('table', { className: 'dsh-tu-table' },
              h('colgroup', null,
                h('col', { style: { width: '34%' } }),
                h('col', { style: { width: '13%' } }),
                h('col', { style: { width: '25%' } }),
                h('col', { style: { width: '9%' } }),
                h('col', { style: { width: '9%' } }),
                h('col', { style: { width: '10%' } })),
              h('thead', null, h('tr', null,
                h('th', { scope: 'col' }, t('tableConversation')),
                h('th', { scope: 'col' }, t('tableLastActive')),
                h('th', { scope: 'col' }, t('tableModels')),
                h('th', { scope: 'col', className: 'dsh-tu-right' }, t('tableOwn')),
                h('th', { scope: 'col', className: 'dsh-tu-right' }, t('tableSubagents')),
                h('th', { scope: 'col', className: 'dsh-tu-right' }, t('tableCombined')))),
              h('tbody', null, dashboard.groups.map((group) => {
                const isOpen = expanded.has(group.root.id)
                const rowId = domToken('dsh-tu-row', group.root.id)
                const expandId = domToken('dsh-tu-expand', group.root.id)
                const workspace = dashboard.index.workspaceById.get(group.root.workspaceId)
                const path = workspace ? workspace.path : ''
                const workspaceName = workspace
                  ? (workspace.title || path.split(/[\\/]/).filter(Boolean).pop() || path)
                  : t('unknownWorkspace')
                return h(React.Fragment, { key: group.root.id },
                  h('tr', {
                    id: rowId,
                    className: 'dsh-tu-row' + (isOpen ? ' is-open' : ''),
                    onClick: () => toggle(group.root.id),
                  },
                    h('td', null,
                      h('div', { className: 'dsh-tu-name' },
                        h('div', { className: 'dsh-tu-name-title' },
                          h(NameToggle, {
                            open: isOpen,
                            label: group.root.title || t('rowNoTitle'),
                            onToggle: () => toggle(group.root.id),
                            controls: expandId,
                          }),
                          group.root.status === 'error'
                            ? h('span', { className: 'dsh-tu-chip dsh-tu-chip-error' }, t('rowReadFailed'))
                            : null,
                          isSubagentSession(group.root) && group.root.isRoot === true
                            ? h('span', { className: 'dsh-tu-chip' }, t('rowOrphan'))
                            : null,
                          h(CompactionBadge, { compaction: group.root.compaction, t })),
                        h('div', { className: 'dsh-tu-name-path', title: path || workspaceName }, workspaceName))),
                    h('td', { className: 'dsh-tu-nowrap', title: fmtDateTime(group.lastActiveAt) }, fmtShortDateTime(group.lastActiveAt)),
                    h('td', null, h(ModelChips, { models: group.models, t, limit: 3 })),
                    h('td', { className: 'dsh-tu-right' }, h(NumCell, { usage: group.own, t })),
                    h('td', { className: 'dsh-tu-right' }, h(NumCell, { usage: group.subTotal, t })),
                    h('td', { className: 'dsh-tu-right' }, h(NumCell, { usage: group.total, t, strong: true }))),
                  h('tr', { className: 'dsh-tu-expand-row' },
                    h('td', { colSpan: 6 },
                      h(AnimatedExpand, {
                        open: isOpen,
                        id: expandId,
                      }, () => h(ConversationExpansion, {
                        group,
                        modelKey: activeModelKey,
                        t,
                      })))),
                )
              })))))
      }

      return h('div', {
        className: 'dsh-tu-root',
        'data-tu-theme': themeMode,
        'aria-busy': refreshing || queryPending ? 'true' : undefined,
      },
        h('style', { key: 'dsh-tu-style' }, CSS),
        h('div', { className: 'dsh-tu-scroll' },
          h('div', { className: 'dsh-tu-content' },
            head,
            data === null ? null : toolbar,
            cards,
            data === null ? null : viewTabs,
            h('div', {
              id: 'dsh-tu-view',
              role: data === null ? undefined : 'tabpanel',
              'aria-labelledby': data === null
                ? undefined
                : (view === 'workspace' ? 'dsh-tu-tab-workspace' : 'dsh-tu-tab-session'),
            }, body)),
        ),
      )
    }

    const CSS = `.dsh-tu-root {
  --tu-page: var(--dsw-alias-bg-base);
  --tu-surface: var(--dsw-alias-bg-layer-1);
  --tu-surface-2: var(--dsw-alias-bg-layer-2);
  --tu-border: var(--dsw-alias-border-l1);
  --tu-border-strong: var(--dsw-alias-border-l2);
  --tu-text: var(--dsw-alias-label-primary);
  --tu-muted: var(--dsw-alias-label-secondary);
  --tu-hover: var(--dsw-alias-bg-layer-2);
  --tu-accent: var(--dsw-alias-brand-primary);
  --tu-accent-solid: #2563eb;
  --tu-accent-solid-hover: #1d4ed8;
  --tu-on-accent: #ffffff;
  --tu-danger: var(--dsw-alias-state-error-primary);
  --tu-danger-text: var(--dsw-alias-state-error-primary);
  --tu-warn: var(--dsw-alias-state-warn-primary);
  --tu-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  color: var(--tu-text);
  background: var(--tu-page);
  font-size: 13px;
  line-height: 1.55;
  font-variant-numeric: tabular-nums;
}
.dsh-tu-root[data-tu-theme='light'] {
  color-scheme: light;
  --tu-page: #f4f6fa;
  --tu-surface: #ffffff;
  --tu-surface-2: #f7f9fc;
  --tu-border: #e4e9f1;
  --tu-border-strong: #d3dbe7;
  --tu-text: #101828;
  --tu-muted: #667085;
  --tu-hover: #f5f8fc;
  --tu-accent: #1d4ed8;
  --tu-danger-text: #b91c1c;
  --tu-shadow: 0 1px 2px rgba(16, 24, 40, 0.04), 0 10px 28px rgba(16, 24, 40, 0.05);
}
.dsh-tu-root[data-tu-theme='dark'] {
  color-scheme: dark;
  --tu-page: #0d131b;
  --tu-surface: #151d27;
  --tu-surface-2: #1b2532;
  --tu-border: #263243;
  --tu-border-strong: #34445a;
  --tu-text: #e8eef8;
  --tu-muted: #93a3b8;
  --tu-hover: #1a2432;
  --tu-accent: #7aa2ff;
  --tu-danger-text: #fca5a5;
  --tu-shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 12px 30px rgba(0, 0, 0, 0.25);
}
.dsh-tu-scroll { flex: 1; min-height: 0; overflow: auto; }
.dsh-tu-content {
  box-sizing: border-box;
  max-width: 1180px;
  margin: 0 auto;
  padding: calc(26px + var(--dsh-frame-top-clearance, 0px)) clamp(24px, 4vw, 48px) 56px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.dsh-tu-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 10px 16px;
}
.dsh-tu-head-main { display: flex; align-items: center; gap: 12px; min-width: 0; }
.dsh-tu-head-copy { min-width: 0; }
.dsh-tu-head-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 11px;
  color: #ffffff;
  background: linear-gradient(135deg, #3b82f6, #14b8a6);
  box-shadow: 0 7px 18px rgba(37, 99, 235, 0.24);
}
.dsh-tu-title { margin: 0; font-size: 19px; line-height: 25px; font-weight: 650; letter-spacing: -0.01em; }
.dsh-tu-sub { margin: 3px 0 0; color: var(--tu-muted); font-size: 11.5px; max-width: 720px; }
.dsh-tu-head-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; flex: none; }
.dsh-tu-status {
  grid-column: 1 / -1;
  text-align: right;
  color: var(--tu-muted);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 760px) {
  .dsh-tu-head { grid-template-columns: minmax(0, 1fr); }
  .dsh-tu-head-actions { justify-content: flex-end; }
  .dsh-tu-status { text-align: left; }
}
.dsh-tu-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--tu-border);
  border-radius: 13px;
  background: var(--tu-surface);
  box-shadow: var(--tu-shadow);
}
.dsh-tu-field { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dsh-tu-field > label, .dsh-tu-field-label { font-size: 11px; color: var(--tu-muted); white-space: nowrap; }
.dsh-tu-select, .dsh-tu-input {
  box-sizing: border-box;
  height: 30px;
  font: inherit;
  font-size: 12px;
  color: var(--tu-text);
  background: var(--tu-surface-2);
  border: 1px solid var(--tu-border);
  border-radius: 8px;
  padding: 0 8px;
  min-width: 0;
}
.dsh-tu-select { max-width: 210px; }
.dsh-tu-select:focus-visible, .dsh-tu-input:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.dsh-tu-search { flex: 1 1 200px; min-width: 160px; }
.dsh-tu-search .dsh-tu-input { flex: 1; width: auto; min-width: 0; }
.dsh-tu-seg {
  display: inline-flex;
  box-sizing: border-box;
  height: 30px;
  border: 1px solid var(--tu-border);
  border-radius: 8px;
  overflow: hidden;
  background: var(--tu-surface-2);
}
.dsh-tu-seg-btn {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--tu-muted);
  font: inherit;
  font-size: 11.5px;
  padding: 0 9px;
  cursor: pointer;
  white-space: nowrap;
}
.dsh-tu-seg-btn.is-active {
  background: color-mix(in srgb, var(--tu-accent) 10%, var(--tu-surface));
  color: var(--tu-text);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.08);
}
.dsh-tu-seg-btn:focus-visible { outline-offset: -2px; }
.dsh-tu-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 1120px) { .dsh-tu-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 680px) { .dsh-tu-cards { grid-template-columns: minmax(0, 1fr); } }
.dsh-tu-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--tu-border);
  border-radius: 14px;
  background: var(--tu-surface);
  box-shadow: var(--tu-shadow);
}
.dsh-tu-card-label { font-size: 11px; color: var(--tu-muted); letter-spacing: 0.01em; }
.dsh-tu-card-value {
  font-size: 25px;
  line-height: 30px;
  font-weight: 650;
  letter-spacing: -0.02em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-tu-usage-bars { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.dsh-tu-usage-row { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.dsh-tu-usage-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  color: var(--tu-muted);
  font-size: 11px;
}
.dsh-tu-usage-name { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.dsh-tu-usage-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; }
.dsh-tu-usage-value { flex: none; color: var(--tu-text); font-variant-numeric: tabular-nums; }
.dsh-tu-usage-bar { height: 3px; border-radius: 999px; overflow: hidden; background: var(--tu-surface-2); }
.dsh-tu-usage-fill { display: block; height: 100%; border-radius: inherit; }
.dsh-tu-hint { margin-top: auto; font-size: 11px; color: var(--tu-muted); }
.dsh-tu-mix { display: flex; flex-direction: column; gap: 10px; margin-top: 2px; }
.dsh-tu-mix-bar {
  display: flex;
  height: 8px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--tu-surface-2);
}
.dsh-tu-mix-seg { height: 100%; min-width: 2px; }
.dsh-tu-legend { display: flex; flex-direction: column; gap: 4px; }
.dsh-tu-legend-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 8px; font-size: 11px; }
.dsh-tu-legend-name { display: flex; align-items: flex-start; gap: 6px; min-width: 0; color: var(--tu-text); }
.dsh-tu-legend-name .dsh-tu-chip-dot { margin-top: 5px; }
.dsh-tu-legend-text { white-space: normal; overflow-wrap: anywhere; line-height: 1.35; }
.dsh-tu-legend-pct { color: var(--tu-muted); font-variant-numeric: tabular-nums; line-height: 1.35; }
.dsh-tu-hitbar { display: flex; height: 8px; border-radius: 999px; overflow: hidden; background: var(--tu-surface-2); }
.dsh-tu-hitbar-hit { height: 100%; background: var(--tu-accent); }
.dsh-tu-hitbar-miss { height: 100%; background: color-mix(in srgb, var(--tu-text) 12%, var(--tu-surface-2)); }
.dsh-tu-cache-body { display: flex; flex-direction: column; gap: 10px; margin-top: 2px; min-width: 0; }
.dsh-tu-hit-models { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.dsh-tu-hit-model-row { display: grid; grid-template-columns: 7px minmax(0, 1fr) auto; align-items: center; gap: 6px; min-width: 0; font-size: 11px; }
.dsh-tu-hit-model-dot { width: 7px; height: 7px; border-radius: 50%; }
.dsh-tu-hit-model-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--tu-text); }
.dsh-tu-hit-model-pct { color: var(--tu-muted); font-variant-numeric: tabular-nums; }
.dsh-tu-rank-wrap { display: flex; flex-direction: column; gap: 8px; }
.dsh-tu-rank { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.dsh-tu-rank-row { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.dsh-tu-rank-head {
  display: grid;
  grid-template-columns: 14px 7px minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 11px;
}
.dsh-tu-rank-index { color: var(--tu-muted); font-size: 10px; font-variant-numeric: tabular-nums; }
.dsh-tu-rank-dot { width: 7px; height: 7px; border-radius: 50%; }
.dsh-tu-rank-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--tu-text); }
.dsh-tu-rank-tokens { color: var(--tu-muted); font-variant-numeric: tabular-nums; }
.dsh-tu-rank-bar { height: 3px; border-radius: 999px; overflow: hidden; background: var(--tu-surface-2); }
.dsh-tu-rank-fill { display: block; height: 100%; border-radius: inherit; }
.dsh-tu-views { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.dsh-tu-tabs {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--tu-border);
  border-radius: 10px;
  background: var(--tu-surface);
  box-shadow: var(--tu-shadow);
}
.dsh-tu-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--tu-muted);
  font: inherit;
  font-size: 12px;
  padding: 5px 10px;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
}
.dsh-tu-tab.is-active { background: color-mix(in srgb, var(--tu-accent) 10%, var(--tu-surface)); color: var(--tu-text); font-weight: 600; }
.dsh-tu-root[data-tu-theme='dark'] .dsh-tu-tab.is-active,
.dsh-tu-root[data-tu-theme='dark'] .dsh-tu-seg-btn.is-active {
  background: color-mix(in srgb, var(--tu-accent) 18%, var(--tu-surface));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tu-accent) 26%, transparent);
}
.dsh-tu-tab-count {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--tu-text) 7%, transparent);
  color: var(--tu-muted);
  font-size: 10.5px;
  font-weight: 500;
}
.dsh-tu-tab.is-active .dsh-tu-tab-count { background: color-mix(in srgb, var(--tu-accent) 13%, transparent); color: var(--tu-text); }
.dsh-tu-scope { color: var(--tu-muted); font-size: 11px; text-align: right; }
.dsh-tu-table-card {
  border: 1px solid var(--tu-border);
  border-radius: 14px;
  background: var(--tu-surface);
  box-shadow: var(--tu-shadow);
  overflow: hidden;
}
.dsh-tu-table-scroll { overflow-x: auto; }
.dsh-tu-table-scroll:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.dsh-tu-table { width: 100%; min-width: 820px; border-collapse: collapse; table-layout: fixed; }
.dsh-tu-table th {
  text-align: left;
  padding: 10px 14px;
  border-bottom: 1px solid var(--tu-border);
  background: var(--tu-surface);
  color: var(--tu-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.dsh-tu-table td { padding: 11px 14px; border-bottom: 1px solid var(--tu-border); vertical-align: middle; font-size: 12.5px; }
.dsh-tu-table tbody tr.dsh-tu-row { cursor: pointer; transition: background 0.15s ease; }
.dsh-tu-table tbody tr.dsh-tu-row:hover > td { background: var(--tu-hover); }
.dsh-tu-table tbody tr.dsh-tu-row.is-open > td { background: color-mix(in srgb, var(--tu-accent) 4%, var(--tu-surface)); }
.dsh-tu-table tbody tr.dsh-tu-row.is-open:hover > td { background: color-mix(in srgb, var(--tu-accent) 7%, var(--tu-surface)); }
.dsh-tu-table tbody tr:last-child > td { border-bottom: 0; }
.dsh-tu-expand-row > td { padding: 0 !important; border-bottom: 0 !important; background: var(--tu-surface) !important; }
.dsh-tu-expand-inner {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  visibility: hidden;
  transition: grid-template-rows 0.32s cubic-bezier(0.2, 0.7, 0.3, 1), opacity 0.22s ease, visibility 0s linear 0.32s;
}
.dsh-tu-expand-inner.is-open {
  grid-template-rows: 1fr;
  opacity: 1;
  visibility: visible;
  transition: grid-template-rows 0.32s cubic-bezier(0.2, 0.7, 0.3, 1), opacity 0.22s ease, visibility 0s linear 0s;
}
.dsh-tu-expand-clip { min-height: 0; overflow: hidden; }
.dsh-tu-expand-body { padding: 6px 16px 18px 30px; }
.dsh-tu-expand-inner.is-open .dsh-tu-expand-body { border-bottom: 1px solid var(--tu-border); }
.dsh-tu-name { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dsh-tu-name-title { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; row-gap: 4px; min-width: 0; }
.dsh-tu-name-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--tu-text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
}
.dsh-tu-name-toggle:hover .dsh-tu-name-text { color: var(--tu-accent); }
.dsh-tu-name-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-tu-caret {
  display: inline-block;
  width: 11px;
  flex: none;
  color: var(--tu-muted);
  font-size: 10px;
  transition: transform 0.22s ease;
  transform-origin: 50% 50%;
}
.dsh-tu-row.is-open .dsh-tu-caret { transform: rotate(90deg); }
.dsh-tu-name-path {
  padding-left: 17px;
  color: var(--tu-muted);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-tu-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.dsh-tu-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 1px 7px;
  border: 1px solid var(--tu-border);
  border-radius: 999px;
  background: var(--tu-surface-2);
  color: var(--tu-text);
  font-size: 11px;
  line-height: 18px;
}
.dsh-tu-chip-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; }
.dsh-tu-chip-name { max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-tu-chip-tokens { color: var(--tu-muted); font-variant-numeric: tabular-nums; }
.dsh-tu-chip-more { color: var(--tu-muted); background: transparent; }
.dsh-tu-chip-error { border-color: color-mix(in srgb, var(--tu-danger) 46%, var(--tu-border)); color: var(--tu-danger-text); font-size: 11px; background: color-mix(in srgb, var(--tu-danger) 8%, var(--tu-surface)); }
.dsh-tu-chip-compaction { border-color: color-mix(in srgb, var(--tu-accent) 32%, var(--tu-border)); background: color-mix(in srgb, var(--tu-accent) 7%, var(--tu-surface-2)); color: var(--tu-text); }
.dsh-tu-num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; font-size: 12.5px; }
.dsh-tu-num.is-strong { font-weight: 650; }
.dsh-tu-right { text-align: right; }
.dsh-tu-strong { font-weight: 650; }
.dsh-tu-nowrap { white-space: nowrap; }
.dsh-tu-muted { color: var(--tu-muted); }
.dsh-tu-note { color: var(--tu-muted); font-size: 11px; line-height: 1.55; }
.dsh-tu-tree { display: flex; flex-direction: column; gap: 10px; }
.dsh-tu-tree-root {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 12px;
  border: 1px solid var(--tu-border);
  border-radius: 10px;
  background: var(--tu-surface-2);
}
.dsh-tu-tree-section-title {
  margin-top: 2px;
  color: var(--tu-muted);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.dsh-tu-tree-item { position: relative; margin-left: 14px; padding-left: 14px; border-left: 1px solid var(--tu-border); }
.dsh-tu-tree-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 18px;
  width: 10px;
  border-top: 1px solid var(--tu-border);
}
.dsh-tu-tree-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 11px;
  border: 1px solid var(--tu-border);
  border-radius: 10px;
  background: var(--tu-surface);
}
.dsh-tu-tree-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dsh-tu-tree-title { display: flex; flex-direction: column; min-width: 0; gap: 1px; }
.dsh-tu-tree-title strong { font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-tu-tree-title small { color: var(--tu-muted); font-size: 10.5px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; }
.dsh-tu-tree-metrics { display: flex; flex-direction: column; align-items: flex-end; gap: 1px; flex: none; }
.dsh-tu-tree-total { font-size: 13px; font-weight: 650; font-variant-numeric: tabular-nums; }
.dsh-tu-tree-calls { color: var(--tu-muted); font-size: 10.5px; font-variant-numeric: tabular-nums; }
.dsh-tu-tree-assigned { display: flex; align-items: baseline; gap: 6px; font-size: 11px; min-width: 0; }
.dsh-tu-tree-assigned > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-tu-tree-io { display: flex; flex-wrap: wrap; gap: 4px 12px; color: var(--tu-muted); font-size: 10.5px; font-variant-numeric: tabular-nums; }
.dsh-tu-ws-list { display: flex; flex-direction: column; gap: 6px; padding: 4px 14px 16px 30px; border-bottom: 1px solid var(--tu-border); }
.dsh-tu-ws-conv {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--tu-border);
  border-radius: 10px;
  background: var(--tu-surface-2);
  color: var(--tu-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsh-tu-ws-conv:hover { border-color: var(--tu-border-strong); background: var(--tu-hover); }
.dsh-tu-ws-conv:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 1px; }
.dsh-tu-ws-conv-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.dsh-tu-ws-conv-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dsh-tu-ws-conv-title { flex: 1 1 auto; min-width: 0; font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-tu-ws-conv-time { color: var(--tu-muted); font-size: 10.5px; white-space: nowrap; }
.dsh-tu-ws-conv-tokens { color: var(--tu-text); font-size: 12px; font-weight: 650; font-variant-numeric: tabular-nums; flex: none; }
.dsh-tu-refresh { display: inline-flex; align-items: center; position: relative; }
.dsh-tu-refresh-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--tu-accent-solid);
  border-radius: 9px 0 0 9px;
  background: var(--tu-accent-solid);
  color: var(--tu-on-accent);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.dsh-tu-refresh-main:hover { background: var(--tu-accent-solid-hover); border-color: var(--tu-accent-solid-hover); }
.dsh-tu-refresh-main:disabled { opacity: 0.75; cursor: default; }
.dsh-tu-refresh-label { white-space: nowrap; }
@media (max-width: 720px) {
  .dsh-tu-refresh-label { display: none; }
  .dsh-tu-refresh-main { padding: 0 9px; }
}
.dsh-tu-refresh-icon.is-spinning { animation: dsh-tu-spin 0.9s linear infinite; }
.dsh-tu-more { position: relative; }
.dsh-tu-more > summary { list-style: none; }
.dsh-tu-more > summary::-webkit-details-marker { display: none; }
.dsh-tu-refresh-more {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 30px;
  border: 1px solid var(--tu-accent-solid);
  border-left: 1px solid color-mix(in srgb, var(--tu-on-accent) 28%, transparent);
  border-radius: 0 9px 9px 0;
  background: var(--tu-accent-solid);
  color: var(--tu-on-accent);
  font-size: 11px;
  cursor: pointer;
}
.dsh-tu-refresh-more:hover { background: var(--tu-accent-solid-hover); }
.dsh-tu-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  z-index: 20;
  width: 248px;
  padding: 4px;
  border: 1px solid var(--tu-border);
  border-radius: 10px;
  background: var(--tu-surface);
  box-shadow: var(--tu-shadow);
}
.dsh-tu-menu-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--tu-text);
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dsh-tu-menu-item:hover { background: var(--tu-hover); }
.dsh-tu-menu-item:disabled { opacity: 0.5; cursor: default; }
.dsh-tu-menu-item small { color: var(--tu-muted); font-size: 11px; line-height: 1.4; }
.dsh-tu-alert { position: relative; }
.dsh-tu-alert > summary { list-style: none; }
.dsh-tu-alert > summary::-webkit-details-marker { display: none; }
.dsh-tu-alert-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid color-mix(in srgb, var(--tu-warn) 38%, var(--tu-border));
  border-radius: 999px;
  background: color-mix(in srgb, var(--tu-warn) 8%, var(--tu-surface));
  color: var(--tu-text);
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
}
.dsh-tu-alert-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--tu-warn); flex: none; }
.dsh-tu-alert-caret { color: var(--tu-muted); font-size: 9px; line-height: 1; }
.dsh-tu-alert.is-error .dsh-tu-alert-chip { border-color: color-mix(in srgb, var(--tu-danger) 38%, var(--tu-border)); background: color-mix(in srgb, var(--tu-danger) 8%, var(--tu-surface)); }
.dsh-tu-alert-pop {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  z-index: 20;
  width: min(360px, 82vw);
  max-height: 240px;
  overflow: auto;
  padding: 9px 11px;
  border: 1px solid var(--tu-border);
  border-radius: 10px;
  background: var(--tu-surface);
  box-shadow: var(--tu-shadow);
  font-size: 11px;
}
.dsh-tu-alert-title { margin-bottom: 5px; font-weight: 600; }
.dsh-tu-failure-list { margin: 0; padding-left: 16px; color: var(--tu-muted); }
.dsh-tu-failure-list code { font-size: 10.5px; }
.dsh-tu-loading { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 72px 20px; color: var(--tu-muted); font-size: 12px; }
.dsh-tu-spinner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid var(--tu-border);
  border-top-color: var(--tu-accent);
  animation: dsh-tu-spin 0.8s linear infinite;
  display: inline-block;
}
@keyframes dsh-tu-spin { to { transform: rotate(360deg); } }
.dsh-tu-error {
  padding: 14px 16px;
  border: 1px solid color-mix(in srgb, var(--tu-danger) 42%, var(--tu-border));
  border-radius: 10px;
  background: color-mix(in srgb, var(--tu-danger) 6%, var(--tu-surface));
  color: var(--tu-text);
  font-size: 12px;
}
.dsh-tu-empty { padding: 48px 20px; text-align: center; color: var(--tu-muted); font-size: 12.5px; }
.dsh-tu-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--tu-border-strong);
  border-radius: 8px;
  background: var(--tu-surface);
  color: var(--tu-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.dsh-tu-btn:hover { background: var(--tu-hover); }
.dsh-tu-root button:focus-visible, .dsh-tu-root summary:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsh-tu-card, .dsh-tu-toolbar, .dsh-tu-table-card, .dsh-tu-tabs {
  transition: background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
@media (prefers-reduced-motion: reduce) {
  .dsh-tu-expand-inner, .dsh-tu-expand-inner.is-open, .dsh-tu-caret, .dsh-tu-card, .dsh-tu-toolbar, .dsh-tu-table-card, .dsh-tu-tabs {
    transition: none;
  }
  .dsh-tu-spinner, .dsh-tu-refresh-icon.is-spinning {
    animation: none;
  }
}
`

    return {
      inject: ['slots', 'locale', 'theme'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'token-usage: dictionaries')
        const t = ctx.locale.bind(NS)
        const themeService = ctx.get('theme')
        const readThemeMode = () => {
          try {
            const snapshot = themeService?.getTheme()
            if (snapshot?.active?.colorScheme === 'dark') return 'dark'
            if (snapshot?.active?.colorScheme === 'light') return 'light'
          } catch {
            // Fall through to the browser preference below.
          }
          if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
          }
          return 'light'
        }
        const useThemeMode = () => {
          const [mode, setMode] = React.useState(readThemeMode)
          React.useEffect(() => {
            if (themeService !== undefined) {
              const update = () => setMode(readThemeMode())
              const off = ctx.on('theme/change', update)
              update()
              return () => {
                if (typeof off === 'function') off()
              }
            }
            if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
            const query = window.matchMedia('(prefers-color-scheme: dark)')
            const listener = () => setMode(query.matches ? 'dark' : 'light')
            if (typeof query.addEventListener === 'function') query.addEventListener('change', listener)
            return () => {
              if (typeof query.removeEventListener === 'function') query.removeEventListener('change', listener)
            }
          }, [])
          return mode
        }
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ useThemeMode }),
        }, TokenUsagePanel)), 'token-usage: main panel')
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          locale: NS,
          label: () => t('nav'),
        }, IconUsage)), 'token-usage: sidebar entry')
        ctx.effect(() => ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: COMPACTION_DOCK_ID,
          order: 2,
          locale: NS,
        }, CompactionDockPill)), 'token-usage: composer compaction pill')
      },
    }
  },
})
