// Builds gutsy-bear.zip, the Claude Chat version, from the Claude Code mod's jokes.
// Run: node chat/build.mjs [output.zip]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const here = import.meta.dirname
mkdirSync(path.join(here, 'src/assets'), { recursive: true })
const hooks = path.join(here, '..', 'hooks')
const load = name => import(pathToFileURL(path.join(hooks, name)))

const { MEMES, CHRISTMAS, JANUARY, CHIEF_LINES } = await load('memes.ts')
const { LOCAL_WORDS } = await load('remark.ts')
const { FIGURE } = await load('figure.ts')
// Chat prints in a code block, with no colour, so this is the face in text.
const ART = String.raw`
  .--.           .--.
 ( () )_________( () )
  /                 \
 |    (o)     (o)    |
 |      .-----.      |
 |     (  (_)  )     |
  \     '-\_/-'     /
   '._____________.'
`.split('\n').slice(1, -1)
const lines = {
  art: ART,
  jokes: MEMES,
  christmas: CHRISTMAS,
  january: JANUARY,
  words: LOCAL_WORDS,
  chief: CHIEF_LINES,
}

writeFileSync(path.join(here, 'src/assets/lines.json'), JSON.stringify(lines, null, 1))
const { jokes, christmas, january } = lines
const inPage = JSON.stringify({ jokes, christmas, january }).replaceAll('<', '\\u003c')
writeFileSync(
  path.join(here, 'src/assets/gutsy.html'),
  readFileSync(path.join(here, 'live.html'), 'utf8').replace('/*LINES*/null', () => inPage)
    .replace('<!--FIGURE-->', () => FIGURE),
)
const out = path.resolve(process.argv[2] ?? path.join(here, 'gutsy-bear.zip'))
execFileSync('python', ['-c', `
import sys, zipfile
from pathlib import Path
src, out = map(Path, sys.argv[1:])
files = ['SKILL.md', 'scripts/poke.py', 'assets/lines.json', 'assets/gutsy.html']
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in files:
        z.write(src / f, 'gutsy-bear/' + f)
`, path.join(here, 'src'), out])
console.log(`${jokes.length + christmas.length + january.length} jokes -> ${out}`)
