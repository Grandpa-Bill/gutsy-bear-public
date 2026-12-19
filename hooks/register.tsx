import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { LONG_TURN, MEMES, ROUGH_TURN, TOPICS } from './memes'
import { MODEL, VOICE, ask, tidy } from './remark'

const BURGUNDY = '#800020'
// The same hue, lifted, for anyone on a dark background (`/bear bright`).
const BRIGHT = '#D9486E'

const BEAR_COLUMNS = 17
const BEAR_ROWS = 6
const BUBBLE_COLUMNS = 34
// With less room than this to his left, the bubble goes above him instead.
const MIN_BUBBLE_COLUMNS = 20
const BUBBLE_MS = 14_000
// He keeps quiet this long after a comment, then joins in on some requests.
const REST_MS = 2 * 60_000
const LONG_TURN_MS = 3 * 60_000
const ROUGH_ERRORS = 3
const CHANCE = 0.5
const MIN_REQUEST = 15
const REMARK_TIMEOUT_MS = 15_000
// Requests a person sent, as opposed to timers, other sessions and plugins.
const FROM_PERSON = ['composer', 'bridge', 'sdk', 'unclassified']

const bubble = atom({ plugin: 'gutsy-bear', key: 'bubble' } as const, null)
const isHidden = atom({ plugin: 'gutsy-bear', key: 'isHidden' } as const, false)
const isQuiet = atom({ plugin: 'gutsy-bear', key: 'isQuiet' } as const, false)
const isBright = atom({ plugin: 'gutsy-bear', key: 'isBright' } as const, false)

const HELP = [
  'Gutsy Bear',
  '  /bear          poke the bear (or just click him)',
  '  /bear off      send him to hibernate',
  '  /bear on       wake him up',
  '  /bear quiet    no comments, pokes only',
  '  /bear chatty   comment on some of your requests',
  '  /bear bright   lighter colour, for dark backgrounds',
  '  /bear burgundy back to burgundy',
  '  /bear list     every meme he knows',
].join('\n')

const pick = (lines: readonly string[]) =>
  lines[Math.floor(Math.random() * lines.length)] ?? ''

async function say($: EngineInterface, text: string) {
  const before = await read($, bubble)
  const id = (before?.id ?? 0) + 1
  await update($, bubble, () => ({ id, text }))
  $.clock.after(BUBBLE_MS, () => {
    void update($, bubble, now => (now?.id === id ? null : now))
  })
}

// What he has to say about a request: his own remark, else a ready-made line on
// its topic, else nothing. Keys and passwords are masked before it is sent.
async function remarkOn($: EngineInterface, request: string) {
  try {
    const text = await $.session.redact(request)
    const reply = await $.model.complete({
      model: MODEL,
      system: VOICE,
      prompt: ask(text),
      maxTokens: 120,
      timeoutMs: REMARK_TIMEOUT_MS,
    })

    if (reply.isAnswered) {
      return tidy(reply.text)
    }
  } catch {
    // No model to ask: the ready-made lines below still work.
  }

  const about = TOPICS.find(one => one.words.test(request))?.lines

  return about === undefined ? null : pick(about)
}

