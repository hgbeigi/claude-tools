declare module 'claude-code' {
  interface PluginState {
    'tab-check': {
      // True once this session has been warned about open tabs
      warned: boolean
    }
  }
}
