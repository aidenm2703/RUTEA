const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

/**
 * Connects to /api/community/stream over fetch() with Authorization header
 * and dispatches parsed SSE events to handlers in real time.
 */
export function subscribeCommunityStream(token, onEvent) {
  if (!token) return () => {}
  let closed = false
  let controller = null
  let retryTimer = null

  async function connect() {
    if (closed) return
    controller = new AbortController()
    try {
      const response = await fetch(`${API_BASE}/api/community/stream`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
      })
      if (!response.ok || !response.body) {
        throw new Error('SSE unavailable')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (!closed) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let boundary = buffer.indexOf('\n\n')
        while (boundary !== -1) {
          const chunk = buffer.slice(0, boundary)
          buffer = buffer.slice(boundary + 2)
          boundary = buffer.indexOf('\n\n')

          let eventName = 'message'
          const dataLines = []
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim()
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
          }
          if (dataLines.length > 0) {
            try {
              const payload = JSON.parse(dataLines.join('\n'))
              onEvent?.(eventName, payload)
            } catch {
              // ignore malformed SSE payload
            }
          }
        }
      }
    } catch {
      // reconnect below if not closed
    }

    if (!closed) {
      retryTimer = window.setTimeout(connect, 4500)
    }
  }

  connect()

  return () => {
    closed = true
    if (retryTimer) window.clearTimeout(retryTimer)
    try { controller?.abort() } catch { /* ignore */ }
  }
}
