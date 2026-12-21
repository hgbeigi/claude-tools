// Tab Check: what a conversation did with browser tabs, read from its tool calls.
// Kept apart from the hooks so the tests can run it over fake transcripts.
//
// Two browsers are watched. The built-in browser pane (tools named
// mcp__Claude_Browser__*) and Claude in Chrome (mcp__claude-in-chrome__*).
// Each call's result text carries a "Tab Context" block that lists the tabs
// the tool can see, which is the truth at that moment:
// - in Chrome the list is this session's own tab group, so it replaces what
//   is known; a group that "no longer exists" or is "now empty" means none
// - in the pane the list may hold tabs the person opened, so only tabs this
//   session opened itself are counted, and a listing can only remove them
// When unsure, the count stays low: an error result never adds a tab, and an
// unparsed close clears nothing but costs no warning either.

export type Call = {
  // The tool's full name, as the model called it
  tool: string
  input: Record<string, unknown>
  // The result as the model read it, '' while unknown
  text: string
  isError: boolean
  // On an Agent call, the subagent it started, whose own calls count too
  agentId?: string
}

export type Tally = {
  // Open events and close events, for the log
  opens: number
  closes: number
  // Tabs opened by this session and not seen closed, by browser
  pane: string[]
  chrome: string[]
}

export const openCount = (t: Tally) => t.pane.length + t.chrome.length

const PANE = /^mcp__(remote-devices__)?Claude_Browser__(.+)$/
const CHROME = /^mcp__claude-in-chrome__(.+)$/

// The ids a Tab Context block lists under "Available tabs:", or null when the
// text has no such block. An empty list is a block with no tabs.
export function listedTabs(text: string): string[] | null {
  const at = text.indexOf('Available tabs:')
  if (at < 0) return null
  const after = text.slice(at + 'Available tabs:'.length)
  const end = after.search(/\n\s*\n|<system-reminder>|\n- [A-Z]/)
  const block = end >= 0 ? after.slice(0, end) : after
  return [...block.matchAll(/tabId ([^\s:]+):/g)].map(m => m[1])
}

// The ids a JSON result names: "tabId": "seed" or "tabId":123
const jsonIds = (text: string) => [...text.matchAll(/"tabId":\s*"?([A-Za-z0-9_-]+)"?/g)].map(m => m[1])

const executedOn = (text: string) => [...text.matchAll(/Executed on tabId: ([^\s]+)/g)].map(m => m[1])

const asId = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : null)

// Whether a browser_batch asked for something that opens a tab
function batchOpens(input: Record<string, unknown>) {
  const actions = Array.isArray(input.actions) ? input.actions : []
  return actions.some(a => {
    if (!a || typeof a !== 'object') return false
    const one = a as { name?: unknown; input?: Record<string, unknown> }
    if (one.name === 'tabs_create' || one.name === 'tabs_create_mcp' || one.name === 'preview_start') return true
    return one.name === 'navigate' && !one.input?.tabId
  })
}

function paneCall(short: string, call: Call, open: Set<string>, t: Tally) {
  const { input, text } = call
  if (call.isError) {
    if (/No preview is open|pane is not open/i.test(text)) open.clear()
    return
  }
  const opens =
    short === 'tabs_create' ||
    short === 'preview_start' ||
    (short === 'navigate' && !input.tabId) ||
    (short === 'browser_batch' && batchOpens(input))
  if (opens) {
    t.opens += 1
    const ids = [...jsonIds(text), ...executedOn(text)]
    if (ids.length === 0) ids.push('pane')
    for (const id of ids) open.add(id)
  }
  if (short === 'tabs_close') {
    t.closes += 1
    const id = asId(input.tabId)
    if (id) open.delete(id)
    for (const m of text.matchAll(/Closed tab ([^\s.]+)\.?/g)) open.delete(m[1])
  }
  if (/pane is now closed|"browserOpen":\s*false|pane is not open/i.test(text)) {
    open.clear()
    return
  }
  // A listing can only take away: the pane may show tabs the person opened
  const listed = listedTabs(text) ?? (/"browserOpen":\s*true/.test(text) ? jsonIds(text) : null)
  if (listed !== null) {
    for (const id of [...open]) if (!listed.includes(id) && id !== 'pane') open.delete(id)
    if (listed.length === 0) open.clear()
  }
}

function chromeCall(short: string, call: Call, open: Set<string>, t: Tally) {
  const { input, text } = call
  if (call.isError) return
  if (short === 'tabs_create_mcp') {
    t.opens += 1
    for (const m of text.matchAll(/Tab ID: (\d+)|"tabId":\s*(\d+)|tabId (\d+)/g)) open.add(m[1] ?? m[2] ?? m[3])
  } else if (short === 'navigate' && !input.tabId) {
    t.opens += 1
    for (const id of executedOn(text)) open.add(id)
  } else if (short === 'tabs_context_mcp' && input.createIfEmpty === true) {
    t.opens += 1
  } else if (short === 'browser_batch' && batchOpens(input)) {
    t.opens += 1
  }
  if (short === 'tabs_close_mcp') {
    t.closes += 1
    const id = asId(input.tabId)
    if (id) open.delete(id)
    for (const m of text.matchAll(/Closed tab (\d+)/g)) open.delete(m[1])
  }
  if (/Group is now empty|tab group no longer exists|"availableTabs":\s*\[\]/i.test(text)) {
    open.clear()
    return
  }
  // The group is this session's own, so its listing is the whole truth
  const listed = listedTabs(text) ?? (/"availableTabs"/.test(text) ? jsonIds(text) : null)
  if (listed !== null) {
    open.clear()
    for (const id of listed) open.add(id)
  }
}

