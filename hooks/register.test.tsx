import { expect, mock, test } from 'claude-code/testing'

import { ART } from './bear'
import { MEMES, TOPICS } from './memes'
import { tidy } from './remark'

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

const typed = (args: string) =>
  ({
    command: 'bear',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  }) as const

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

for (const surface of ['terminal', 'desktop'] as const) {
  test(`a click on ${surface} shows a meme, which then fades`, async ($, on) => {
    const clock = mock.clock(on)
    mock.store(on)
    on('command.register', () => ({ value: { command: 'bear' } }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    await $.session.start(START)

    const ui = await $.ui.mount(cell(surface))
    expect(await ui.find({ type: 'Text', text: /pomace/ })).toBe(undefined)

    const seen = new Set<string>()
    for (let i = 0; i < MEMES.length; i += 1) {
      await ui.pointer({ type: 'down', x: 5, y: 3, button: 'left' })
      await ui.pointer({ type: 'up', x: 5, y: 3, button: 'left' })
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

test('he has white eyes and a yellow nose, and the drawing is unchanged', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(cell(surface))
    const texts = await ui.findAll({ type: 'Text', in: 'bear' })
    const painted = (color: string) =>
      texts.filter(t => t.props.color === color).map(t => t.text)
    expect(painted('#FFFFFF')).toEqual(['o', 'o'])
    expect(painted('#E8B008')).toEqual([':::'])
    expect(painted('#800020')).toEqual([...ART])
    await ui.unmount()
  }
})

test('he blinks for 0.2 seconds, every 5 to 10 seconds', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount(cell(surface))
    const eyes = async () =>
      (await ui.findAll({ type: 'Text', in: 'bear' }))
        .filter(t => t.props.color === '#FFFFFF')
        .map(t => t.text)
        .join('')
    const blinks: number[] = []
    for (let ms = 100; ms <= 60_000; ms += 100) {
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
  const ui = await $.ui.mount(cell('desktop', 0))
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
    const ui = await $.ui.mount(cell('desktop', 0, columns))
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
  mock.clock(on)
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
  let ui = await $.ui.mount(cell('desktop'))
  expect(await ui.find({ type: 'Client' })).toBe(undefined)
  await ui.unmount()

  await $.command.run(typed('on'))
  ui = await $.ui.mount(cell('desktop'))
  expect((await ui.find({ type: 'Client' })) === undefined).toBe(false)
  await ui.unmount()

  const list = await $.command.run(typed('list'))
  expect((list.text ?? '').split('\n').length).toBe(MEMES.length)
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
  const ui = await $.ui.mount(cell('desktop'))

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
  const all = [...MEMES, ...TOPICS.flatMap(t => t.lines)]
  expect(new Set(MEMES).size).toBe(MEMES.length)
  for (const line of all) {
    expect(line.length <= 110).toBe(true)
    expect(/[™®]/.test(line)).toBe(false)
    if (/octagon/i.test(line)) expect(/not an octagon/i.test(line)).toBe(true)
  }
  expect(ART.join('\n').includes('(____Gutsy___)')).toBe(true)
})
