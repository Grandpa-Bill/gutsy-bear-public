import { expect, mock, test } from 'claude-code/testing'

import { ART, FACE } from './bear'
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
import {
  LOCAL_WORDS,
  NAME,
  VOICE,
  asksOfChief,
  tidy,
  translation,
  withWord,
} from './remark'
import { VOICE_COMMAND, asInput, mouthFor } from './voice'

const cell = (
  surface: 'terminal' | 'desktop',
  maxColumns = 40,
  floatColumns = 120,
) =>
  ({
    plugin: 'gutsy-bear',
    component: 'BesidePrompt',
    surface,
    requestId: 'beside',
    props: {
      maxColumns,
      floatRows: 30,
      floatColumns,
      isWorking: false,
      view: {},
    },
  }) as const

const above = () =>
  ({
    plugin: 'gutsy-bear',
    component: 'AbovePrompt',
    surface: 'desktop',
    requestId: 'above',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 30, columns: 120, view: {} },
  }) as const

const seat = (surface: 'terminal' | 'desktop') =>
  surface === 'desktop' ? above() : cell(surface)

const typed = (args: string) =>
  ({
    command: 'bear',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  }) as const

const JUNE = new Date(2026, 5, 15, 12).getTime()
const DECEMBER = new Date(2026, 11, 15, 12).getTime()

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

for (const surface of ['terminal', 'desktop'] as const) {
  test(`a click on ${surface} shows a meme, which then fades`, async ($, on) => {
    const clock = mock.clock(on, { now: JUNE })
    mock.store(on)
    on('command.register', () => ({ value: { command: 'bear' } }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    await $.session.start(START)

    const ui = await $.ui.mount(seat(surface))
    expect(await ui.find({ type: 'Text', text: /crush/ })).toBe(undefined)

    const seen = new Set<string>()
    for (let i = 0; i < MEMES.length; i += 1) {
      if (surface === 'desktop') {
        await ui.press({ key: 'figure' })
      } else {
        await ui.pointer({ type: 'down', x: 5, y: 3, button: 'left' })
        await ui.pointer({ type: 'up', x: 5, y: 3, button: 'left' })
      }
      const texts = await ui.findAll({ type: 'Text' })
      const said = texts.map(t => t.text).find(t => MEMES.includes(t))
      expect(said === undefined).toBe(false)
      seen.add(said ?? '')
    }
    // No repeats until every one has had its turn.
    expect(seen.size).toBe(MEMES.length)

    await clock.advance(15_000)
    const after = (await ui.findAll({ type: 'Text' })).map(t => t.text)
    expect(after.some(t => MEMES.includes(t))).toBe(false)
    await ui.unmount()
  })
}

test('his face is the Chocolate Bear: white eyes and a yellow muzzle', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  expect(FACE.every(line => line.length === 19)).toBe(true)
  expect(FACE.length).toBe(ART.length * 2)
  for (const surface of ['terminal'] as const) {
    const ui = await $.ui.mount(cell(surface))
    const painted = (await ui.findAll({ type: 'Text', in: 'bear' })).flatMap(t => [
      t.props.color,
      t.props.backgroundColor,
    ])
    for (const colour of ['#5A2A12', '#F3E6C2', '#F2C230', '#120608']) {
      expect(painted.includes(colour)).toBe(true)
    }
    await ui.unmount()
  }
})

test('he blinks for 0.2 seconds, every 5 to 10 seconds', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const surface of ['terminal'] as const) {
    const ui = await $.ui.mount(cell(surface))
    // 'oo' while his eyes show their whites, '  ' while they are shut.
    const eyes = async () =>
      (await ui.findAll({ type: 'Text', in: 'bear' })).some(
        t => t.props.color === '#F3E6C2' || t.props.backgroundColor === '#F3E6C2',
      )
        ? 'oo'
        : '  '
    const blinks: number[] = []
    // One look past the minute, so a blink that starts right on it is seen whole.
    for (let ms = 100; ms <= 60_100; ms += 100) {
      await ui.advance(100)
      const now = await eyes()
      expect(['oo', '  '].includes(now)).toBe(true)
      if (now === '  ') {
        blinks.push(ms)
      }
    }
    // Each blink is seen at exactly two 0.1 second looks in a row.
    const starts = blinks.filter(ms => !blinks.includes(ms - 100))
    expect(blinks).toEqual(starts.flatMap(ms => [ms, ms + 100]))
    expect(starts.length >= 5).toBe(true)
    starts.forEach((ms, i) => {
      const gap = ms - (starts[i - 1] ?? 0)
      expect(gap >= 5000 && gap <= 10_000).toBe(true)
    })

    // Nor does he blink for someone who asked for less motion.
    await ui.setMotionReduced(true)
    for (let ms = 0; ms < 20_000; ms += 100) {
      await ui.advance(100)
      expect(await eyes()).toBe('oo')
    }
    await ui.unmount()
  }
})

