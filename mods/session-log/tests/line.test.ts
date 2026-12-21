import { expect, test } from 'claude-code/testing'

import { clip, lineOf, monthOf, upsert } from '../hooks/line'
import type { Entry } from '../hooks/line'

const AT = new Date(2026, 9, 25, 14, 3).getTime()

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: 'abc-123',
  at: AT,
  machine: 'BOX',
  place: 'demo',
  prompt: 'Draft the October newsletter',
  turns: 3,
  files: [],
  ...over,
})

test('a line holds when, where, the prompt, the turns and the files', () => {
  const files = ['c:/repo/demo/a.md', 'c:/repo/demo/b.md', 'c:/repo/demo/sub/a.md']
  expect(lineOf(entry({ files }))).toBe(
    '- 2026-10-25 14:03 · BOX · demo · "Draft the October newsletter" · 3 turn(s) · 2 file(s): a.md, b.md <!-- abc-123 -->',
  )
  expect(lineOf(entry({ prompt: '' }))).toContain('(no prompt)')
})

test('private text never reaches the log, and long prompts are cut', () => {
  expect(clip('pay <private>the secret</private> the bill')).toBe('pay the bill')
  expect(clip('note <private>everything after')).toBe('note')
  expect(clip('two\nlines')).toBe('two lines')
  expect(clip('x'.repeat(200)).length).toBe(90)
})

test('the file gets a heading once, and a session keeps one line', () => {
  const once = upsert('', entry())
  expect(once.startsWith('# Session log, 2026-10\n')).toBe(true)
  const twice = upsert(once, entry({ turns: 4 }))
  expect(twice.split('abc-123').length).toBe(2)
  expect(twice).toContain('4 turn(s)')
  const other = upsert(twice, entry({ id: 'def-456' }))
  expect(other.trim().split('\n').filter(one => one.startsWith('- ')).length).toBe(2)
  expect(monthOf(AT)).toBe('2026-10')
})
