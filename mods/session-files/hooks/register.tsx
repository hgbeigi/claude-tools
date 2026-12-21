import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { SessionFile } from '../types'
import { folderOf, kindOf, keyOf, nameOf, norm, openCommands, shownPath } from './sort'
import type { Kind } from './sort'

// Session Files: a pane listing the files this session created or changed,
// so a path Claude mentions is never a half path to hunt for.
// - Write, Edit and NotebookEdit are recorded as they run; a Write to a path
//   that was not there counts as created
// - only the edit tools are seen, not files a command wrote
// - outputs, what the person reads, are listed apart from working files
//   (memory, skills, indexes, code, settings, ledgers, notes)
// - each file has Open, Folder and Copy path
// "/files" opens the pane; it also opens itself at the session's first output.

const PANE = 'session-files'
const TITLE = 'Session files'
const files = atom({ plugin: 'session-files', key: 'files' } as const, [])
// The groups folded shut, by a press on their heading. Copied to the
// store, so a group hidden once stays hidden in the next sessions too
const collapsed = atom({ plugin: 'session-files', key: 'collapsed' } as const, [])
const COLLAPSED_KEY = 'collapsed'

async function toggle($: EngineInterface, group: string) {
  const now = await update($, collapsed, old => (old.includes(group) ? old.filter(one => one !== group) : [...old, group]))
  await $.store.set(COLLAPSED_KEY, now).catch(() => undefined)
}

// Whether the pane has opened itself yet in this load of the module
let opened = false

const GROUPS = [
  { group: 'output', title: 'Outputs', color: 'green' },
  { group: 'working', title: 'Working files', color: 'gray' },
] as const

async function record($: EngineInterface, path: string, how: SessionFile['how']) {
  const clean = norm(path)
  const at = Date.now()
  await update($, files, old => {
    const was = old.find(one => one.path.toLowerCase() === clean.toLowerCase())
    // A file this session created stays "created" however often it is edited after
    const entry: SessionFile = { path: clean, how: was?.how === 'created' ? 'created' : how, at }
    return [entry, ...old.filter(one => one !== was)].slice(0, 500)
  })
  if (!opened && kindOf(clean).group === 'output') {
    opened = true
    void $.ui.open({ id: PANE, title: TITLE })
  }
}

async function exists($: EngineInterface, path: string) {
  return $.fs.stat(path).then(
    () => true,
    () => false,
  )
}

async function openIt($: EngineInterface, path: string, inFolder: boolean) {
  for (const { argv, env } of openCommands(path, inFolder)) {
    const ran = await $.process.run(argv, { env, timeoutMs: 15_000 }).catch(() => undefined)
    if (ran && ran.exitCode === 0) return
  }
  $.ui.toast(`Could not open ${nameOf(path)}`)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'files', description: 'Show the files this session created or changed, in a pane' })
    const kept = await $.store.get(COLLAPSED_KEY).catch(() => undefined)
    if (Array.isArray(kept)) await update($, collapsed, () => kept.filter((one): one is string => typeof one === 'string'))
    return next(e)
  })

  on('command.run', { command: 'files' }, async $ => {
    opened = true
    await $.ui.open({ id: PANE, title: TITLE })
    const count = (await read($, files)).length
    return { text: `Session files pane opened: ${count} file(s).` }
  })

  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    const wasThere = await exists($, e.file_path)
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError !== true) await record($, e.file_path, wasThere ? 'changed' : 'created')
    return ran
  })

  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError !== true) await record($, e.file_path, 'changed')
    return ran
  })

  on('tool.call', { tool: 'NotebookEdit' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny === undefined && ran.isError !== true) await record($, e.notebook_path, 'changed')
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, files)
    const shut = await read($, collapsed)
    if (list.length === 0) {
      return <Text dimColor>No files created or changed in this session yet.</Text>
    }

    const rows = await Promise.all(
      list.map(async one => ({ ...one, kind: kindOf(one.path), isThere: await exists($, one.path) })),
    )
    const created = rows.filter(one => one.how === 'created').length
    const outputs = rows.filter(one => one.kind.group === 'output').length

    const row = (one: SessionFile & { kind: Kind; isThere: boolean }) => {
      const key = keyOf(one.path)
      const isOutput = one.kind.group === 'output'
      const mark = !one.isThere
        ? { word: 'gone', color: 'red' }
        : one.how === 'created'
          ? { word: 'new', color: 'green' }
          : { word: 'edited', color: 'yellow' }
      return (
        <Box key={`file:${key}`} flexDirection="column" marginBottom={1}>
          <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
            <Text color={one.kind.color}>{`[${one.kind.type}]`}</Text>
            <Text bold={isOutput} dimColor={!one.isThere}>
              {nameOf(one.path)}
            </Text>
            <Text color={mark.color}>{mark.word}</Text>
            {one.isThere && (
              <Button key={`open:${key}`} plain dimColor onPress={() => void openIt($, one.path, false)}>
                Open
              </Button>
            )}
            <Button key={`folder:${key}`} plain dimColor onPress={() => void openIt($, one.path, true)}>
              Folder
            </Button>
            <Button
              key={`copy:${key}`}
              plain
              dimColor
              onPress={press => void $.ui.copy({ text: shownPath(one.path), surface: press.surface })}
            >
              Copy path
            </Button>
          </Box>
          <Text dimColor wrap="wrap">
            {folderOf(one.path)}
          </Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="column">
        <Text>
          <Text bold>{`${rows.length} file(s)`}</Text>
          <Text dimColor>{` · ${outputs} output(s) · ${created} new`}</Text>
        </Text>
        {GROUPS.map(({ group, title, color }) => {
          const mine = rows.filter(one => one.kind.group === group)
          if (!mine.length) return null
          const isShut = shut.includes(group)
          // The heading is the switch: ▾ open, ▸ folded shut
          return (
            <Box key={`group:${group}`} flexDirection="column" marginTop={1}>
              <Box flexDirection="row" columnGap={1}>
                <Text color={color} bold>{`${isShut ? '▸' : '▾'} ${title} (${mine.length})`}</Text>
                <Button key={`toggle:${group}`} plain dimColor onPress={() => void toggle($, group)}>
                  {isShut ? 'Show' : 'Hide'}
                </Button>
              </Box>
              {!isShut && mine.map(row)}
            </Box>
          )
        })}
      </Box>
    )
  })
}