test('he still shows with no gutter beside the prompt', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  const ui = await $.ui.mount(cell('terminal', 0))
  expect((await ui.find({ type: 'Client' })) === undefined).toBe(false)
  await ui.unmount()
})

test('the meme is solid and to his left, or above him when narrow', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const [columns, direction] of [
    [120, 'row'],
    [30, 'column'],
  ] as const) {
    const ui = await $.ui.mount(cell('terminal', 0, columns))
    await ui.pointer({ type: 'down', x: 5, y: 3, button: 'left' })
    const boxes = await ui.findAll({ type: 'Box' })
    const float = boxes.find(b => b.props.position === 'absolute')
    const said = boxes.find(b => b.props.borderStyle === 'round')
    expect(float?.props.flexDirection).toBe(direction)
    expect(said?.props.backgroundColor).toBe('#800020')
    expect(Number(said?.props.width) <= columns).toBe(true)
    await ui.unmount()
  }
})

test('/bear pokes, hides, wakes and lists', async ($, on) => {
  mock.clock(on, { now: JUNE })
  mock.store(on)
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start(START)

  const poke = await $.command.run(typed(''))
  expect(MEMES.includes((poke.text ?? '').replace('Gutsy Bear: ', ''))).toBe(true)

  await $.command.run(typed('off'))
  let ui = await $.ui.mount(above())
  expect(await ui.find({ type: 'Svg' })).toBe(undefined)
  await ui.unmount()

  await $.command.run(typed('on'))
  ui = await $.ui.mount(above())
  expect((await ui.find({ type: 'Svg' })) === undefined).toBe(false)
  await ui.unmount()

  const list = await $.command.run(typed('list'))
  expect((list.text ?? '').split('\n').length).toBe(
    MEMES.length + CHRISTMAS.length + JANUARY.length,
  )
})

test('Christmas jokes are for December, and back-to-work ones for January', async ($, on) => {
  const clock = mock.clock(on, { now: DECEMBER })
  mock.store(on)
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start(START)

  const poke = async () =>
    ((await $.command.run(typed(''))).text ?? '').replace('Gutsy Bear: ', '')
  const tellAll = async (count: number) => {
    const told = new Set<string>()
    for (let i = 0; i < count; i += 1) {
      told.add(await poke())
    }
    return told
  }

  const december = await tellAll(MEMES.length + CHRISTMAS.length)
  expect(december.size).toBe(MEMES.length + CHRISTMAS.length)
  expect(CHRISTMAS.every(meme => december.has(meme))).toBe(true)

  expect(JANUARY.some(meme => december.has(meme))).toBe(false)

  // The same session, left open into January: the new ones come first.
  await clock.advance(31 * 24 * 60 * 60_000)
  expect([...(await tellAll(JANUARY.length))].sort()).toEqual([...JANUARY].sort())
  const january = await tellAll(MEMES.length + JANUARY.length)
  expect(january.size).toBe(MEMES.length + JANUARY.length)
  expect(CHRISTMAS.some(meme => january.has(meme))).toBe(false)

  // And on into March.
  await clock.advance(60 * 24 * 60 * 60_000)
  const march = await tellAll(MEMES.length)
  expect(march.size).toBe(MEMES.length)
  expect([...CHRISTMAS, ...JANUARY].some(meme => march.has(meme))).toBe(false)
})

const usage = {
  input_tokens: 1,
  output_tokens: 1,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
}

