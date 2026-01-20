
export interface FetchSSEOptions {
  method?: string
  headers?: Record<string, string>
  body?: any
  onMessage?: (data: string) => void
  onError?: (error: any) => void
  onClose?: () => void
  signal?: AbortSignal
}

export const fetchSSE = (url: string, options: FetchSSEOptions) => {
  const controller = new AbortController()
  const signal = options.signal || controller.signal

  const fetchData = async () => {
    try {
      const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          ...options.headers
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      if (!response.body) {
        throw new Error('Response body is null')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        buffer += chunk

        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() || ''

        for (const block of blocks) {
          const lines = block.split('\n')
          for (const line of lines) {
            if (line.trim().startsWith('data:')) {
              const data = line.trim().substring(5).trim()
              if (data) {
                options.onMessage?.(data)
              }
            }
          }
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        options.onClose?.()
      } else {
        options.onError?.(error)
      }
    }
  }

  fetchData()

  return {
    close: () => controller.abort()
  }
}
