import type { ClientSurface } from 'claude-code'

// The drawing never changes; a poke only makes him wiggle a column side to side.
export const ART = [
  ' .@@.      .@@.',
  '(@@@@)____(@@@@)',
  ' \\  (o)  (o)  /',
  '  \\   :::   /',
  ' /   (_)    \\',
  '(____Gutsy____)',
] as const

type Props = { color: string }
type State = { wiggle: number }

const WIGGLES = 6

export default function Bear(props: Props, surface: ClientSurface<State>) {
  const { Box, Text } = surface.elements

  if (surface.state === undefined) {
    let left = 0
    surface.setState({ wiggle: 0 })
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
        surface.setState({ wiggle: left })
      }
    })
  }

  const wiggle = surface.state?.wiggle ?? 0
  const pad = !surface.isMotionReduced && wiggle % 2 === 1 ? ' ' : ''

  return (
    <Box flexDirection="column" width={17} height={ART.length}>
      {ART.map(line => (
        <Text color={props.color} bold wrap="truncate">
          {pad + line}
        </Text>
      ))}
    </Box>
  )
}
