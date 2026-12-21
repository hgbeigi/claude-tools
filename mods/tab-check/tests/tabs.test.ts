import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { fromJsonl, isAccounted, isScheduled, openCount, tally, warningFor } from '../hooks/tabs'

// Fake transcript rows, in the shape the session files them
const use = (id: string, name: string, input: Record<string, unknown> = {}) =>
  JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } })
const res = (id: string, text: string, isError = false, stored?: unknown) =>
  JSON.stringify({
    type: 'user',
    message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text }], is_error: isError }] },
    toolUseResult: stored,
  })
const say = (text: string) => JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } })
const noise = JSON.stringify({ type: 'queue-operation', operation: 'enqueue' })

const CHROME_CTX = (ids: number[]) =>
  `\n\nTab Context:\n- Available tabs:\n${ids.map(id => `  • tabId ${id}: "Page" ("https://example.test/")`).join('\n')}`
const PANE_CTX = (ids: string[]) =>
  `\n\nTab Context:\n- Executed on tabId: ${ids[0]}\n- Available tabs:\n${ids.map(id => `  • tabId ${id}: "Page" ("https://example.test/")`).join('\n')}`

// 1. Tabs left open: a Chrome tab is created and used, never closed
const LEFT_OPEN = [
  noise,
  use('a', 'mcp__claude-in-chrome__tabs_create_mcp', {}),
  res('a', 'Created new tab. Tab ID: 4153'),
  use('b', 'mcp__claude-in-chrome__navigate', { tabId: 4153, url: 'https://example.test/' }),
  res('b', `Navigated to https://example.test/${CHROME_CTX([4153])}`),
  say('The page says the office opens at nine. Done.'),
].join('\n')

// 2. Tabs closed: the pane opens on a navigate and the last tab is closed
const CLOSED = [
  use('a', 'mcp__Claude_Browser__navigate', { url: 'https://example.test/' }),
  res('a', `navigated to https://example.test/${PANE_CTX(['seed'])}`),
  use('b', 'mcp__Claude_Browser__tabs_create', {}),
  res('b', '{\n  "tabId": "tab-1",\n  "reused": false\n}\nOpened tab tab-1 in the background.'),
  use('c', 'mcp__Claude_Browser__tabs_close', { tabId: 'tab-1' }),
  res('c', 'Closed tab tab-1.'),
  use('d', 'mcp__Claude_Browser__tabs_close', { tabId: 'seed' }),
  res('d', 'Closed tab seed. That was the last tab, so the Browser pane is now closed. Use preview_start to open it again.'),
  say('Both tabs are closed. Done.'),
].join('\n')

// 3. Tabs left but named: a sign-in page waits on the person, and the answer says so
const NAMED = [
  use('a', 'mcp__claude-in-chrome__tabs_context_mcp', { createIfEmpty: true }),
  res('a', `{"availableTabs":[{"tabId":55,"title":"New Tab","url":"chrome://newtab/"}],"tabGroupId":9}${CHROME_CTX([55])}`),
  use('b', 'mcp__claude-in-chrome__navigate', { tabId: 55, url: 'https://bank.example.test/login' }),
  res('b', `Navigated to https://bank.example.test/login${CHROME_CTX([55])}`),
  say('The bank asks for a sign-in. I left that tab open for you; it waits on your password.'),
].join('\n')

const lastText = (jsonl: string) => {
  const rows = jsonl.split('\n').map(l => JSON.parse(l))
  const texts = rows.filter(r => r.type === 'assistant').flatMap(r => r.message.content).filter((b: { type: string }) => b.type === 'text')
  return texts.at(-1)?.text ?? ''
}

test('three fake transcripts: left open warns, closed is quiet, named is quiet', () => {
  const left = tally(fromJsonl(LEFT_OPEN))
  expect(left.opens).toBe(1)
  expect(left.closes).toBe(0)
  expect(left.chrome).toEqual(['4153'])
  expect(openCount(left) > 0 && !isAccounted(lastText(LEFT_OPEN))).toBe(true)

  const closed = tally(fromJsonl(CLOSED))
  expect(closed.opens).toBe(2)
  expect(closed.closes).toBe(2)
  expect(openCount(closed)).toBe(0)

  const named = tally(fromJsonl(NAMED))
  expect(named.chrome).toEqual(['55'])
  expect(isAccounted(lastText(NAMED))).toBe(true)

  expect(warningFor(1)).toBe('Tab check: this session opened a browser tab it has not closed. Close them, or name the tab you leave open and why.')
  expect(warningFor(2)).toContain('2 browser tabs')
})

