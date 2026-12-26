import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  CALLED,
  CHIEF_LINES,
  CHRISTMAS,
  GENTLE,
  JANUARY,
  LONG_TURN,
  MEMES,
  ROUGH_TURN,
  TOPICS,
} from './memes'
import { FIGURE } from './figure'
import {
  LOCAL_WORDS,
  MODEL,
  NAME,
  POKE,
  VOICE,
  answer,
  ask,
  asksOfChief,
  tidy,
  translation,
  uses,
  withWord,
} from './remark'
import type { LocalWord } from './remark'
import { MOUTH, MOUTH_MS, VOICE_COMMAND, asInput, mouthFor } from './voice'

const BURGUNDY = '#800020'
// The same hue, lifted, for anyone on a dark background (`/bear bright`).
const BRIGHT = '#D9486E'

const BEAR_COLUMNS = 19
const BEAR_ROWS = 8
const BUBBLE_COLUMNS = 34
// With less room than this to his left, the bubble goes above him instead.
const MIN_BUBBLE_COLUMNS = 20
const BUBBLE_MS = 14_000
// The size of the shaded bear above the prompt on the desktop, in pixels.
const FIGURE_WIDTH = 46
const FIGURE_HEIGHT = 40
// He keeps quiet this long after a comment, then joins in on some requests.
const REST_MS = 2 * 60_000
const LONG_TURN_MS = 3 * 60_000
const ROUGH_ERRORS = 3
const CHANCE = 0.5
// How often he is handed a Chinook Jargon word when he answers somebody. His
// jokes and his other remarks never use one.
const WORD_CHANCE = 0.5
const MIN_REQUEST = 15
const REMARK_TIMEOUT_MS = 15_000
// Long enough for his longest line, read slowly.
const SPEECH_TIMEOUT_MS = 30_000
const HELLO = 'Hello.\nI am Gutsy Bear.'
// Requests a person sent, as opposed to timers, other sessions and plugins.
const FROM_PERSON = ['composer', 'bridge', 'sdk', 'unclassified']

const bubble = atom({ plugin: 'gutsy-bear', key: 'bubble' } as const, null)
const mouth = atom({ plugin: 'gutsy-bear', key: 'mouth' } as const, {
  id: 0,
  moves: '',
})
const isHidden = atom({ plugin: 'gutsy-bear', key: 'isHidden' } as const, false)
const isQuiet = atom({ plugin: 'gutsy-bear', key: 'isQuiet' } as const, false)
const isBright = atom({ plugin: 'gutsy-bear', key: 'isBright' } as const, false)
const hasVoice = atom({ plugin: 'gutsy-bear', key: 'hasVoice' } as const, false)

const HELP = [
  'Gutsy Bear',
  '  /bear          poke the bear (or just click him)',
  '  /bear off      send him to hibernate',
  '  /bear on       wake him up',
  '  /bear quiet    no comments, unless you poke him or write his name',
  '  /bear chatty   comment on some of your requests',
  '  /bear voice on  say it out loud too (/bear voice off stops)',
  '  /bear bright   lighter colour, for dark backgrounds',
  '  /bear burgundy back to burgundy',
  '  /bear list     every meme he knows',
  'Write "Gutsy" in a message and he answers.',
].join('\n')

const pick = (lines: readonly string[]) =>
  lines[Math.floor(Math.random() * lines.length)] ?? ''

let speech = new AbortController()

// Moves his mouth, from now until the moves run out. No moves closes it.
async function move($: EngineInterface, moves: string) {
  const id = (await read($, mouth)).id + 1
  await update($, mouth, () => ({ id, moves }))

  if (moves !== '') {
    // Forgotten once made, so he never makes them again when redrawn.
    $.clock.after((moves.length + 5) * MOUTH_MS, () => {
      void update($, mouth, now => (now.id === id ? { id, moves: '' } : now))
    })
  }
}

// His own gruff voice, which needs Windows. Resolves to whether it worked.
async function growl($: EngineInterface, text: string, signal: AbortSignal) {
  try {
    const child = $.process.spawn({
      argv: VOICE_COMMAND,
      input: asInput(text),
    })
    // Ending the stream ends the child, and so the sound.
    signal.addEventListener('abort', () => void child.return?.(undefined as never))

    let printed = ''
    let isMoving = false

    for (;;) {
      const piece = await child.next()

      if (piece.done === true) {
        return piece.value?.code === 0
      }

      if (piece.value.stream === 'stdout' && !isMoving && !signal.aborted) {
        printed += piece.value.text
        const moves = MOUTH.exec(printed)?.[1]

        if (moves !== undefined) {
          isMoving = true
          await move($, moves)
        }
      }
    }
  } catch {
    return false
  }
}