// Counts over the calls, in order, descending into each Agent call's subagent
// through `child`, which gives that agent's calls or nothing
export function tally(calls: Call[], child: (agentId: string) => Call[] = () => []): Tally {
  const t: Tally = { opens: 0, closes: 0, pane: [], chrome: [] }
  const pane = new Set<string>()
  const chrome = new Set<string>()
  const seen = new Set<string>()
  const walk = (list: Call[], depth: number) => {
    for (const call of list) {
      const p = PANE.exec(call.tool)
      if (p) {
        paneCall(p[2], call, pane, t)
        continue
      }
      const c = CHROME.exec(call.tool)
      if (c) {
        chromeCall(c[1], call, chrome, t)
        continue
      }
      if (call.tool === 'Agent' && call.agentId && depth < 3 && !seen.has(call.agentId)) {
        seen.add(call.agentId)
        walk(child(call.agentId), depth + 1)
      }
    }
  }
  walk(calls, 0)
  t.pane = [...pane]
  t.chrome = [...chrome]
  return t
}

// Whether the final answer accounts for the tabs: it names a tab, pane or
// group together with a reason it stays (left open, waiting on the person, a
// sign-in, a form), says the group was lost, or claims the tabs are closed.
// A claim of closing counts too: when the count disagrees with it, the count
// is the less certain of the two.
const MENTION = /\b(tabs?|browser pane|tab group|group)\b/i
const REASON =
  /\b(left open|left it open|leave|leaving|still open|stays? open|staying open|kept open|remains? open|open for you|waiting (on|for)|waits? (on|for)|awaiting|sign[- ]?in|log[- ]?in|login|form|moved out|no longer exists|lost|closed|close them|closes)\b/i

export const isAccounted = (last: string) => MENTION.test(last) && REASON.test(last)

export const isScheduled = (firstUserText: string) => firstUserText.trimStart().startsWith('<scheduled-task')

export function warningFor(count: number) {
  const noun = count === 1 ? 'a browser tab' : `${count} browser tabs`
  return `Tab check: this session opened ${noun} it has not closed. Close them, or name the tab you leave open and why.`
}

// One text out of a tool result's content: a string, or text blocks joined
function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map(b => (b && typeof b === 'object' && (b as { type?: unknown }).type === 'text' ? String((b as { text?: unknown }).text ?? '') : ''))
    .join('\n')
}

// The calls of a transcript file (one JSON row per line), tool uses paired
// with their results by id. Rows that are not the conversation's own
// (queue records, request blobs) are skipped.
export function fromJsonl(text: string): Call[] {
  const calls: Call[] = []
  const byId = new Map<string, Call>()
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    let row: { type?: unknown; message?: { content?: unknown }; toolUseResult?: unknown }
    try {
      row = JSON.parse(line)
    } catch {
      continue
    }
    if (row.type !== 'assistant' && row.type !== 'user') continue
    const content = row.message?.content
    if (!Array.isArray(content)) continue
    for (const b of content) {
      if (!b || typeof b !== 'object') continue
      const block = b as Record<string, unknown>
      if (row.type === 'assistant' && block.type === 'tool_use' && typeof block.name === 'string') {
        const input = block.input && typeof block.input === 'object' ? (block.input as Record<string, unknown>) : {}
        const call: Call = { tool: block.name, input, text: '', isError: false }
        calls.push(call)
        if (typeof block.id === 'string') byId.set(block.id, call)
      }
      if (row.type === 'user' && block.type === 'tool_result' && typeof block.tool_use_id === 'string') {
        const call = byId.get(block.tool_use_id)
        if (!call) continue
        call.text = textOf(block.content)
        call.isError = block.is_error === true
        const stored = row.toolUseResult
        if (call.tool === 'Agent' && stored && typeof stored === 'object') {
          const id = (stored as { agentId?: unknown }).agentId
          if (typeof id === 'string') call.agentId = id
        }
      }
    }
  }
  return calls
}

// The same from the rows `$.session.messages()` returns
export function fromRows(
  rows: readonly { role: string; toolUses?: readonly { tool: string; input: Record<string, unknown>; text?: string; isError?: true; agentId?: string }[] }[],
): Call[] {
  const calls: Call[] = []
  for (const row of rows) {
    if (row.role !== 'assistant') continue
    for (const use of row.toolUses ?? []) {
      calls.push({ tool: use.tool, input: use.input ?? {}, text: use.text ?? '', isError: use.isError === true, agentId: use.agentId })
    }
  }
  return calls
}
