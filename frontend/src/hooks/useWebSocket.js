import { useEffect, useRef, useCallback } from 'react'

export function useWebSocket(url, onMessage) {
  const ws        = useRef(null)
  const reconnect = useRef(null)

  const connect = useCallback(() => {
    const token = localStorage.getItem('access_token')
    if (!token || !url) return

    const normalizedUrl = url.endsWith('/') ? url : `${url}/`

    const fullUrl = `${normalizedUrl}?token=${token}`
    ws.current = new WebSocket(fullUrl)

    ws.current.onopen = () => {
      console.log('WebSocket connected:', url)
      if (reconnect.current) {
        clearTimeout(reconnect.current)
        reconnect.current = null
      }
    }

    ws.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        onMessage(data)
      } catch (e) {
        console.error('WS parse error:', e)
      }
    }

    ws.current.onclose = () => {
      console.log('WebSocket disconnected — reconnecting in 3s')
      reconnect.current = setTimeout(connect, 3000)
    }

    ws.current.onerror = (err) => {
      console.error('WebSocket error:', err)
      ws.current.close()
    }
  }, [url, onMessage])

  useEffect(() => {
    connect()
    return () => {
      if (reconnect.current) clearTimeout(reconnect.current)
      if (ws.current)        ws.current.close()
    }
  }, [connect])

  const send = useCallback((data) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(data))
    }
  }, [])

  return { send }
}