// Says a line aloud, cutting off the one before: in his own voice, or else in
// the computer's. Resolves to whether it was heard to the end.
async function speak($: EngineInterface, text: string) {
  speech.abort()
  const mine = new AbortController()
  speech = mine
  $.clock.after(SPEECH_TIMEOUT_MS, () => mine.abort())
  await move($, '')

  if (await growl($, text, mine.signal)) {
    return !mine.signal.aborted
  }

  if (mine.signal.aborted) {
    return false
  }

  try {
    await move($, mouthFor(text))
    await $.audio.speak(text.replace(/\s+/g, ' '), { signal: mine.signal })

    return true
  } catch {
    if (!mine.signal.aborted) {
      await move($, '')
    }

    return false
  }
}

async function say($: EngineInterface, text: string) {
  const before = await read($, bubble)
  const id = (before?.id ?? 0) + 1
  await update($, bubble, () => ({ id, text }))
  $.clock.after(BUBBLE_MS, () => {
    void update($, bubble, now => (now?.id === id ? null : now))
  })

  if (await read($, hasVoice)) {
    // On a timer, so nothing waits for him to finish talking.
    $.clock.after(1, async () => {
      await speak($, text)
    })
  }
}

// What he says, and the Chinook Jargon words that may be in it.
type Remark = { text: string; words: readonly LocalWord[] }

// A ready-made answer to his name.
const answerReadyMade = (): Remark => ({
  text: pick(CALLED),
  words: LOCAL_WORDS,
})

// The first time ever that he uses a word, he says what it is Chinook for.
async function explain($: EngineInterface, { text, words }: Remark) {
  const stored = await $.store.get('explainedWords')
  const known = Array.isArray(stored) ? stored : []
  const fresh = words.filter(one => uses(text, one) && !known.includes(one[0]))

  if (fresh.length === 0) {
    return text
  }

  await $.store.set('explainedWords', [...known, ...fresh.map(one => one[0])])

  return [text, ...fresh.map(translation)].join('\n')
}

// What he has to say about a request: his own remark, else a ready-made line on
// its topic, else nothing. Called by name, he always has an answer. Keys and
// passwords are masked before it is sent.
async function remarkOn(
  $: EngineInterface,
  request: string,
  isCalled: boolean,
): Promise<Remark | null> {
  const word = LOCAL_WORDS[Math.floor(Math.random() * LOCAL_WORDS.length)]
  const hasWord =
    isCalled && word !== undefined && Math.random() < WORD_CHANCE

  try {
    const text = await $.session.redact(request)
    const reply = await $.model.complete({
      model: MODEL,
      system: hasWord ? VOICE + withWord(word) : VOICE,
      prompt: isCalled ? answer(text) : ask(text),
      maxTokens: 120,
      timeoutMs: REMARK_TIMEOUT_MS,
    })

    if (reply.isAnswered) {
      const text = tidy(reply.text) ?? (isCalled ? GENTLE : null)

      return text === null ? null : { text, words: hasWord ? [word] : [] }
    }
  } catch {
    // No model to ask: the ready-made lines below still work.
  }

  if (isCalled) {
    return answerReadyMade()
  }

  const about = TOPICS.find(one => one.words.test(request))?.lines

  return about === undefined ? null : { text: pick(about), words: [] }
}

