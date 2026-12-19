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

// Parts with a colour of their own; the rest takes the bear's. Only the pupils
// are white, so his eyes keep their outline on a light background.
const PAINT: Record<string, string> = { o: '#FFFFFF', ':': '#E8B008', '.': '#E8B008' }
const PARTS = /(o|[:.]+)/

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
  // Closed eyes are blank, so whatever background he is on shows through.
  const isBlinking = !surface.isMotionReduced && surface.state?.isBlinking
  const eye = isBlinking ? ' ' : 'o'
  const isOpen = !surface.isMotionReduced && surface.state?.isOpen

  return (
    <Box flexDirection="column" width={19} height={ART.length}>
      {ART.map(line => (
        <Text color={props.color} bold wrap="truncate">
          {pad}
          {(isOpen ? line.replace('(_)', '(-)') : line).split(PARTS).map(part =>
            part.charAt(0) in PAINT ? (
              <Text color={PAINT[part.charAt(0)]}>{part === 'o' ? eye : part}</Text>
            ) : (
              part
            ),
          )}
        </Text>
      ))}
    </Box>
  )
}
