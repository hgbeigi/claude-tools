import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { monthOf, nameOf, upsert } from './line'

// Session Log: one line per session in ~/.claude/session-log/<year>-<month>.md,
// so a later session can answer "what did we do last week, and where".
// - the line holds the start time, machine, workspace, first prompt, turn count
//   and the files the edit tools wrote
// - it is rewritten after every turn of the main loop, so it is current even
//   when a session never ends cleanly
// - text inside <private> tags never reaches the log
// - the log stays on this machine, beside the transcripts

const first = atom({ plugin: 'session-log', key: 'first' } as const, '')
const started = atom({ plugin: 'session-log', key: 'started' } as const, 0)
const files = atom({ plugin: 'session-log', key: 'files' } as const, [])

async function record($: EngineInterface, path: string) {
  await update($, files, old => [path, ...old.filter(one => one !== path)].slice(0, 200))
}

async function write($: EngineInterface) {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  if (!home) return
  const machine = (await $.env.get('COMPUTERNAME')) ?? (await $.env.get('HOSTNAME')) ?? 'this machine'
  const repo = await $.session.repo().catch(() => null)
  const place = nameOf(repo?.root ?? (await $.session.cwd()))
  const at = (await read($, started)) || Date.now()
  const entry = {
    id: await $.session.id(),
    at,
    machine,
    place,
    prompt: await read($, first),
    turns: await $.session.turns(),
    files: await read($, files),
  }
  const path = `${home.replace(/\\/g, '/')}/.claude/session-log/${monthOf(at)}.md`
  const text = await $.fs.read(path).catch(() => '')
  await $.fs.write(path, upsert(typeof text === 'string' ? text : '', entry))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    if (!(await read($, started))) await update($, started, () => Date.now())
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId && e.text.trim() && !(await read($, first))) await update($, first, () => e.text)
    return next(e)
  })

  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError !== true) await record($, e.file_path)
    return ran
  })

  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError !== true) await record($, e.file_path)
    return ran
  })

  on('tool.call', { tool: 'NotebookEdit' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError !== true) await record($, e.notebook_path)
    return ran
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    // A failed write must never trouble the turn; the next turn tries again
    if (!e.agentId) await write($).catch(() => undefined)
    return result
  })
}