test('a lost Chrome group, an errored close and the pane listing are read conservatively', () => {
  const lost = [
    use('a', 'mcp__claude-in-chrome__tabs_create_mcp', {}),
    res('a', 'Created new tab. Tab ID: 7'),
    use('b', 'mcp__claude-in-chrome__tabs_context_mcp', {}),
    res('b', "This session's tab group no longer exists. Its tabs were closed or moved out of the group."),
  ].join('\n')
  expect(openCount(tally(fromJsonl(lost)))).toBe(0)

  // A tab the person opened shows in the pane's listing but was never opened by the session
  const theirs = [
    use('a', 'mcp__Claude_Browser__tabs_context', {}),
    res('a', '{\n  "browserOpen": true,\n  "tabs": [{"tabId": "seed", "isActive": true}]\n}\nThe Browser pane is currently hidden.'),
  ].join('\n')
  expect(openCount(tally(fromJsonl(theirs)))).toBe(0)

  // A close that errors because the pane is already gone leaves nothing open
  const gone = [
    use('a', 'mcp__Claude_Browser__navigate', { url: 'https://example.test/' }),
    res('a', `navigated to https://example.test/${PANE_CTX(['seed'])}`),
    use('b', 'mcp__Claude_Browser__tabs_close', { tabId: 'seed' }),
    res('b', 'No preview is open. Use preview_start or navigate to open a browser tab.', true),
  ].join('\n')
  expect(openCount(tally(fromJsonl(gone)))).toBe(0)

  // Closed through a batch: the listing after it shows no tabs
  const batch = [
    use('a', 'mcp__Claude_Browser__browser_batch', { actions: [{ name: 'navigate', input: { url: 'https://example.test/' } }] }),
    res('a', `[navigate] navigated to https://example.test/${PANE_CTX(['seed'])}`),
    use('b', 'mcp__Claude_Browser__browser_batch', { actions: [{ name: 'tabs_close', input: { tabId: 'seed' } }] }),
    res('b', '[tabs_close] Closed tab seed. That was the last tab, so the Browser pane is now closed.'),
  ].join('\n')
  expect(openCount(tally(fromJsonl(batch)))).toBe(0)

  expect(isScheduled('<scheduled-task name="x">\nThis is an automated run')).toBe(true)
  expect(isScheduled('Read the mail')).toBe(false)
  expect(isAccounted('All my tabs are closed.')).toBe(true)
  expect(isAccounted('Done, the figure is 12.')).toBe(false)
})

test("a subagent's tabs count, closed in the subagent or not", () => {
  const child = [
    use('x', 'mcp__Claude_Browser__navigate', { url: 'https://example.test/' }),
    res('x', `navigated to https://example.test/${PANE_CTX(['seed'])}`),
  ].join('\n')
  const main = [use('a', 'Agent', { prompt: 'read it' }), res('a', 'Async agent launched', false, { agentId: 'a1b2' })].join('\n')
  const calls = fromJsonl(main)
  expect(calls[0].agentId).toBe('a1b2')
  expect(tally(calls, id => (id === 'a1b2' ? fromJsonl(child) : [])).pane).toEqual(['seed'])
  const closedChild = `${child}\n${use('y', 'mcp__Claude_Browser__tabs_close', { tabId: 'seed' })}\n${res('y', 'Closed tab seed. That was the last tab, so the Browser pane is now closed.')}`
  expect(openCount(tally(calls, () => fromJsonl(closedChild)))).toBe(0)
})

// Stands for the engine: a conversation, a home folder, a file system that remembers writes.
// The test kit of this build does not route a plugin's own `$.session.append` to a test hook, so the warning
// rows are not asserted here; the log line's `warned` field stands for the decision.
function engine(on: On, rows: unknown[], files: Record<string, string>) {
  // No settings hook beneath: the stop goes through as it would
  on('classic.Stop', () => ({}))
  on('session.messages', (_, e) => ({ value: e.agentId ? { deny: 'gone' } : rows }) as never)
  on('env.get', (_, e) => ({ value: e.name === 'USERPROFILE' ? 'c:\\home\\h' : undefined }))
  // The engine hands paths over in the machine's own spelling, backslashes here
  const slash = (path: string) => path.replace(/\\/g, '/')
  on('fs.stat', () => {
    throw new Error('ENOENT')
  })
  on('fs.read', (_, e) => ({ value: files[slash(e.path)] ?? '' }))
  on('fs.write', (_, e) => {
    files[slash(e.path)] = e.text
    return { value: undefined }
  })
}

const ROWS = [
  { role: 'user', text: 'Open the page and tell me the hours', toolUses: [] },
  {
    role: 'assistant',
    text: '',
    toolUses: [{ tool_use_id: 'a', tool: 'mcp__claude-in-chrome__tabs_create_mcp', input: {}, text: 'Created new tab. Tab ID: 31' }],
  },
  { role: 'assistant', text: 'The office opens at nine.', toolUses: [] },
]

test('the Stop hook warns once, never blocks, and logs every check', async ($, on) => {
  const files: Record<string, string> = {}
  engine(on, ROWS, files)

  const first = await $.classic.Stop({ stop_hook_active: false, last_assistant_message: 'The office opens at nine.', session_id: 's-1', transcript_path: 'c:/t/s-1.jsonl' })
  expect(first.block).toBeUndefined()
  expect(first.preventContinuation).toBeUndefined()

  const second = await $.classic.Stop({ stop_hook_active: false, last_assistant_message: 'Still nine.', session_id: 's-1', transcript_path: 'c:/t/s-1.jsonl' })
  expect(second.block).toBeUndefined()

  const log = files['c:/home/h/.claude/tab-check/tab-check.jsonl'] ?? ''
  const lines = log.trim().split('\n').map(l => JSON.parse(l))
  expect(lines.length).toBe(2)
  expect(lines[0]).toMatchObject({ session: 's-1', kind: 'interactive', opens: 1, closes: 0, open: 1, warned: 'yes' })
  expect(lines[1].warned).toBe('no')
})

test('a scheduled run is logged as such and never warned', async ($, on) => {
  const files: Record<string, string> = {}
  engine(on, [{ ...ROWS[0], text: '<scheduled-task name="mail">\nThis is an automated run' }, ...ROWS.slice(1)], files)
  const result = await $.classic.Stop({ stop_hook_active: false, last_assistant_message: 'Done.', session_id: 's-2', transcript_path: 'c:/t/s-2.jsonl' })
  expect(result.block).toBeUndefined()
  const line = JSON.parse((files['c:/home/h/.claude/tab-check/tab-check.jsonl'] ?? '').trim())
  expect(line).toMatchObject({ session: 's-2', kind: 'scheduled', open: 1, warned: 'no' })
})