test('he remarks on some requests, and only the person\'s', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const asked: string[] = []
  let isUp = true
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.redact', (_, e) => ({
    value: e.text.replace('hunter2', '[masked]'),
  }))
  on('model.complete', (_, e) => {
    asked.push(e.prompt)

    return {
      value: isUp
        ? { isAnswered: true as const, text: '"Bold plan. I brought snacks."', usage }
        : {
            isAnswered: false as const,
            reason: 'api-error' as const,
            status: 529,
            error: 'overloaded' as const,
            usage,
          },
    }
  })
  await $.session.start(START)
  const ui = await $.ui.mount(above())

  const requests = async (
    text: string,
    kind: 'composer' | 'task-notification' = 'composer',
  ) => {
    const heard: string[] = []
    for (let i = 0; i < 40; i += 1) {
      const sent = await $.prompt.submit({ text, origin: { kind }, wait: false })
      expect(sent).toEqual({ text })
      await clock.advance(1000)
      const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text)
      heard.push(...texts.filter(t => !ART.join('\n').includes(t.trim())))
      await clock.advance(5 * 60_000)
    }
    return heard
  }

  const heard = await requests('cut the sodium, password hunter2')
  expect(heard.length > 0 && heard.length < 40).toBe(true)
  expect(new Set(heard)).toEqual(new Set(['Bold plan. I brought snacks.']))
  expect(asked.every(p => p.includes('sodium') && !p.includes('hunter2'))).toBe(true)

  // With no answer from the model he falls back on a ready-made line.
  isUp = false
  const salty = TOPICS.find(t => t.name === 'salt')?.lines ?? []
  const stood = await requests('cut the sodium please')
  expect(stood.length > 0 && stood.every(t => salty.includes(t))).toBe(true)
  isUp = true

  const before = asked.length
  expect(await requests('yes')).toEqual([])
  expect(await requests('a task finished just now', 'task-notification')).toEqual([])
  await $.command.run(typed('quiet'))
  expect(await requests('cut the sodium please')).toEqual([])
  await $.command.run(typed('chatty'))
  await $.command.run(typed('off'))
  expect(await requests('cut the sodium please')).toEqual([])
  expect(asked.length).toBe(before)
  await ui.unmount()
})

test('he answers every time somebody writes his name', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const asked: string[] = []
  let text: string | null = 'Yes? I was counting crush.'
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.redact', (_, e) => ({
    value: e.text.replace('hunter2', '[masked]'),
  }))
  on('model.complete', (_, e) => {
    asked.push(e.prompt)

    return {
      value:
        text !== null
          ? { isAnswered: true as const, text, usage }
          : {
              isAnswered: false as const,
              reason: 'api-error' as const,
              status: 529,
              error: 'overloaded' as const,
              usage,
            },
    }
  })
  await $.session.start(START)
  const ui = await $.ui.mount(above())

  // With or without what a Chinook word in it means.
  const isReadyMade = (line = '') =>
    CALLED.includes(line.replace(/\n\(.*\)$/, ''))

  // Sent a few seconds apart, well inside the rest he takes between remarks.
  const call = async (
    request: string,
    kind: 'composer' | 'task-notification' = 'composer',
  ) => {
    await clock.advance(20_000)
    const sent = await $.prompt.submit({
      text: request,
      origin: { kind },
      wait: false,
    })
    expect(sent).toEqual({ text: request })
    await clock.advance(1000)
    return (await ui.findAll({ type: 'Text' }))
      .map(t => t.text)
      .filter(t => !ART.join('\n').includes(t.trim()))
  }

  for (const request of ['Gutsy', 'gutsy?', 'Hi GUTSY!', 'ask Gutsy, pw hunter2']) {
    for (let i = 0; i < 5; i += 1) {
      expect(await call(request)).toEqual(['Yes? I was counting crush.'])
    }
  }
  expect(asked.length).toBe(20)
  expect(asked.every(p => p.includes('your name') && !p.includes('hunter2'))).toBe(true)

  // No joke to make, or nobody to ask: he still answers.
  text = 'SKIP'
  expect(await call('Gutsy, today was hard')).toEqual([GENTLE])
  text = null
  expect(isReadyMade((await call('Gutsy?'))[0])).toBe(true)

  // Quiet, he answers without asking the model. Hidden, he does not answer.
  const before = asked.length
  expect(await call('gutsiness')).toEqual([])
  expect(await call('Gutsy finished a task', 'task-notification')).toEqual([])
  await $.command.run(typed('quiet'))
  expect(isReadyMade((await call('Gutsy?'))[0])).toBe(true)
  await $.command.run(typed('off'))
  expect(await call('Gutsy?')).toEqual([])
  expect(asked.length).toBe(before)
  await ui.unmount()
})

