import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { keyOf, kindOf, openCommands, shownPath } from '../hooks/sort'

const PANE = {
  plugin: 'session-files',
  component: 'Pane',
  requestId: 'session-files',
  props: {
    title: 'Session files',
    isFocused: false,
    bodyColumns: 80,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const ROOT = 'c:/repo/demo'

test('files are sorted into outputs and working files, with a type', () => {
  const sorted = (path: string) => {
    const one = kindOf(path)
    return `${one.group} ${one.type}`
  }
  expect(sorted(`${ROOT}/projects/shop/OUTPUT/drafts/post.md`)).toBe('output draft')
  expect(sorted(`${ROOT}/budget/OUTPUT/plan.md`)).toBe('output report')
  expect(sorted('g:/My Drive/Letters/letter.pdf')).toBe('output pdf')
  expect(sorted('g:\\My Drive\\Notes\\summary.md')).toBe('output report')
  expect(sorted(`${ROOT}/screens/board.png`)).toBe('output image')
  expect(sorted(`${ROOT}/projects/shop/OUTPUT/media/clip.json`)).toBe('working config')
  expect(sorted(`${ROOT}/RESOURCES/MEMORY/reading-notes.md`)).toBe('working memory')
  expect(sorted(`${ROOT}/.claude/skills/tidy/SKILL.md`)).toBe('working skill')
  expect(sorted(`${ROOT}/.claude/agents/reviewer.md`)).toBe('working agent')
  expect(sorted(`${ROOT}/docs/_README.md`)).toBe('working readme')
  expect(sorted(`${ROOT}/scripts/run.py`)).toBe('working code')
  expect(sorted(`${ROOT}/projects/shop/orders.csv`)).toBe('working ledger')
  expect(sorted(`${ROOT}/projects/shop/OUTPUT/orders.csv`)).toBe('output table')
  expect(sorted(`${ROOT}/projects/shop/BRIEF.md`)).toBe('working notes')
})

test('a Windows path is opened through an environment variable, never quoted', () => {
  const [open] = openCommands('c:/repo/demo/OUTPUT/a b.md', false)
  expect(open?.argv[0]).toBe('powershell.exe')
  expect(open?.env?.SESSION_FILE).toBe('c:\\repo\\demo\\OUTPUT\\a b.md')
  expect(openCommands('c:/x/y.md', true)[0]?.argv.at(-1)).toMatch(/\/select,/)
})

test('a macOS or Linux path keeps its slashes and has a second way to open', () => {
  expect(shownPath('/home/sam/demo/a b.md')).toBe('/home/sam/demo/a b.md')
  expect(openCommands('/home/sam/demo/plan.md', false).map(one => one.argv)).toEqual([
    ['open', '/home/sam/demo/plan.md'],
    ['xdg-open', '/home/sam/demo/plan.md'],
  ])
  expect(openCommands('/home/sam/demo/plan.md', true)[1]?.argv).toEqual(['xdg-open', '/home/sam/demo'])
})

// Stands for the engine: files on disk, processes run, copies made
function engine(on: On, world: { disk: Set<string>; runs: { argv: readonly string[]; env?: Record<string, string> }[]; copies: string[] }) {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'files' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('store.get', () => ({ value: undefined }) as never)
  on('store.set', () => ({ value: undefined }) as never)
  on('fs.stat', (_, e) => {
    if (!world.disk.has((e as { path: string }).path.replace(/\\/g, '/').toLowerCase())) throw new Error('missing')
    return { value: { kind: 'file', size: 1, mtimeMs: 1, isLink: false } } as never
  })
  on('tool.call', (_, e) => {
    const path = (e as { file_path?: string }).file_path
    if (path) world.disk.add(path.replace(/\\/g, '/').toLowerCase())
    return { result: {} } as never
  })
  on('process.run', (_, e) => {
    const run = e as { argv: readonly string[]; init?: { env?: Record<string, string> } }
    world.runs.push({ argv: run.argv, env: run.init?.env })
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false } } as never
  })
  on('ui.copy', (_, e) => {
    world.copies.push((e as { text: string }).text)
    return { value: { isCopied: true } } as never
  })
}

test('the pane lists new and edited files, outputs first, with open, folder and copy', async ($, on) => {
  const world = { disk: new Set([`${ROOT}/resources/memory/notes.md`, `${ROOT}/scripts/build.py`]), runs: [], copies: [] }
  engine(on, world)
  await $.session.start({ cwd: 'c:\\repo\\demo', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Write', file_path: `${ROOT}/OUTPUT/plan.md`, content: 'x' })
  await $.tool.call({ tool: 'Edit', file_path: `${ROOT}/RESOURCES/MEMORY/notes.md`, old_string: 'a', new_string: 'b' })
  await $.tool.call({ tool: 'Edit', file_path: `${ROOT}/scripts/build.py`, old_string: 'a', new_string: 'b' })
  await $.command.run({ command: 'files', args: '' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /^3 file/ }))?.text).toBe('3 file(s) · 1 output(s) · 1 new')
    expect(await ui.find({ type: 'Text', text: '▾ Outputs (1)' })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: '▾ Working files (2)' })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: 'plan.md' })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: '[report]' })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: '[memory]' })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: '[code]' })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: 'new' })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: `${ROOT}/OUTPUT` })).toBeTruthy()
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const plan = keyOf(`${ROOT}/OUTPUT/plan.md`)
  await ui.press({ key: `open:${plan}` })
  await ui.press({ key: `folder:${plan}` })
  await ui.press({ key: `copy:${plan}` })
  expect(world.runs.length).toBe(2)
  expect(world.runs[0]?.env?.SESSION_FILE).toMatch(/\\OUTPUT\\plan\.md$/)
  expect(world.runs[1]?.argv.at(-1)).toMatch(/\/select,/)
  expect(world.copies[0]).toMatch(/\\OUTPUT\\plan\.md$/)

  // A press on a heading folds its group shut; another opens it again
  await ui.press({ key: 'toggle:working' })
  expect(await ui.find({ type: 'Text', text: '▸ Working files (2)' })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: '[memory]' })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: '[report]' })).toBeTruthy()
  await ui.press({ key: 'toggle:working' })
  expect(await ui.find({ type: 'Text', text: '[memory]' })).toBeTruthy()
  await ui.unmount()
})

test('an empty session says so', async ($, on) => {
  engine(on, { disk: new Set(), runs: [], copies: [] })
  await $.session.start({ cwd: 'c:\\repo\\demo', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^No files/ })).toBeTruthy()
  await ui.unmount()
})
