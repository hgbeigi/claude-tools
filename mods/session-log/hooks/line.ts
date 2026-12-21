// One line of the session log, and how it goes into a month's file.
// Kept apart from the hooks so the tests can reach it.

export type Entry = {
  // The session's id, written at the end of its line so a later turn finds it
  id: string
  // When the session started, in milliseconds; it picks the date and the file
  at: number
  machine: string
  // The repository's folder name, or the working folder's where there is none
  place: string
  // The session's first prompt, as typed
  prompt: string
  turns: number
  // Absolute paths the edit tools wrote, newest first
  files: string[]
}

const PROMPT_LENGTH = 90
const FILES_SHOWN = 4

const two = (n: number) => String(n).padStart(2, '0')

export function monthOf(at: number) {
  const d = new Date(at)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}`
}

export function nameOf(path: string) {
  return path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? path
}

// The prompt made safe for one line: text inside <private> tags is dropped
// (an unclosed tag drops the rest), line breaks become spaces, and it is cut
export function clip(text: string) {
  const open = text.replace(/<private>[\s\S]*?<\/private>/gi, ' ').replace(/<private>[\s\S]*$/i, ' ')
  const flat = open.replace(/<!--|-->/g, ' ').replace(/\s+/g, ' ').trim()
  return flat.length > PROMPT_LENGTH ? `${flat.slice(0, PROMPT_LENGTH - 1).trimEnd()}…` : flat
}

const markOf = (id: string) => `<!-- ${id} -->`

export function lineOf(e: Entry) {
  const d = new Date(e.at)
  const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`
  const prompt = clip(e.prompt)
  const parts = [when, e.machine, e.place, prompt ? `"${prompt}"` : '(no prompt)', `${e.turns} turn(s)`]
  if (e.files.length) {
    const names = [...new Set(e.files.map(nameOf))]
    const shown = names.slice(0, FILES_SHOWN).join(', ')
    const more = names.length > FILES_SHOWN ? ` +${names.length - FILES_SHOWN}` : ''
    parts.push(`${names.length} file(s): ${shown}${more}`)
  }
  return `- ${parts.join(' · ')} ${markOf(e.id)}`
}

// The month's file with this session's line replaced, or added at the end
export function upsert(text: string, e: Entry) {
  const line = lineOf(e)
  const head = `# Session log, ${monthOf(e.at)}\n\nOne line per session on this machine, written by the session-log mod after each turn.\n\n`
  const body = text.trim() ? text.replace(/\s*$/, '\n') : head
  const mark = markOf(e.id)
  const lines = body.split('\n')
  const at = lines.findIndex(one => one.endsWith(mark))
  if (at >= 0) {
    lines[at] = line
    return lines.join('\n')
  }
  return `${body}${line}\n`
}
