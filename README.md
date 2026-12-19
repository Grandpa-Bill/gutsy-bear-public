# Gutsy Bear

Gutsy Bear is a small ASCII bear who sits beside the message box in Claude Code.
Poke him and he tells you a joke about grapes, sauce, gladiators or bear life.
He also reads over your shoulder and makes a remark about some of your requests.

```
  __        __
 /  \      /  \
(@@@@)____(@@@@)
 \  (o)  (o)  /
  \   :::   /
 /   (_)    \
(____Gutsy___)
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
| Click him, or type `/bear` or `/poke` | A random joke. None repeats until all have had a turn. |
| `/bear off` and `/bear on` | Hibernate and wake up |
| `/bear quiet` and `/bear chatty` | Stop and restart his remarks on your requests. He still answers a poke. |
| `/bear bright` and `/bear burgundy` | A lighter colour for dark backgrounds, and back |
| `/bear list` | Every joke he knows |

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
request: no replies, files or folder names. He does this for some requests, at
most once every two minutes, and it counts toward your Claude usage.
`/bear quiet` or `/bear off` stops it.

If he can't reach Claude, he uses a ready-made line instead. Jokes you ask for
with `/bear` appear in the chat, so Claude can read those.

## Add a joke

Edit `hooks/memes.ts`, then run `claude plugin test .` to check it. How he
writes his own remarks is in `hooks/remark.ts`.
