import type { editor } from 'monaco-editor'
import * as monaco from 'monaco-editor'

/**
 * 协同编程管理器
 * 负责 WebSocket 连接、消息处理和编辑器同步
 */
export class CollaborativeEditorManager {
  private ws: WebSocket | null = null
  private editor: editor.IStandaloneCodeEditor | null = null
  private roomId: string
  private userId: number
  private isRemoteChange = false // 防止循环触发
  private isConnected = false
  private reconnectTimer: number | null = null
  private heartbeatTimer: number | null = null
  private debounceTimer: number | null = null
  private remoteCursors: Map<number, string> = new Map() // userId -> decorationId
  private userColors: Map<number, string> = new Map() // userId -> color

  // 回调函数
  private onCodeChangeCallback?: (code: string) => void
  private onUserJoinCallback?: (userId: number, username: string) => void
  private onUserLeaveCallback?: (userId: number) => void
  private onConnectionChangeCallback?: (connected: boolean) => void
  private onJudgeResultCallback?: (result: any) => void

  constructor(roomId: string, userId: number) {
    this.roomId = roomId
    this.userId = userId
  }

  /**
   * 连接 WebSocket
   */
  connect() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('WebSocket already connected')
      return
    }

    // WebSocket 需要通过 URL 参数传递 token
    const token = localStorage.getItem('token')
    const baseUrl = `ws://192.168.192.197:8802/api/ws/code/${this.roomId}/${this.userId}`
    const wsUrl = token ? `${baseUrl}?token=${encodeURIComponent(token)}` : baseUrl

    console.log('Connecting to WebSocket:', wsUrl)

    try {
      this.ws = new WebSocket(wsUrl)

      this.ws.onopen = () => {
        console.log('WebSocket connected')
        this.isConnected = true
        this.onConnectionChangeCallback?.(true)
        this.startHeartbeat()
      }

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          this.handleMessage(message)
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error)
        }
      }

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        this.isConnected = false
        this.onConnectionChangeCallback?.(false)
      }

      this.ws.onclose = () => {
        console.log('WebSocket disconnected')
        this.isConnected = false
        this.onConnectionChangeCallback?.(false)
        this.stopHeartbeat()
        this.scheduleReconnect()
      }
    } catch (error) {
      console.error('Failed to create WebSocket:', error)
      this.isConnected = false
      this.onConnectionChangeCallback?.(false)
    }
  }

  /**
   * 断开连接
   */
  disconnect() {
    this.stopHeartbeat()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.isConnected = false
    this.onConnectionChangeCallback?.(false)
  }

  /**
   * 设置编辑器实例
   */
  setEditor(editor: editor.IStandaloneCodeEditor) {
    this.editor = editor
    this.setupEditorListeners()
  }

  /**
   * 设置编辑器监听器
   */
  private setupEditorListeners() {
    if (!this.editor) return

    // 监听代码变化（防抖处理）
    this.editor.onDidChangeModelContent(() => {
      if (this.isRemoteChange) {
        this.isRemoteChange = false
        return
      }

      // 防抖处理，200-300ms
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer)
      }

      this.debounceTimer = window.setTimeout(() => {
        const code = this.editor?.getValue() || ''
        const position = this.editor?.getPosition()

        this.sendMessage({
          type: 'EDIT',
          code,
          cursor: position ? {
            lineNumber: position.lineNumber,
            column: position.column
          } : null
        })

        // 同步到父组件
        this.onCodeChangeCallback?.(code)
      }, 100)
    })

    // 监听光标变化
    this.editor.onDidChangeCursorPosition(() => {
      if (this.isRemoteChange) return

      const position = this.editor?.getPosition()
      if (position) {
        this.sendMessage({
          type: 'CURSOR',
          cursor: {
            lineNumber: position.lineNumber,
            column: position.column
          }
        })
      }
    })
  }

  /**
   * 处理 WebSocket 消息
   */
  private handleMessage(message: any) {
    switch (message.type) {
      case 'INIT':
        this.handleInit(message)
        break
      case 'EDIT':
        this.handleEdit(message)
        break
      case 'CURSOR':
        this.handleCursor(message)
        break
      case 'USER_JOIN':
        this.handleUserJoin(message)
        break
      case 'USER_LEAVE':
        this.handleUserLeave(message)
        break
      case 'JUDGE_RESULT':
        this.handleJudgeResult(message)
        break
      default:
        console.warn('Unknown message type:', message.type)
    }
  }

  /**
   * 处理 INIT 消息（初始代码）
   */
  private handleInit(message: { code: string }) {
    if (!this.editor) return

    this.isRemoteChange = true
    const currentCode = this.editor.getValue()

    if (currentCode !== message.code) {
      // 使用 executeEdits 而不是 setValue，避免光标跳转
      const model = this.editor.getModel()
      if (model) {
        const fullRange = model.getFullModelRange()
        this.editor.executeEdits('remote-init', [{
          range: fullRange,
          text: message.code
        }])
      }
    }

    // 延迟重置标志，确保编辑器事件处理完成
    setTimeout(() => {
      this.isRemoteChange = false
    }, 0)

    this.onCodeChangeCallback?.(message.code)
  }

  /**
   * 处理 EDIT 消息（代码编辑）
   */
  private handleEdit(message: { code: string; userId?: number }) {
    if (!this.editor || message.userId === this.userId) return

    this.isRemoteChange = true
    const currentCode = this.editor.getValue()

    if (currentCode !== message.code) {
      // 使用 executeEdits 更新，避免光标跳转
      const model = this.editor.getModel()
      if (model) {
        const fullRange = model.getFullModelRange()
        this.editor.executeEdits('remote-edit', [{
          range: fullRange,
          text: message.code
        }])
      }
    }

    // 延迟重置标志，确保编辑器事件处理完成
    setTimeout(() => {
      this.isRemoteChange = false
    }, 0)

    this.onCodeChangeCallback?.(message.code)
  }

  /**
   * 处理 CURSOR 消息（光标位置）
   */
  private handleCursor(message: { cursor: any; userId: number; username?: string }) {
    if (!this.editor || message.userId === this.userId) return

    const { cursor, userId, username } = message
    if (!cursor) return

    // 获取或生成用户颜色
    if (!this.userColors.has(userId)) {
      const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f9ca24', '#6c5ce7', '#a29bfe']
      const colorIndex = userId % colors.length
      this.userColors.set(userId, colors[colorIndex])
    }

    const color = this.userColors.get(userId)!
    const position = new monaco.Position(cursor.lineNumber, cursor.column)

    // 移除旧的光标装饰
    if (this.remoteCursors.has(userId)) {
      const oldDecorationId = this.remoteCursors.get(userId)!
      this.editor.deltaDecorations([oldDecorationId], [])
    }

    // 添加新的光标装饰
    const decorationId = this.editor.deltaDecorations([], [{
      range: new monaco.Range(
        position.lineNumber,
        position.column,
        position.lineNumber,
        position.column + 1
      ),
      options: {
        className: 'remote-cursor',
        stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        hoverMessage: { value: username || `用户 ${userId}` },
        glyphMarginClassName: 'remote-cursor-glyph',
        glyphMarginHoverMessage: { value: username || `用户 ${userId}` }
      }
    }])

    if (decorationId.length > 0) {
      this.remoteCursors.set(userId, decorationId[0])
    }

    // 添加样式（如果还没有）
    this.addCursorStyles(color)
  }

  /**
   * 处理用户加入
   */
  private handleUserJoin(message: { userId: number; username: string }) {
    this.onUserJoinCallback?.(message.userId, message.username)
  }

  /**
   * 处理用户离开
   */
  private handleUserLeave(message: { userId: number }) {
    // 移除该用户的光标装饰
    if (this.remoteCursors.has(message.userId)) {
      const decorationId = this.remoteCursors.get(message.userId)!
      if (this.editor) {
        this.editor.deltaDecorations([decorationId], [])
      }
      this.remoteCursors.delete(message.userId)
    }

    this.onUserLeaveCallback?.(message.userId)
  }

  /**
   * 处理评测结果
   */
  private handleJudgeResult(message: any) {
    this.onJudgeResultCallback?.(message)
  }

  /**
   * 发送消息
   */
  private sendMessage(message: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    }
  }

  /**
   * 启动心跳
   */
  private startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendMessage({ type: 'PING' })
      }
    }, 30000) // 30秒心跳
  }

  /**
   * 停止心跳
   */
  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  /**
   * 计划重连
   */
  private scheduleReconnect() {
    if (this.reconnectTimer) return

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null
      console.log('Attempting to reconnect...')
      this.connect()
    }, 3000) // 3秒后重连
  }

  /**
   * 添加光标样式
   */
  private addCursorStyles(color: string) {
    const styleId = `remote-cursor-style-${color.replace('#', '')}`
    if (document.getElementById(styleId)) return

    const style = document.createElement('style')
    style.id = styleId
    style.textContent = `
      .remote-cursor {
        border-left: 2px solid ${color} !important;
        margin-left: -1px;
        pointer-events: none;
      }
      .remote-cursor-glyph {
        background-color: ${color} !important;
        width: 2px !important;
      }
    `
    document.head.appendChild(style)
  }

  /**
   * 设置回调函数
   */
  onCodeChange(callback: (code: string) => void) {
    this.onCodeChangeCallback = callback
  }

  onUserJoin(callback: (userId: number, username: string) => void) {
    this.onUserJoinCallback = callback
  }

  onUserLeave(callback: (userId: number) => void) {
    this.onUserLeaveCallback = callback
  }

  onConnectionChange(callback: (connected: boolean) => void) {
    this.onConnectionChangeCallback = callback
  }

  onJudgeResult(callback: (result: any) => void) {
    this.onJudgeResultCallback = callback
  }

  /**
   * 获取连接状态
   */
  getConnected(): boolean {
    return this.isConnected
  }
}
