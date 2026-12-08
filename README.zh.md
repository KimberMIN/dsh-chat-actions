# dsh-chat-actions

每轮对话结束后，在回复的操作行里常驻三个按钮。

## 行为

| 按钮 | 悬停提示 | 动作 |
| --- | --- | --- |
| 复制（文本） | 仅复制文本 | 把本轮最终回复转成纯文本写入剪贴板 |
| 复制（M） | 带格式复制 | 同时写入 text/html 与 Markdown 源文本，粘贴到富文本编辑器保留标题、列表、表格、代码块 |
| 分支 | 点击创建任务分支 | 从本轮末尾派生新会话并打开 |

三个按钮常驻显示，不需要悬停（内置行原本只在悬停或最新一轮才显示）。

## 实现

- 挂载点：`conversation.chat.assistant-actions`（每条定稿助手消息渲染一次，天然满足「每次对话结束后展示」）
- 数据：组件用 `useChat` 在快照里按 `messageId` 找到该轮的 `turn-tail` 数据，取 `closing.blocks` 中 `kind === 'text'` 的块
- 分支：`ctx.sessions.fork({ sessionId, atSeq, increaseTitle: true })` → `ctx.uiWorkspace.openSession(childId)`
- 去重：`[data-turn-tail]:has(.dsh-ca-row) > [data-clock='end']` 里隐藏 `> button:first-of-type`（原复制）与 `> button:last-of-type`（原分支），
  同一规则把该行 `opacity` 固定为 1，实现常驻显示。评分、上下文视图、记忆、用量等其它按钮不受影响。

## 安装

```bash
dsh plugin --profile <profile> add github:KimberMIN/dsh-chat-actions
```

手动方式：把仓库软链到 profile 的 `node_modules/dsh-chat-actions`，并在补丁层加：

```yaml
- insert:
    - id: chat-actions
      name: 'dsh-chat-actions'
```

## 许可

MIT