export const register: Register = on => {
  let bag: string[] = []
  let lastMeme = ''
  let lastComment = 0
  let errors = 0

  // Every meme comes up once before any repeats.
  const nextMeme = () => {
    if (bag.length === 0) {
      bag = [...MEMES]
    }

    const fresh = bag.filter(meme => meme !== lastMeme)
    lastMeme = pick(fresh.length > 0 ? fresh : bag)
    bag = bag.filter(meme => meme !== lastMeme)

    return lastMeme
  }

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'bear',
      description: 'Poke Gutsy Bear for a joke',
      argumentHint: '[on|off|chatty|quiet|bright|burgundy|list|help]',
      aliases: ['poke'],
      immediate: true,
    })
    const hidden = (await $.store.get('isHidden')) === true
    const quiet = (await $.store.get('isQuiet')) === true
    const bright = (await $.store.get('isBright')) === true
    await update($, isHidden, () => hidden)
    await update($, isQuiet, () => quiet)
    await update($, isBright, () => bright)
    await update($, bubble, () => null)

    return next(e)
  })

  on('command.run', { command: 'bear' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()

    if (word === 'off' || word === 'on') {
      const hidden = word === 'off'
      await $.store.set('isHidden', hidden)
      await update($, isHidden, () => hidden)

      return {
        text: hidden
          ? 'Gutsy Bear is hibernating. /bear on wakes him.'
          : 'Gutsy Bear is awake. Go on, poke him.',
      }
    }

    if (word === 'quiet' || word === 'chatty') {
      const quiet = word === 'quiet'
      await $.store.set('isQuiet', quiet)
      await update($, isQuiet, () => quiet)

      return {
        text: quiet
          ? 'Gutsy Bear will only talk when poked.'
          : 'Gutsy Bear will comment on some of your requests.',
      }
    }

    if (word === 'bright' || word === 'burgundy') {
      const bright = word === 'bright'
      await $.store.set('isBright', bright)
      await update($, isBright, () => bright)

      return { text: `Gutsy Bear is now ${bright ? 'bright' : 'burgundy'}.` }
    }

    if (word === 'list') {
      return {
        text: MEMES.map(
          (meme, i) => `${i + 1}. ${meme.split('\n').join(' / ')}`,
        ).join('\n'),
      }
    }

    if (word !== '' && word !== 'poke') {
      return { text: HELP }
    }

    const meme = nextMeme()
    await say($, meme)

    return { text: `Gutsy Bear: ${meme}` }
  })

  on('ui.message', async ($, e, next) => {
    if (e.element !== 'bear') {
      return next(e)
    }

    await say($, nextMeme())

    return {}
  })

  on('prompt.submit', async ($, e, next) => {
    const isTheirs =
      e.command === undefined &&
      e.isMeta !== true &&
      FROM_PERSON.includes(e.origin.kind) &&
      e.text.trim().length >= MIN_REQUEST
    errors = 0

    if (isTheirs && !(await read($, isHidden)) && !(await read($, isQuiet))) {
      const now = await $.clock.now()

      if (now - lastComment >= REST_MS && Math.random() < CHANCE) {
        lastComment = now
        const request = e.text
        // On a timer, so the request itself never waits for the bear.
        $.clock.after(1, async () => {
          const remark = await remarkOn($, request)

          if (remark !== null && !(await read($, isHidden))) {
            await say($, remark)
          }
        })
      }
    }

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const result = await next(e)

    if ('isError' in result && result.isError === true) {
      errors += 1
    }

    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    if (e.agentId !== undefined || e.isAborted) {
      return result
    }

    if ((await read($, isHidden)) || (await read($, isQuiet))) {
      return result
    }

    const now = await $.clock.now()
    const lines =
      errors >= ROUGH_ERRORS
        ? ROUGH_TURN
        : e.durationMs > LONG_TURN_MS
          ? LONG_TURN
          : undefined
    const isResting = now - lastComment < REST_MS

    if (lines !== undefined && !isResting && Math.random() < CHANCE) {
      lastComment = now
      await say($, pick(lines))
    }

    return result
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' && e.surface !== 'desktop') {
      return next(e)
    }

    const { maxColumns, floatColumns, floatRows } = e.props
    const hasRoom = floatColumns >= BEAR_COLUMNS && floatRows >= BEAR_ROWS

    if (!hasRoom || (await read($, isHidden))) {
      return next(e)
    }

    const { Box, Client, Text } = $.ui.resolve(e)
    const said = await read($, bubble)
    const color = (await read($, isBright)) ? BRIGHT : BURGUNDY
    // Beside the message box where there is a gutter for him; on narrow
    // windows he sits on top of it instead.
    const isBeside = maxColumns >= BEAR_COLUMNS
    const roomLeft = floatColumns - BEAR_COLUMNS - 1
    const isLeft = roomLeft >= MIN_BUBBLE_COLUMNS
    const seat = isBeside ? { bottom: 0 } : { anchor: 'above' as const }

    return (
      <Box width={isBeside ? BEAR_COLUMNS : 0} height={1}>
        <Box
          position="absolute"
          right={0}
          {...seat}
          flexDirection={isLeft ? 'row' : 'column'}
          alignItems="flex-end"
          columnGap={1}
        >
          {said !== null && (
            <Box
              borderStyle="round"
              borderColor={color}
              backgroundColor={BURGUNDY}
              paddingX={1}
              flexShrink={0}
              width={Math.min(BUBBLE_COLUMNS, isLeft ? roomLeft : floatColumns)}
            >
              <Text color="#FFFFFF" wrap="wrap">{said.text}</Text>
            </Box>
          )}
          <Client
            key="bear"
            module="./bear.tsx"
            props={{ color }}
            width={BEAR_COLUMNS}
            height={BEAR_ROWS}
          />
        </Box>
      </Box>
    )
  })
}
