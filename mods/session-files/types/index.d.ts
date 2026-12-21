// One file this session created or changed
export type SessionFile = {
  // Absolute, with forward slashes
  path: string
  // `created`: Write made a file that was not there. `changed`: an edit or
  // an overwrite
  how: 'created' | 'changed'
  // When it was last written, in milliseconds
  at: number
}

declare module 'claude-code' {
  interface PluginState {
    'session-files': {
      files: SessionFile[]
      // The groups folded shut: 'output', 'working'. Kept across sessions in the store
      collapsed: string[]
    }
  }
}
