import type { ClientSurface } from 'claude-code'

import type { Mouth } from '../types'
import { MOUTH_MS } from './voice'

// A poke makes him wiggle a column side to side, now and then he blinks, and his
// mouth moves while he is heard.
export const ART = [
  '  _           _',
  ' /@\\         /@\\',
  '(@@@)_______(@@@)',
  ' \\   (o) (o)   /',
  '  \\   .:::.   /',
  '  |   :(_):   |',
  '   \\__Gutsy__/',
  '     \\_____/',
] as const

// What he looks like: the Chocolate Bear's face, two pixels to a cell, one above
// the other. ART above is still what Claude Chat prints.
const INK: Record<string, string> = {
  B: '#5A2A12', // chocolate
  D: '#2A1208', // inside the ears, and closed eyes
  W: '#F3E6C2', // white chocolate
  P: '#120608', // pupils, nose and mouth
  Y: '#F2C230', // muzzle
}

export const FACE = [
  '.BBBB.........BBBB.',
  'BBDDBB.......BBDDBB',
  'BBDDBBBBBBBBBBBDDBB',
  '.BBBBBBBBBBBBBBBBB.',
  '.BBBBBBBBBBBBBBBBB.',
  '.BBWWWBBBBBBBWWWBB.',
  'BBBWPPBBBBBBBPPWBBB',
  'BBBWPPBBBBBBBPPWBBB',
  'BBBBBBBYYYYYBBBBBBB',
  'BBBBBYYYPPPYYYBBBBB',
  'BBBBYYYYYPYYYYYBBBB',
  '.BBBYYPYYYYYPYYBBB.',
  '.BBBYYYPPPPPYYYBBB.',
  '..BBBYYYYYYYYYBBB..',
  '...BBBBYYYYYBBBB...',
  '.....BBBBBBBBB.....',
] as const

type Run = { text: string; color?: string; backgroundColor?: string }

// One cell shows the pixel above and the pixel below it. An empty one is left
// unpainted, so whatever background he is on shows through.
const cellOf = (top: string, bottom: string): Run => {
  const above = INK[top]
  const below = INK[bottom]
  if (above === below) {
    return above === undefined ? { text: ' ' } : { text: ' ', backgroundColor: above }
  }
  if (above === undefined) {
    return { text: '▄', color: below }
  }
  return { text: '▀', color: above, backgroundColor: below }
}

export const draw = (isBlinking: boolean, isOpen: boolean): Run[][] => {
  const pixels = FACE.map((line, y) => {
    if (isBlinking && y >= 5 && y <= 7) {
      return line.replace(/[WP]/g, y === 6 ? 'D' : 'B')
    }
    // His mouth opens under the smile while he is heard.
    return isOpen && y === 13 ? line.slice(0, 7) + 'PPPPP' + line.slice(12) : line
  })

  return Array.from({ length: pixels.length / 2 }, (_, row) => {
    const runs: Run[] = []
    const top = pixels[row * 2] ?? ''
    const bottom = pixels[row * 2 + 1] ?? ''
    for (let x = 0; x < top.length; x += 1) {
      const cell = cellOf(top.charAt(x), bottom.charAt(x))
      const last = runs[runs.length - 1]
      if (last && last.color === cell.color && last.backgroundColor === cell.backgroundColor) {
        last.text += cell.text
      } else {
        runs.push(cell)
      }
    }
    return runs
  })
}

type Props = { color: string; mouth: Mouth }
type State = { wiggle: number; isBlinking: boolean; isOpen: boolean }

// The latest mouth for each drawing of him, for its timer to follow.
const mouths = new WeakMap<object, Mouth>()

const WIGGLES = 6

// A blink is one tick long, and starts 5 to 10 seconds after the last one did.
const BLINK_MS = 200
const ticksToNextBlink = () =>
  Math.round((5000 + Math.random() * 5000) / BLINK_MS)

export default function Bear(props: Props, surface: ClientSurface<State>) {
  const { Box, Text } = surface.elements
  mouths.set(surface, props.mouth)

  if (surface.state === undefined) {
    let left = 0
    let ticks = ticksToNextBlink()
    let now: State = { wiggle: 0, isBlinking: false, isOpen: false }
    const show = (change: Partial<State>) => {
      now = { ...now, ...change }
      surface.setState(now)
    }
    show({})
    surface.onPointer(event => {
      if (event.type !== 'down' || event.button === 'right') {
        return
      }

      left = WIGGLES
      surface.post({ poke: true })
    })
    surface.every(110, () => {
      if (left > 0) {
        left -= 1
        show({ wiggle: left })
      }
    })
    let heard = 0
    let step = 0
    surface.every(MOUTH_MS, () => {
      const { id, moves } = mouths.get(surface) ?? props.mouth
      if (id !== heard) {
        heard = id
        step = 0
      }

      const isOpen = moves[step] === '-'
      step += 1
      if (isOpen !== now.isOpen) {
        show({ isOpen })
      }
    })
    surface.every(BLINK_MS, () => {
      ticks -= 1
      if (ticks <= 0) {
        ticks = ticksToNextBlink()
        show({ isBlinking: true })
      } else if (now.isBlinking) {
        show({ isBlinking: false })
      }
    })
  }

  const wiggle = surface.state?.wiggle ?? 0
  const pad = !surface.isMotionReduced && wiggle % 2 === 1 ? ' ' : ''
  const isBlinking = !surface.isMotionReduced && surface.state?.isBlinking === true
  const isOpen = !surface.isMotionReduced && surface.state?.isOpen === true

  return (
    <Box flexDirection="column" width={19} height={ART.length}>
      {draw(isBlinking, isOpen).map(runs => (
        <Text wrap="truncate">
          {pad}
          {runs.map(run => (
            <Text color={run.color} backgroundColor={run.backgroundColor}>
              {run.text}
            </Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}
