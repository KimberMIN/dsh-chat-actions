/**
 * 聊天操作条 · 浏览器半边。
 *
 * 每轮对话结束后，在回复的内置操作行里放三个按钮：仅复制文本 / 带格式复制 / 创建任务分支。
 * 挂到 conversation.chat.assistant-actions（每条定稿助手消息渲染一次），
 * 并隐藏同行里原有的复制与分支按钮，避免重复；评分、用量等其它按钮保持不动。
 */
window.__ModuleLoader__.load({
  id: 'dsh-chat-actions',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const useState = React.useState
    const useRef = React.useRef
    const useCallback = React.useCallback
    const useEffect = React.useEffect

    let Tooltip
    try {
      const primitives = require('@deepseek-ai/dsh-client-ui-primitives')
      Tooltip = primitives ? primitives.Tooltip : undefined
    } catch {
      Tooltip = undefined
    }

    const LABEL_PLAIN = '仅复制文本'
    const LABEL_FORMAT = '带格式复制'
    const LABEL_BRANCH = '点击创建任务分支'

    const STYLE_ID = 'dsh-chat-actions-style'
    const CSS = [
      "[data-turn-tail]:has(.dsh-ca-row) > [data-clock='end']{opacity:1!important}",
      '.dsh-ca-row{display:inline-flex;align-items:center;gap:8px}',
      '.dsh-ca-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:inherit;cursor:pointer;transition:background 80ms ease,color 80ms ease}',
      '.dsh-ca-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(100,120,150,.10));color:var(--dsw-alias-label-secondary,#56606d)}',
      '.dsh-ca-btn:focus-visible{outline:2px solid var(--fg-accent,#4c75b5);outline-offset:1px}',
      '.dsh-ca-btn[data-done]{color:var(--fg-success,#2f8a4c)}',
      '.dsh-ca-btn svg{width:17px;height:17px}',
    ].join('\n')

    function escapeHtml(value) {
      return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
    }

    function inline(value) {
      const codes = []
      let text = escapeHtml(value).replace(/`([^`]+)`/g, (_, code) => {
        codes.push(code)
        return '\u0000' + (codes.length - 1) + '\u0000'
      })
      text = text
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_]+)__/g, '<strong>$1</strong>')
        .replace(/~~([^~]+)~~/g, '<del>$1</del>')
        .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
      text = text.replace(/\u0000(\d+)\u0000/g, (_, index) => '<code>' + escapeHtml(codes[Number(index)]) + '</code>')
      return text
    }

    function splitRow(row) {
      return row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim())
    }

    function renderTable(rows) {
      const head = splitRow(rows[0])
      const body = rows.slice(2).map(splitRow)
      const thead = '<thead><tr>' + head.map(cell => '<th>' + inline(cell) + '</th>').join('') + '</tr></thead>'
      const tbody = body.length === 0 ? '' : '<tbody>' + body.map(cells => '<tr>' + cells.map(cell => '<td>' + inline(cell) + '</td>').join('') + '</tr>').join('') + '</tbody>'
      return '<table>' + thead + tbody + '</table>'
    }

    function mdToHtml(markdown) {
      if (!markdown) return ''
      const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n')
      const out = []
      let index = 0
      while (index < lines.length) {
        const line = lines[index]
        const fence = /^\s*(```+|~~~+)\s*([\w+#.-]*)\s*$/.exec(line)
        if (fence) {
          const marker = fence[1][0]
          const language = fence[2] || ''
          const buffer = []
          index += 1
          const close = new RegExp('^\\s*' + marker + '{3,}\\s*$')
          while (index < lines.length && !close.test(lines[index])) {
            buffer.push(lines[index])
            index += 1
          }
          index += 1
          const className = language ? ' class="language-' + escapeHtml(language) + '"' : ''
          out.push('<pre><code' + className + '>' + escapeHtml(buffer.join('\n')) + '</code></pre>')
          continue
        }
        if (/^\s*$/.test(line)) {
          index += 1
          continue
        }
        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading) {
          const level = heading[1].length
          out.push('<h' + level + '>' + inline(heading[2].trim()) + '</h' + level + '>')
          index += 1
          continue
        }
        if (/^\s*---+\s*$/.test(line) || /^\s*\*\*\*+\s*$/.test(line)) {
          out.push('<hr>')
          index += 1
          continue
        }
        if (line.indexOf('|') !== -1 && index + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1])) {
          const rows = []
          while (index < lines.length && lines[index].indexOf('|') !== -1 && !/^\s*$/.test(lines[index])) {
            rows.push(lines[index])
            index += 1
          }
          out.push(renderTable(rows))
          continue
        }
        if (/^\s*>/.test(line)) {
          const buffer = []
          while (index < lines.length && /^\s*>/.test(lines[index])) {
            buffer.push(lines[index].replace(/^\s*>\s?/, ''))
            index += 1
          }
          out.push('<blockquote>' + mdToHtml(buffer.join('\n')) + '</blockquote>')
          continue
        }
        const bullet = /^(\s*)[-*+]\s+(.*)$/.exec(line)
        const numbered = /^(\s*)\d+[.)]\s+(.*)$/.exec(line)
        if (bullet || numbered) {
          const ordered = numbered !== null
          const pattern = ordered ? /^(\s*)\d+[.)]\s+(.*)$/ : /^(\s*)[-*+]\s+(.*)$/
          const items = []
          let current = null
          while (index < lines.length) {
            const matched = pattern.exec(lines[index])
            if (matched) {
              if (current !== null) items.push(current)
              current = matched[2]
              index += 1
              continue
            }
            if (current !== null && /^\s+\S/.test(lines[index])) {
              current = current + ' ' + lines[index].trim()
              index += 1
              continue
            }
            break
          }
          if (current !== null) items.push(current)
          const tag = ordered ? 'ol' : 'ul'
          out.push('<' + tag + '>' + items.map(item => '<li>' + inline(item) + '</li>').join('') + '</' + tag + '>')
          continue
        }
        const buffer = []
        while (index < lines.length) {
          const candidate = lines[index]
          if (/^\s*$/.test(candidate)) break
          if (/^\s*(#{1,6})\s/.test(candidate)) break
          if (/^\s*(```|~~~)/.test(candidate)) break
          if (/^\s*>/.test(candidate)) break
          if (/^\s*[-*+]\s/.test(candidate)) break
          if (/^\s*\d+[.)]\s/.test(candidate)) break
          buffer.push(candidate)
          index += 1
        }
        const body = buffer.join('\n')
        out.push('<p>' + inline(body).replace(/\n/g, '<br>') + '</p>')
      }
      return out.join('\n')
    }

    function toPlainText(markdown) {
      const html = mdToHtml(markdown)
      if (typeof DOMParser === 'undefined') return markdown
      try {
        const doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html')
        return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
      } catch {
        return markdown
      }
    }

    function legacyCopy(text) {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.top = '-1000px'
      document.body.appendChild(area)
      area.select()
      let ok = false
      try {
        ok = document.execCommand('copy')
      } catch {
        ok = false
      }
      document.body.removeChild(area)
      return ok
    }

    async function writePlain(text) {
      const clipboard = navigator.clipboard
      if (clipboard && typeof clipboard.writeText === 'function') {
        await clipboard.writeText(text)
        return
      }
      if (!legacyCopy(text)) throw new Error('clipboard unavailable')
    }

    async function writeRich(markdown, html) {
      const Ctor = window.ClipboardItem
      const clipboard = navigator.clipboard
      if (Ctor && clipboard && typeof clipboard.write === 'function') {
        try {
          await clipboard.write([new Ctor({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([markdown], { type: 'text/plain' }),
          })])
          return
        } catch {
          // 权限或平台限制时退回纯文本写入
        }
      }
      await writePlain(markdown)
    }

    function Svg(props) {
      return h('svg', {
        viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
      }, props.children)
    }

    function CopyIcon() {
      return h(Svg, null,
        h('rect', { key: 'a', x: 9, y: 9, width: 11, height: 11, rx: 2.5 }),
        h('path', { key: 'b', d: 'M5 15V6.5A2.5 2.5 0 0 1 7.5 4H16' }))
    }

    function MarkdownIcon() {
      return h(Svg, null,
        h('rect', { key: 'a', x: 3.5, y: 4.5, width: 17, height: 15, rx: 3.5 }),
        h('text', {
          key: 'b', x: 12, y: 15.6, textAnchor: 'middle', fontSize: 9.5, fontWeight: 700,
          fill: 'currentColor', stroke: 'none', fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        }, 'M'))
    }

    function BranchIcon() {
      return h(Svg, null,
        h('path', { key: 'a', d: 'M6.2 19.5v-5.8a3.6 3.6 0 0 1 3.6-3.6H16' }),
        h('path', { key: 'b', d: 'M12.6 6.6 16.3 10.1l-3.7 3.5' }),
        h('circle', { key: 'c', cx: 6.2, cy: 4.8, r: 1.7 }))
    }

    function CheckIcon() {
      return h(Svg, null, h('path', { d: 'M4.5 12.6 9.6 17.7 19.8 6.9' }))
    }

    function ActionButton(props) {
      const button = h('button', {
        type: 'button',
        className: 'dsh-ca-btn',
        'aria-label': props.label,
        'data-done': props.done ? '' : undefined,
        ...(Tooltip === undefined ? { title: props.label } : {}),
        onClick: props.onClick,
      }, props.done ? h(CheckIcon) : props.children)
      if (Tooltip === undefined) return button
      return h(Tooltip, { label: props.label, side: 'bottom', portal: true }, button)
    }

    function formatTime(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return ''
      const date = new Date(value)
      const pad = (number) => String(number).padStart(2, '0')
      return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
        + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
    }

    function TurnActions(props) {
      const messageId = props.messageId
      const useChat = props.useChat
      const [done, setDone] = useState('')
      const rowRef = useRef(null)
      const timer = useRef(null)
      const tail = typeof useChat === 'function'
        ? useChat((snapshot) => {
          const turns = snapshot.timeline.turns
          for (const turn of turns.values()) {
            const value = turn.data.get('turn-tail')
            if (value !== undefined && value !== null && value.closing !== null && value.closing !== undefined
              && value.closing.finalNode !== undefined && value.closing.finalNode.messageId === messageId) {
              return value
            }
          }
          return null
        })
        : null
      const markdown = tail !== null && tail !== undefined && tail.closing !== null && tail.closing !== undefined
        ? tail.closing.blocks.filter(block => block.kind === 'text').map(block => block.text).join('')
        : ''

      useEffect(() => {
        const el = rowRef.current
        if (el === null || el.parentElement === null) return undefined
        const row = el.parentElement
        const buttons = Array.from(row.querySelectorAll('button')).filter(button => !el.contains(button))
        const hidden = []
        if (buttons.length > 0) hidden.push(buttons[0])
        if (buttons.length > 1) hidden.push(buttons[buttons.length - 1])
        for (const button of hidden) {
          button.dataset.dshCaHidden = ''
          button.style.display = 'none'
        }
        return () => {
          for (const button of hidden) {
            delete button.dataset.dshCaHidden
            button.style.display = ''
          }
        }
      }, [markdown])

      const flash = useCallback((kind) => {
        setDone(kind)
        if (timer.current !== null) clearTimeout(timer.current)
        timer.current = setTimeout(() => setDone(''), 1500)
      }, [])

      const onPlain = useCallback(async () => {
        try {
          await writePlain(toPlainText(markdown))
          flash('plain')
        } catch {
          flash('')
        }
      }, [markdown, flash])

      const onFormatted = useCallback(async () => {
        try {
          await writeRich(markdown, mdToHtml(markdown))
          flash('rich')
        } catch {
          flash('')
        }
      }, [markdown, flash])

      const onBranch = useCallback(() => {
        if (tail !== null && tail !== undefined && tail.branchUnavailable === true) return
        const seq = tail !== null && tail !== undefined && typeof tail.seq === 'number' ? tail.seq : undefined
        if (typeof seq !== 'number') return
        props.forkAtSeq(props.sessionId, seq)
        flash('branch')
      }, [tail, props.forkAtSeq, props.sessionId, flash])

      if (markdown.trim() === '') return null
      return h('span', { className: 'dsh-ca-row', ref: rowRef },
        h(ActionButton, { label: LABEL_PLAIN, onClick: onPlain, done: done === 'plain' }, h(CopyIcon)),
        h(ActionButton, { label: LABEL_FORMAT, onClick: onFormatted, done: done === 'rich' }, h(MarkdownIcon)),
        h(ActionButton, { label: LABEL_BRANCH, onClick: onBranch, done: done === 'branch' }, h(BranchIcon)))
    }

    return {
      __test: { mdToHtml, toPlainText, formatTime, TurnActions },
      inject: ['slots', 'sessions', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => {
          let style = document.getElementById(STYLE_ID)
          if (style === null) {
            style = document.createElement('style')
            style.id = STYLE_ID
            document.head.appendChild(style)
          }
          style.textContent = CSS
          return () => {
            const current = document.getElementById(STYLE_ID)
            if (current !== null) current.remove()
          }
        }, 'chat-actions: styles')

        const forkAtSeq = (sessionId, seq) => {
          if (typeof sessionId !== 'string' || typeof seq !== 'number') return
          ctx.sessions.fork({ sessionId, atSeq: seq, increaseTitle: true })
            .then((childId) => { ctx.uiWorkspace.openSession(childId) })
            .catch(() => {})
        }

        ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
          name: 'conversation.chat.assistant-actions',
          id: 'chat-actions',
          order: 0,
          locale: 'chat',
          inject: () => ({ forkAtSeq }),
        }, TurnActions))
      },
    }
  },
})