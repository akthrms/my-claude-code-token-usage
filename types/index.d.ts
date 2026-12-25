export type Limit = { kind: string; percent: number; resetsAt: string | null }

export type Usage = {
  /** 最初の応答の前と、圧縮の直後は null */
  tokens: number | null
  percent: number | null
  window: number
  limits: Limit[]
}

declare module 'claude-code' {
  interface PluginState {
    'my-claude-code-token-usage': { usage: Shaped<Usage | null> }
  }
}
