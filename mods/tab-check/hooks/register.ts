import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { fromJsonl, fromRows, isAccounted, isScheduled, openCount, tally, warningFor } from './tabs'
import type { Call } from './tabs'

// Tab Check: when a turn ends with browser tabs this session opened and did
// not close, say so once, and log every check.
// - it rides the classic Stop event and never blocks: whatever it finds, the
//   turn ends as it would have
// - the count comes from the conversation's own tool calls (the main one and
//   each subagent's), see tabs.ts; when unsure it stays low
// - it is silent in a scheduled run, when the final answer names the tab and
//   why it stays (or says it waits on the person, or that the group was lost),
//   and after it has warned once in this session
// - the warning is a notice in the transcript, and a note the model reads on
//   the next turn, so the session can close the tabs or name the one it leaves
// - every check appends one line to ~/.claude/tab-check/tab-check.jsonl

const MAX_READ = 4 * 1024 * 1024
const LOG_KEEP = 1024 * 1024

const warned = atom({ plugin: 'tab-check', key: 'warned' } as const, false)

const slash = (path: string) => path.replace(/\\/g, '/')

function localTime() {
  const d = new Date()
  const two = (n: number) => String(n).padStart(2, '0')
  const offset = -d.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const abs = Math.abs(offset)
  return (
    `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}` +
    `${sign}${two(Math.floor(abs / 60))}:${two(abs % 60)}`
  )
}

async function home($: EngineInterface) {
  const h = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  return h ? slash(h).replace(/\/+$/, '') : null
}

async function log($: EngineInterface, line: Record<string, unknown>) {
  const h = await home($)
  if (!h) return
  const path = `${h}/.claude/tab-check/tab-check.jsonl`
  let text = await $.fs.read(path).catch(() => '')
  if (typeof text !== 'string') text = ''
  // The file trims itself: a read over 4 MiB would fail and end the log
  if (text.length > LOG_KEEP) text = text.slice(text.indexOf('\n', text.length - LOG_KEEP / 2) + 1)
  await $.fs.write(path, `${text}${JSON.stringify(line)}\n`)
}

// A subagent's calls: from the session while it still tracks the agent, else
// from its transcript file beside the main one
async function childCalls($: EngineInterface, agentId: string, transcriptPath: string, sessionId: string): Promise<Call[]> {
  const rows = await $.session.messages({ agentId }).catch(() => null)
  if (Array.isArray(rows)) return fromRows(rows)
  const dir = slash(transcriptPath).replace(/\/[^/]*$/, '')
  const file = `${dir}/${sessionId}/subagents/agent-${agentId}.jsonl`
  const stat = await $.fs.stat(file).catch(() => null)
  if (!stat || stat.kind !== 'file' || stat.size > MAX_READ) return []
  const text = await $.fs.read(file).catch(() => '')
  return typeof text === 'string' ? fromJsonl(text) : []
}

async function check($: EngineInterface, e: { session_id: string; transcript_path: string; last_assistant_message?: string }) {
  const rows = await $.session.messages()
  const first = rows.find(r => r.role === 'user')
  const kind = isScheduled(first?.text ?? '') ? 'scheduled' : 'interactive'

  const main = fromRows(rows)
  const children = new Map<string, Call[]>()
  let frontier = main
  for (let depth = 0; depth < 3 && frontier.length; depth += 1) {
    const next: Call[] = []
    for (const call of frontier) {
      if (call.tool !== 'Agent' || !call.agentId || children.has(call.agentId)) continue
      const calls = await childCalls($, call.agentId, e.transcript_path, e.session_id)
      children.set(call.agentId, calls)
      next.push(...calls)
    }
    frontier = next
  }
  const t = tally(main, id => children.get(id) ?? [])
  const open = openCount(t)

  const last = e.last_assistant_message ?? [...rows].reverse().find(r => r.role === 'assistant')?.text ?? ''
  const already = await read($, warned)
  const warn = open > 0 && kind === 'interactive' && !already && !isAccounted(last)

  if (warn) {
    const text = warningFor(open)
    const block = { type: 'text' as const, text }
    await $.session.append({ message: { type: 'system', content: [block] } }).catch(() => undefined)
    await $.session.append({ message: { type: 'user', content: [block] } }).catch(() => undefined)
    await update($, warned, () => true)
  }

  await log($, {
    time: localTime(),
    session: e.session_id,
    kind,
    opens: t.opens,
    closes: t.closes,
    open,
    warned: warn ? 'yes' : 'no',
  })
}

export const register: Register = on => {
  on('classic.Stop', async ($, e, next) => {
    const result = await next(e)
    // The check must never trouble the stop: a failure is a check not made
    if (!e.agent_id) await check($, e).catch(() => undefined)
    return result
  })
}