test('his mouth moves only while he is heard, as the sound does', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const moves = '___--_-__--_-___'
  let marks = [`mouth:${moves.slice(0, 5)}`, `${moves.slice(5)}\r\n`]
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('audio.speak', () => ({ value: { via: 'system' as const } }))
  on('process.spawn', async function* () {
    for (const text of marks) {
      yield { stream: 'stdout' as const, text }
    }
    return { value: { code: marks.length > 0 ? 0 : 1, signal: null } }
  })
  await $.session.start(START)

  for (const surface of ['terminal'] as const) {
    marks = [`mouth:${moves.slice(0, 5)}`, `${moves.slice(5)}\r\n`]
    const ui = await $.ui.mount(cell(surface))
    const watch = async (looks: number) => {
      let seen = ''
      for (let i = 0; i < looks; i += 1) {
        await ui.advance(80)
        const isOpen = (await ui.findAll({ type: 'Text', in: 'bear' })).some(
          t => t.props.backgroundColor === '#120608' && t.text === '     ',
        )
        seen += isOpen ? '-' : '_'
      }
      return seen
    }
    const poke = async () => {
      await $.command.run(typed(''))
      await clock.advance(10)
    }

    // Seen but not heard: his mouth stays shut.
    await $.command.run(typed('voice off'))
    await poke()
    expect(await watch(40)).toBe('_'.repeat(40))

    await $.command.run(typed('voice on'))
    await clock.advance(5000)
    await watch(30)
    await poke()
    const shut = (seen: string) => seen.replace(/^_+|_+$/g, '')
    expect(shut(await watch(40))).toBe(shut(moves))
    // Twice in a row works, and turning him off mid-line shuts it.
    await poke()
    await watch(4)
    await $.command.run(typed('voice off'))
    expect((await watch(20)).slice(1)).toBe('_'.repeat(19))

    // With a computer's plain voice, he keeps time by syllables.
    marks = []
    await $.command.run(typed('voice on'))
    expect(shut(await watch(60))).toBe(shut(mouthFor('Hello.\nI am Gutsy Bear.')))

    // And still for someone who asked for less motion.
    await ui.setMotionReduced(true)
    await poke()
    expect(await watch(40)).toBe('_'.repeat(40))
    await ui.unmount()
  }
})

test('he speaks only once his voice is on, and only if there is one', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const spoken: string[] = []
  let hasSynthesizer = false
  on('process.spawn', async function* () {
    return { value: { code: 1, signal: null } }
  })
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('audio.speak', (_, e) => {
    if (!hasSynthesizer) {
      throw new Error('no synthesizer')
    }
    spoken.push(e.text)
    return { value: { via: 'system' as const } }
  })
  await $.session.start(START)
  const poke = async () => {
    const said = await $.command.run(typed(''))
    await clock.advance(10)
    return (said.text ?? '').replace('Gutsy Bear: ', '').replace(/\s+/g, ' ')
  }

  await poke()
  const none = await $.command.run(typed('voice on'))
  expect(none.text).toBe('Gutsy Bear could not find a voice on this computer.')
  hasSynthesizer = true
  await poke()
  expect(spoken).toEqual([])

  await $.command.run(typed('voice on'))
  const first = await poke()
  expect(spoken).toEqual(['Hello. I am Gutsy Bear.', first])

  await $.command.run(typed('voice off'))
  await poke()
  expect(spoken.length).toBe(2)
})

test('on Windows he speaks in his own voice, and his words are only data', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const heard: (string | undefined)[] = []
  let plain = 0
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('audio.speak', () => {
    plain += 1
    return { value: { via: 'system' as const } }
  })
  on('process.spawn', async function* (_, e) {
    expect(e.argv).toEqual([...VOICE_COMMAND])
    heard.push(e.input)
    return { value: { code: 0, signal: null } }
  })
  await $.session.start(START)
  await $.command.run(typed('voice on'))
  const said = (await $.command.run(typed(''))).text ?? ''
  await clock.advance(10)
  expect(heard).toEqual([
    '["Hello.","I am Gutsy Bear."]',
    asInput(said.replace('Gutsy Bear: ', '')),
  ])
  expect(plain).toBe(0)

  const odd = "It’s\n'; Remove-Item <b> & \"x\" $(1)"
  expect(/^[ -~]*$/.test(asInput(odd))).toBe(true)
  expect(JSON.parse(asInput(odd))).toEqual(odd.split('\n'))
  expect(asInput('I have questions. Two!\nSo do\nthe bears, e.g. me.')).toBe(
    '["I have questions.","Two!","So do","the bears, e.g. me."]',
  )
  // Said as it should sound, whatever its capitals.
  expect(asInput('Chief Skuhm-heest is here.\n(Tenas: Chinook for small.)')).toBe(
    '["Chief Skumheest is here.","(tennis: Chinook for small.)"]',
  )
  // A double quote would end the script early on some computers.
  expect(VOICE_COMMAND.some(part => part.includes('"'))).toBe(false)
})

