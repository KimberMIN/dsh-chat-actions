# dsh-chat-actions

Three always-visible actions under every completed reply in DeepSeek Harness:

| Action | Tooltip | What it does |
| --- | --- | --- |
| Copy | 仅复制文本 / Copy text only | Writes the reply as plain text (Markdown stripped) |
| Copy (M) | 带格式复制 / Copy with formatting | Writes `text/html` plus the Markdown source, so headings, lists, tables and code survive a paste into a rich-text editor |
| Branch | 点击创建任务分支 / Create task branch | Forks the session at the end of that turn and opens the child session |

All three are always visible — no hover required. The built-in copy/branch row is hidden for the same turn so the icons never appear twice.

## How it works

- Mount point: `conversation.chat.turnTail` (a `list` slot, rendered once per completed turn)
- Data: `turn.data.get('turn-tail').closing.blocks` (only `kind === 'text'` blocks)
- Branch: `ctx.sessions.fork({ sessionId, atSeq, increaseTitle: true })` → `ctx.uiWorkspace.openSession(childId)`
- De-duplication: `[data-turn-tail]:has(> .dsh-ca-row) > [data-clock='end'] { display: none }` — only applied when the plugin's own row actually renders.

## Install

```bash
dsh plugin add https://github.com/KimberMIN/dsh-chat-actions
```

Or link it into a profile manually:

```bash
ln -s "$PWD" ~/.dsh/profiles/<profile>/node_modules/@local/dsh-chat-actions
```

and add to the profile patch layer:

```yaml
- insert:
    - id: chat-actions
      name: '@local/dsh-chat-actions'
```

## Known trade-off

The built-in row also hosts the "turn usage" pill (`performanceUsage: detailed`). Replacing the row hides it; the timestamp is re-rendered as `YYYY-MM-DD HH:mm:ss`. Narrow the hiding rule to `.actions > button` if you want the pill back at the cost of an extra row.

## License

MIT
