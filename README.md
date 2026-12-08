# dsh-chat-actions

Three always-visible actions in the reply action row of DeepSeek Harness.

| Action | Tooltip (zh) | What it does |
| --- | --- | --- |
| Copy text | 仅复制文本 | Writes the reply as plain text (Markdown stripped) |
| Copy formatted | 带格式复制 | Writes `text/html` plus the Markdown source, so headings, lists, tables and code survive a paste into a rich-text editor |
| Branch | 点击创建任务分支 | Forks the session at the end of that turn and opens the child session |

The row is always visible — the built-in row normally only appears on hover or on the newest turn.

## How it works

- Mount point: `conversation.chat.assistant-actions` (one entry per finalized assistant message)
- Data: the component resolves this turn's `turn-tail` data from the chat snapshot by `messageId` via `useChat`, then reads `closing.blocks` (`kind === 'text'`)
- Branch: `ctx.sessions.fork({ sessionId, atSeq, increaseTitle: true })` → `ctx.uiWorkspace.openSession(childId)`
- De-duplication: after mount, the component hides the first and last non-plugin buttons in the row (built-in copy and branch) and restores them on unmount; a CSS rule pins the row's `opacity` to 1 so it stays visible. Rating, context view, memory and usage buttons are untouched.

## Install

```bash
dsh plugin --profile <profile> add github:KimberMIN/dsh-chat-actions
```

## License

MIT