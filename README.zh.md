# dsh-chat-actions

每轮对话结束后，固定在回复末尾展示的三个操作按钮。

## 行为

| 按钮 | 悬停提示 | 动作 |
| --- | --- | --- |
| 复制（文本） | 仅复制文本 | 把本轮最终回复转成纯文本写入剪贴板 |
| 复制（M） | 带格式复制 | 同时写入 text/html 与 Markdown 源文本，粘贴到富文本编辑器保留标题、列表、表格、代码块 |
| 分支 | 点击创建任务分支 | 从本轮末尾派生新会话并打开 |

三个按钮常驻显示，不需要悬停；内置的复制 / 分支行在同一轮内被隐藏，避免出现两套图标。

## 实现

- 挂载点：`conversation.chat.turnTail`（`kind: list`，每轮结束渲染一次，天然满足「每次对话结束后展示」）
- 数据来源：`turn.data.get('turn-tail')` 的 `closing.blocks`，只取 `kind === 'text'` 的块
- 分支：`ctx.sessions.fork({ sessionId, atSeq, increaseTitle: true })` → `ctx.uiWorkspace.openSession(childId)`
- 隐藏内置行：`[data-turn-tail]:has(> .dsh-ca-row) > [data-clock='end'] { display: none }`
  只在本轮真正渲染出操作条时生效，空回复轮次保留原生行。

## 已知取舍

内置行的右端还挂着「本轮用量」面板（设置里 `performanceUsage: detailed` 时显示）。
因为整行被替换，该面板随之内置行一起隐藏；时间戳以 `YYYY-MM-DD HH:mm:ss` 重新渲染。
如需要保留用量面板，可把隐藏规则收窄到只隐藏 `.actions > button`，代价是底部多出一行。

## 生效方式

- 宿主侧：已在 `~/.dsh/profiles/desktop/cordis.patch.yml` 追加 `insert: chat-actions`，
  包由 profile 的 `node_modules/@local/dsh-chat-actions` 符号链接解析；
  profile 配置为 `patchReload: live`，补丁层变更可直接热载。
- 浏览器侧：client 模块表按 HMR 图推送新 bundle；若页面未自动更新，刷新一次渲染进程（`⌘R`）。
- 兜底：完全退出并重开 DSH，启动时必然按补丁层加载。

## 自检

```bash
node --check client.js
node /tmp/ca-test.mjs   # Markdown → HTML / 纯文本
node /tmp/ca-test2.mjs  # 三按钮渲染、分支 seq、空回复返回 null
```
