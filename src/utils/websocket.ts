import { io, Socket } from 'socket.io-client'

export class WebSocketService {
  private socket: Socket | null = null
  private roomId: string = ''

  connect(roomId: string, userId: number) {
    this.roomId = roomId
    this.socket = io(import.meta.env.VITE_WS_BASE_URL || 'http://localhost:8802/api', {
      path: '/ws',
      query: {
        roomId,
        userId
      }
    })

    this.socket.on('connect', () => {
      console.log('WebSocket connected')
    })

    this.socket.on('disconnect', () => {
      console.log('WebSocket disconnected')
    })
  }

  onCodeChange(callback: (data: { code: string; userId: number; cursor: any }) => void) {
    this.socket?.on('code-change', callback)
  }

  onUserJoin(callback: (data: { userId: number; username: string }) => void) {
    this.socket?.on('user-join', callback)
  }

  onUserLeave(callback: (data: { userId: number }) => void) {
    this.socket?.on('user-leave', callback)
  }

  emitCodeChange(code: string, cursor: any) {
    this.socket?.emit('code-change', {
      roomId: this.roomId,
      code,
      cursor
    })
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
  }
}

export const wsService = new WebSocketService()