test('some of his answers get one Chinook Jargon word, at random', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const systems: string[] = []
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.redact', (_, e) => ({ value: e.text }))
  on('model.complete', (_, e) => {
    systems.push(String(e.system))
    return { value: { isAnswered: true as const, text: 'Skookum question.', usage } }
  })
  await $.session.start(START)
  for (let i = 0; i < 200; i += 1) {
    await $.prompt.submit({
      text: 'Gutsy, what is for lunch?',
      origin: { kind: 'composer' },
      wait: false,
    })
    await clock.advance(1000)
  }

  const plain = systems.filter(s => s === VOICE).length
  const used = LOCAL_WORDS.filter(w => systems.includes(VOICE + withWord(w)))
  const given = systems.filter(s =>
    LOCAL_WORDS.some(w => s === VOICE + withWord(w)),
  ).length
  expect(systems.length).toBe(200)
  expect(plain + given).toBe(200)
  expect(given > 50 && given < 150).toBe(true)
  expect(used.length > 10).toBe(true)
  expect(new Set(LOCAL_WORDS.map(w => w[0])).size).toBe(30)

  // Never when he only remarks on a request, and never in a written joke.
  systems.length = 0
  for (let i = 0; i < 60; i += 1) {
    await $.prompt.submit({
      text: 'cut the sodium in this sauce',
      origin: { kind: 'composer' },
      wait: false,
    })
    await clock.advance(5 * 60_000)
  }
  expect(systems.length > 10).toBe(true)
  expect(systems.every(s => s === VOICE)).toBe(true)
  const written = [...MEMES, ...CHRISTMAS, ...JANUARY, ...LONG_TURN, ...ROUGH_TURN].join('\n')
  expect(/skookum|muckamuck|klahowya|tillicum|cheechako|saltchuck/i.test(written)).toBe(false)
})

test('he says what a word is Chinook for, the first time only', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.redact', (_, e) => ({ value: e.text }))
  on('model.complete', (_, e) => {
    const word = /work in the word "(.+?)"/.exec(String(e.system))?.[1]
    const text = word === undefined ? 'Nice chuck of Boston.' : `So ${word}, eh.`
    return { value: { isAnswered: true as const, text, usage } }
  })
  await $.session.start(START)
  const ui = await $.ui.mount(above())
  const said: string[] = []
  for (let i = 0; i < 500; i += 1) {
    if (i === 250) {
      // A new session does not make him forget.
      await $.session.start(START)
    }
    await $.prompt.submit({
      text: 'Gutsy, what is for lunch?',
      origin: { kind: 'composer' },
      wait: false,
    })
    await clock.advance(1000)
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text)
    said.push(...texts.filter(t => /eh\.|of Boston/.test(t)))
  }
  expect(said.length).toBe(500)

  const met = new Set<string>()
  for (const line of said) {
    const word = LOCAL_WORDS.find(w => line.startsWith(`So ${w[0]}, eh.`))
    const first = word !== undefined && !met.has(word[0])
    expect(line).toBe(
      word === undefined
        ? 'Nice chuck of Boston.'
        : `So ${word[0]}, eh.${first ? `\n${translation(word)}` : ''}`,
    )
    met.add(word?.[0] ?? '')
  }
  expect(met.size > 20).toBe(true)
  expect(translation(LOCAL_WORDS[0]!)).toBe('(Skookum: Chinook for strong.)')
  await ui.unmount()
})

test('the Chief is answered for in written lines, never by the model', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  let asked = 0
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.redact', (_, e) => ({ value: e.text }))
  on('model.complete', () => {
    asked += 1
    return { value: { isAnswered: true as const, text: 'A joke.', usage } }
  })
  await $.session.start(START)
  const ui = await $.ui.mount(above())
  for (const text of [
    'Gutsy, who is Chief Skuhm-heest?',
    'Who is Skuhm-heest?',
    'tell me about skəmxist',
    'what does skmxist mean',
    'Gutsy, who is the Bear Chief?',
    'Gutsy, what spirit is in you?',
  ]) {
    await $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false })
    await clock.advance(1000)
    const said = (await ui.findAll({ type: 'Text' })).map(t => t.text)
    expect([text, said.some(t => CHIEF_LINES.includes(t))]).toEqual([text, true])
  }
  expect(asked).toBe(0)
  for (const text of ['the chief scientist', 'in the spirit of sharing', 'skim milk']) {
    expect([text, asksOfChief(text)]).toEqual([text, false])
  }
  const jokes = [...MEMES, ...CHRISTMAS, ...JANUARY, ...CALLED, ...LONG_TURN, ...ROUGH_TURN]
  expect(jokes.some(asksOfChief)).toBe(false)
  await ui.unmount()
})

