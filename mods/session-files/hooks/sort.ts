// Pure path work: which group a file belongs to, what type it is, and how
// its name and folder are drawn. No `$` here, so the tests feed it strings.

export type Group = 'output' | 'working'
export type Kind = { group: Group; type: string; color: string }

// What the person reads, by extension, wherever it sits
const DOCUMENT: Record<string, string> = {
  pdf: 'pdf',
  docx: 'doc',
  doc: 'doc',
  xlsx: 'sheet',
  xls: 'sheet',
  pptx: 'slides',
  html: 'page',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  svg: 'image',
  mp4: 'video',
  mp3: 'audio',
}
const CODE = new Set(['py', 'ts', 'tsx', 'js', 'mjs', 'cjs', 'sh', 'ps1', 'bat', 'cmd'])
const CONFIG = new Set(['json', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'lock', 'gitignore', 'gitattributes'])
const TABLE = new Set(['csv', 'tsv', 'jsonl'])
// Files kept for Claude and the workspace, not for reading
const INDEX_NAMES = new Set(['readme.md', '_readme.md', '_index.md', 'index.md', 'memory.md', 'claude.md', 'agents.md'])
const NOTE_NAMES = new Set(['brief.md', 'notes.md', 'log.md', 'area.md', 'plan.md', 'changelog.md', 'ideas.md'])

// Each type's color: outputs bright, working files quieter
export const TYPE_COLOR: Record<string, string> = {
  report: 'cyan',
  draft: 'magenta',
  image: 'yellow',
  video: 'yellow',
  audio: 'yellow',
  pdf: 'red',
  doc: 'blue',
  sheet: 'green',
  table: 'green',
  slides: 'yellow',
  page: 'cyan',
  memory: 'magenta',
  skill: 'blue',
  agent: 'blue',
  code: 'blue',
  ledger: 'green',
  readme: 'gray',
  config: 'gray',
  notes: 'gray',
  other: 'gray',
}

export const norm = (path: string) => path.replace(/\\/g, '/').replace(/\/+$/, '')
export const nameOf = (path: string) => norm(path).split('/').at(-1) ?? path
export const folderOf = (path: string) => {
  const clean = norm(path)
  const cut = clean.lastIndexOf('/')
  return cut <= 0 ? clean : clean.slice(0, cut)
}

const kind = (group: Group, type: string): Kind => ({ group, type, color: TYPE_COLOR[type] ?? 'gray' })

export function kindOf(path: string): Kind {
  const lower = `/${norm(path).toLowerCase()}`
  const name = nameOf(lower)
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot + 1) : name.startsWith('.') ? name.slice(1) : ''
  const inOutput = /\/(output|outputs|drafts|media|exports|reports)\//.test(lower) || /\/my drive\//.test(lower)

  // Working files first: memory, skills, settings, indexes, code, settings files
  if (/\/memory\//.test(lower) || name === 'memory.md') return kind('working', 'memory')
  if (/\/\.claude\/skills\//.test(lower) || name === 'skill.md') return kind('working', 'skill')
  if (/\/\.claude\/agents\//.test(lower)) return kind('working', 'agent')
  if (INDEX_NAMES.has(name)) return kind('working', 'readme')
  if (CODE.has(ext)) return kind('working', 'code')
  if (CONFIG.has(ext) || /\/\.claude\//.test(lower)) return kind('working', 'config')
  if (TABLE.has(ext)) return inOutput ? kind('output', 'table') : kind('working', 'ledger')

  // Then what the person reads
  if (DOCUMENT[ext]) return kind('output', DOCUMENT[ext])
  if (inOutput) return kind('output', /\/drafts\//.test(lower) ? 'draft' : 'report')
  if (NOTE_NAMES.has(name) || ext === 'md' || ext === 'txt') return kind('working', 'notes')
  return kind('working', 'other')
}

// A short, steady address for a file's buttons, the same after every redraw
export function keyOf(path: string) {
  let hash = 5381
  for (const char of norm(path).toLowerCase()) hash = ((hash * 33) ^ char.charCodeAt(0)) >>> 0
  return hash.toString(36)
}

const isWindowsPath = (clean: string) => /^[a-z]:\//i.test(clean) || clean.startsWith('//')

// The path as this computer writes it: backslashes on Windows only
export const shownPath = (path: string) => (isWindowsPath(norm(path)) ? norm(path).replace(/\//g, '\\') : norm(path))

type Command = { argv: string[]; env?: Record<string, string> }

// What opens a file or shows it in its folder, tried in order until one works.
// On Windows the path goes in an environment variable, so no quoting can break
// it. Elsewhere macOS's `open` comes first, then Linux's `xdg-open`, which
// cannot select a file and so opens the folder.
export function openCommands(path: string, inFolder: boolean): Command[] {
  const clean = norm(path)
  if (isWindowsPath(clean)) {
    const script = inFolder
      ? // [char]34 is a double quote: one written here would need escaping on the way in
        `Start-Process explorer.exe -ArgumentList ('/select,' + [char]34 + $env:SESSION_FILE + [char]34)`
      : 'Start-Process -LiteralPath $env:SESSION_FILE'
    return [
      {
        argv: ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', script],
        env: { SESSION_FILE: shownPath(clean) },
      },
    ]
  }
  return [
    { argv: inFolder ? ['open', '-R', clean] : ['open', clean] },
    { argv: ['xdg-open', inFolder ? folderOf(clean) : clean] },
  ]
}
