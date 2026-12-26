# Gutsy Bear

Gutsy Bear is a small Chocolate Bear who keeps you company in Claude Code. In the
desktop app his face sits above the message box; in the terminal he sits beside it,
drawn in coloured text cells.
Poke him and he tells you a joke about grapes, sauce, gladiators or bear life.
He also reads over your shoulder and makes a remark about some of your requests.
Write "Gutsy" in a message and he answers.
He is one of Trout Creek Momma's children, so mind your peaches.

```
  _           _
 /@\         /@\
(@@@)_______(@@@)
 \   (o) (o)   /
  \   .:::.   /
  |   :(_):   |
   \__Gutsy__/
     \_____/
```

## Install

**Desktop app:** click **+** next to the prompt box, then **Plugins**, then
**Add marketplace** and enter `Grandpa-Bill/gutsy-bear-public`. Then choose
**Add plugin**.

**Terminal**, at the Claude Code prompt:

```
/plugin install gutsy-bear --marketplace Grandpa-Bill/gutsy-bear-public
```

**Terminal**, from a shell:

```
claude plugin install gutsy-bear --marketplace Grandpa-Bill/gutsy-bear-public
```

Built and tested on Claude Code 2.1.353. If he doesn't appear, update Claude
Code first. In the terminal he needs fullscreen mode (`/tui fullscreen`).

## Use

| Do this | What happens |
| --- | --- |
| Click him, type `/bear` or `/poke`, or send a message of just `P`, `Pp` or "poke the bear" | A random joke. None repeats until all have had a turn. The Christmas ones come up only in December, and the back-to-work ones only in January. |
| Write or dictate "Gutsy" anywhere in a message | He answers, every time. Claude still gets your message as usual. |
| `/bear off` and `/bear on` | Hibernate and wake up |
| `/bear quiet` and `/bear chatty` | Stop and restart his remarks on your requests. He still answers a poke, and his name with a ready-made line. |
| `/bear voice on` and `/bear voice off` | Say his lines out loud too. On Windows he has a gruff voice of his own; elsewhere he borrows the computer's. In the terminal his mouth moves as he talks. Off to start with. |
| `/bear bright` and `/bear burgundy` | A lighter colour for his speech bubble outline, and back |
| `/bear list` | Every joke he knows |

## Use him in Claude Chat

Chat can't run the Claude Code version, so there is a smaller one for it.

1. Download [gutsy-bear.zip](https://github.com/Grandpa-Bill/gutsy-bear-public/raw/main/chat/gutsy-bear.zip).
   Don't unzip it.
2. In Claude, open **Settings**, then **Capabilities**, and turn on code
   execution. It may be called "Create and edit files".
3. Open **Customize**, then **Skills**. Click **+**, then **Create skill**, then
   **Upload a skill**, and choose the zip. Menu names may differ a little.

Then start a new chat and say "poke the bear" (or just "p"), ask Gutsy something by name, or
say "live bear" for his chocolate face, which you can click. In Chat he appears only
when called, and he has no voice. To get new jokes, download the zip again and
upload it.

## Turn him off or remove him

To hide him, type `/bear off`. He stays off in new sessions until you type
`/bear on`. Other sessions that are already open keep him until you restart them.

To uninstall him:

**Desktop app:** click **+** next to the prompt box, then **Plugins**, then
**Manage plugins**, and uninstall Gutsy Bear there. You can also get there from
**Customize** or **Plugins** in the sidebar.

**Terminal**, from a shell:

```
claude plugin uninstall gutsy-bear@gutsy-bear-public
```

To remove his marketplace as well:

```
claude plugin marketplace remove gutsy-bear-public
```

## Privacy

His poke jokes are written ahead of time and chosen on your computer.

For his remarks, he sends the start of your request (up to 1,500 characters) to
Claude's small Haiku model through the Claude account you're already signed in
to. He first masks any passwords and keys he recognizes. He sends only that
request: no replies, files or folder names. He does this whenever a message
has "Gutsy" in it, and otherwise for some requests, at most once every two
minutes. It counts toward your Claude usage.
`/bear quiet` or `/bear off` stops it.

When his voice is on, your computer makes the sound itself. Nothing is sent
anywhere or saved.

If he can't reach Claude, he uses a ready-made line instead. Jokes you ask for
with `/bear` appear in the chat, so Claude can read those.

## Some of his words

Skookum, muckamuck, tyee, chuck: when you talk to him by name, he
sometimes reaches for a word of Chinook Jargon, also called Chinuk Wawa. It was
the trade language of the Columbia River and much of the Pacific Northwest, and
some of it is still heard in British Columbia. The first time he uses each word,
he adds what it means. The words he knows, and what they
mean, are in `hooks/remark.ts`.

## Chief Skuhm-heest

Ask Gutsy about his spirit and he names Chief Skuhm-heest. That is a rough guide
to saying skəmxist, the Black Bear, eldest of the Four Food Chiefs in the Syilx
Okanagan story [How Food Was Given](https://learn.syilx.org/how-food-was-given-four-food-chiefs/).
The story belongs to the Syilx people. The link to Gutsy is our own invention and
no part of it, and he never jokes about the Chief.

## Add a joke

Edit `hooks/memes.ts`, then run `claude plugin test .` to check it. How he
writes his own remarks is in `hooks/remark.ts`. To put new jokes in the Chat
version too, run `node chat/build.mjs`.
