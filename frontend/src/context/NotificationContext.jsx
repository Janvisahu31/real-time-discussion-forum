import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useAuth } from './AuthContext'
import { useWebSocket } from '../hooks/useWebSocket'
import { getUnreadCount } from '../api/notificationApi'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { user }                          = useAuth()
  const [unreadCount, setUnreadCount]     = useState(0)

  // Fetch count on login
  useEffect(() => {
    if (user) fetchUnreadCount()
    else      setUnreadCount(0)
  }, [user])

  const fetchUnreadCount = async () => {
    try {
      const count = await getUnreadCount()
      setUnreadCount(count)
    } catch {
      console.error('Failed to fetch unread count')
    }
  }


  const handleWsMessage = useCallback((data) => {
    if (data.type === 'notification') {
      setUnreadCount(prev => prev + 1)
    }
  }, [])

  useWebSocket(
   user ? 'ws://localhost:8003/ws/notifications' : null,handleWsMessage
  )

  return (
    <NotificationContext.Provider value={{ unreadCount, setUnreadCount, fetchUnreadCount }}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotifications must be used inside NotificationProvider')
  }
  return context
}