export const register: Register = on => {
  const told = new Set<string>()
  let lastMeme = ''
  let lastComment = 0
  let errors = 0
  let remarks = 0

  // Every meme comes up once before any repeats, the Christmas ones only in
  // December and the back-to-work ones only in January.
  const nextMeme = (now: number) => {
    const seasonal = { 11: CHRISTMAS, 0: JANUARY }[new Date(now).getMonth()]
    const memes = [...MEMES, ...(seasonal ?? [])]
    if (memes.every(meme => told.has(meme))) {
      told.clear()
    }

    const meme = pick(memes.filter(m => !told.has(m) && m !== lastMeme))
    told.add(meme)
    lastMeme = meme

    return meme
  }

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'bear',
      description: 'Poke Gutsy Bear for a joke',
      argumentHint: '[on|off|chatty|quiet|voice on|voice off|bright|burgundy|list|help]',
      aliases: ['poke'],
      immediate: true,
    })
    const hidden = (await $.store.get('isHidden')) === true
    const quiet = (await $.store.get('isQuiet')) === true
    const bright = (await $.store.get('isBright')) === true
    await update($, isHidden, () => hidden)
    await update($, isQuiet, () => quiet)
    await update($, isBright, () => bright)
    const voice = (await $.store.get('hasVoice')) === true
    await update($, hasVoice, () => voice)
    await update($, bubble, () => null)
    await move($, '')

    return next(e)
  })

  on('command.run', { command: 'bear' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()

    if (word === 'off' || word === 'on') {
      const hidden = word === 'off'
      await $.store.set('isHidden', hidden)
      await update($, isHidden, () => hidden)

      if (hidden) {
        speech.abort()
        await move($, '')
      }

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
          ? 'Gutsy Bear will only talk when poked or called by name.'
          : 'Gutsy Bear will comment on some of your requests.',
      }
    }

    if (/^voice(\s+(on|off))?$/.test(word)) {
      const isOff = word.endsWith('off')
      // He tries his voice first: a computer may have none to lend him.
      const isHeard = !isOff && (await speak($, HELLO))

      if (isOff) {
        speech.abort()
        await move($, '')
      }

      await $.store.set('hasVoice', isHeard)
      await update($, hasVoice, () => isHeard)

      return {
        text: isHeard
          ? 'Gutsy Bear will say his lines out loud. /bear voice off stops him.'
          : isOff
            ? 'Gutsy Bear has stopped talking out loud.'
            : 'Gutsy Bear could not find a voice on this computer.',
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
        text: [...MEMES, ...CHRISTMAS, ...JANUARY].map(
          (meme, i) => `${i + 1}. ${meme.split('\n').join(' / ')}`,
        ).join('\n'),
      }
    }

    if (word !== '' && word !== 'poke') {
      return { text: HELP }
    }

    const meme = nextMeme(await $.clock.now())
    await say($, meme)

    return { text: `Gutsy Bear: ${meme}` }
  })

  on('ui.message', async ($, e, next) => {
    if (e.element !== 'bear') {
      return next(e)
    }

    await say($, nextMeme(await $.clock.now()))

    return {}
  })

  on('prompt.submit', async ($, e, next) => {
    const isTheirs =
      e.command === undefined &&
      e.isMeta !== true &&
      FROM_PERSON.includes(e.origin.kind)
    const isOfChief = asksOfChief(e.text)
    const isCalled = isOfChief || NAME.test(e.text)
    errors = 0

    // A poke typed as a message is his, not the model's: he answers it and
    // nothing is sent on.
    if (isTheirs && POKE.test(e.text) && !(await read($, isHidden))) {
      const meme = nextMeme(await $.clock.now())
      await say($, meme)

      return { drop: `Gutsy Bear: ${meme}` }
    }

    if (isTheirs && !(await read($, isHidden))) {
      const now = await $.clock.now()
      const quiet = await read($, isQuiet)
      const isInTheMood =
        !quiet &&
        e.text.trim().length >= MIN_REQUEST &&
        now - lastComment >= REST_MS &&
        Math.random() < CHANCE

      if (isCalled || isInTheMood) {
        lastComment = now
        remarks += 1
        const mine = remarks
        const request = e.text
        // On a timer, so the request itself never waits for the bear.
        $.clock.after(1, async () => {
          // Quiet means nothing is sent to the model, his name or not.
          // Nor is anything about the Chief left to it.
          const remark = isOfChief
            ? { text: pick(CHIEF_LINES), words: [] }
            : quiet
              ? answerReadyMade()
              : await remarkOn($, request, isCalled)

          // A slow remark gives way to one on a later request.
          if (mine === remarks && remark !== null && !(await read($, isHidden))) {
            await say($, await explain($, remark))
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
    // On the desktop he sits above the prompt instead, drawn in 3D.
    if (e.surface !== 'terminal') {
      return next(e)
    }

    const { maxColumns, floatColumns, floatRows } = e.props
    const hasRoom = floatColumns >= BEAR_COLUMNS && floatRows >= BEAR_ROWS

    if (!hasRoom || (await read($, isHidden))) {
      return next(e)
    }

    const { Box, Client, Text } = $.ui.resolve(e)
    const said = await read($, bubble)
    const lips = await read($, mouth)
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
            props={{ color, mouth: lips }}
            width={BEAR_COLUMNS}
            height={BEAR_ROWS}
          />
        </Box>
      </Box>
    )
  })
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.hasSurvey || (await read($, isHidden))) {
      return next(e)
    }

    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const said = await read($, bubble)
    const color = (await read($, isBright)) ? BRIGHT : BURGUNDY

    return (
      <Box flexDirection="row" justifyContent="flex-end" alignItems="flex-end" columnGap={1}>
        {said !== null && (
          <Box borderStyle="round" borderColor={color} backgroundColor={BURGUNDY} paddingX={1}>
            <Text color="#FFFFFF" wrap="wrap">{said.text}</Text>
          </Box>
        )}
        <Button
          key="figure"
          plain
          label="Poke Gutsy Bear"
          onPress={async () => {
            await say($, nextMeme(await $.clock.now()))
          }}
        >
          <Svg source={FIGURE} alt="Gutsy the Chocolate Bear" width={FIGURE_WIDTH} height={FIGURE_HEIGHT} />
        </Button>
      </Box>
    )
  })
}
