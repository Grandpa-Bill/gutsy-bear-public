export type Bubble = { id: number; text: string }

// How his mouth moves from now on, a mark every 80 ms: '-' open, '_' closed.
export type Mouth = { id: number; moves: string }

declare module 'claude-code' {
  interface PluginState {
    'gutsy-bear': {
      bubble: Bubble | null
      mouth: Mouth
      isHidden: boolean
      isQuiet: boolean
      isBright: boolean
      hasVoice: boolean
    }
  }
}