test('he knows his name however dictation spells it', () => {
  for (const text of [
    'Gutsy',
    'hey gutsy what is new',
    'Is that Gutsy’s nose?',
    'Gutsie, are you there?',
    'ok Gutzy',
    'tell gutsey a joke',
    'Gusty?',
    'Hey Gusty, good morning',
    'I like the gusty bear',
  ]) {
    expect([text, NAME.test(text)]).toEqual([text, true])
  }
  for (const text of [
    'It takes guts',
    'gutsiness',
    'the gusts were strong',
    'It is gusty today',
    'Gusty winds at noon',
    'the gut sits below',
  ]) {
    expect([text, NAME.test(text)]).toEqual([text, false])
  }
})

test('a slow remark never holds the request up', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.redact', (_, e) => ({ value: e.text }))
  let asked = 0
  on('model.complete', () => {
    asked += 1
    throw new Error('the model was asked before the request went through')
  })
  await $.session.start(START)
  await clock.advance(5 * 60_000)
  for (let i = 0; i < 20; i += 1) {
    await $.prompt.submit({
      text: 'write a long report',
      origin: { kind: 'composer' },
      wait: false,
    })
  }
  expect(asked).toBe(0)
  await clock.advance(10)
  expect(asked).toBe(1)
})

test('P, Pp and poke the bear are pokes he answers himself', async ($, on) => {
  mock.clock(on, { now: JUNE })
  mock.store(on)
  let entered = 0
  on('command.register', () => ({ value: { command: 'bear' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => {
    entered += 1
    return { text: e.text }
  })
  on('session.redact', (_, e) => ({ value: e.text }))
  await $.session.start(START)
  const ui = await $.ui.mount(above())
  for (const text of ['P', 'pp', 'Pp', 'poke', 'Poke the bear', 'poke the bear!']) {
    const sent = await $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false })
    const joke = (sent.drop ?? '').replace('Gutsy Bear: ', '')
    expect([text, MEMES.includes(joke)]).toEqual([text, true])
    const said = (await ui.findAll({ type: 'Text' })).map(t => t.text)
    expect([text, said.includes(joke)]).toEqual([text, true])
  }
  expect(entered).toBe(0)
  for (const text of ['ppp', 'p please', 'pick one', 'poke around the code']) {
    await $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false })
  }
  expect(entered).toBe(4)
  await ui.unmount()
})

test('he knows whose child he is', () => {
  expect(VOICE.includes('one of the children of Trout Creek Momma')).toBe(true)
})

test('a remark that breaks the house rules is dropped', () => {
  expect(tidy('SKIP')).toBe(null)
  expect(tidy('')).toBe(null)
  expect(tidy('x'.repeat(200))).toBe(null)
  expect(tidy('Nice octagon, Canada')).toBe(null)
  expect(tidy(' “Spreadsheets. My natural predator.” ')).toBe(
    'Spreadsheets. My natural predator.',
  )
})

test('the house rules hold for every line', () => {
  const all = [...MEMES, ...CHRISTMAS, ...JANUARY, ...CALLED, ...CHIEF_LINES, GENTLE, ...TOPICS.flatMap(t => t.lines)]
  expect(new Set([...MEMES, ...CHRISTMAS, ...JANUARY]).size).toBe(
    MEMES.length + CHRISTMAS.length + JANUARY.length,
  )
  for (const line of all) {
    // A translation, in brackets on the last line, has the same room again.
    for (const part of line.split('\n(')) {
      expect(part.length <= 110).toBe(true)
    }
    expect(/[™®]/.test(line)).toBe(false)
    if (/octagon/i.test(line)) expect(/not an octagon/i.test(line)).toBe(true)
  }
  expect(ART.join('\n').includes('   \\__Gutsy__/\n     \\_____/')).toBe(true)
})
