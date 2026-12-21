// An absolute path one of the edit tools wrote this session
export type LoggedFile = string

declare module 'claude-code' {
  interface PluginState {
    'session-log': {
      // The session's first prompt, as typed
      first: string
      // When the session started, in milliseconds; 0 until session.start sets it
      started: number
      // Newest first
      files: LoggedFile[]
    }
  }
}
