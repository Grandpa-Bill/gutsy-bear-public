export type Bubble = { id: number; text: string }

declare module 'claude-code' {
  interface PluginState {
    'gutsy-bear': {
      bubble: Bubble | null
      isHidden: boolean
      isQuiet: boolean
      isBright: boolean
      hasVoice: boolean
    }
  }
}
