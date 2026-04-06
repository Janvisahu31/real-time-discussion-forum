import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useNotifications } from '../context/NotificationContext'
import notificationApi, { markAsRead, markAllAsRead } from '../api/notificationApi'

const TYPE_ICONS = {
  reply         : '💬',
  comment       : '💬',
  like_thread   : '❤️',
  like_comment  : '❤️',
  mention       : '🏷️',
  community_post: '🏘️',
}

export default function NotificationBell() {
  const navigate                                    = useNavigate()
  const { unreadCount, setUnreadCount }             = useNotifications()
  const [notifications, setNotifications]           = useState([])
  const [showDropdown,  setShowDropdown]            = useState(false)
  const dropdownRef                                 = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const fetchNotifications = async () => {
    try {
      const { data } = await notificationApi.get('/api/notifications/', {
        params: { limit: 10 }
      })
      setNotifications(data)
    } catch {
      console.error('Failed to fetch notifications')
    }
  }

  const handleBellClick = async () => {
    const opening = !showDropdown
    setShowDropdown(opening)
    if (opening) await fetchNotifications()
  }

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead()
      setUnreadCount(0)
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    } catch {}
  }

  const handleNotifClick = async (notif) => {
    try {
      await markAsRead(notif.id)
      setNotifications(prev =>
        prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n)
      )
      if (!notif.is_read) {
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
    } catch {}

    if (notif.thread_id)    navigate(`/threads/${notif.thread_id}`)
    else if (notif.community_id) navigate(`/communities/${notif.community_id}`)
    setShowDropdown(false)
  }

  return (
    <div style={styles.wrapper} ref={dropdownRef}>
      <button onClick={handleBellClick} style={styles.bellBtn}>
        🔔
        {unreadCount > 0 && (
          <span style={styles.badge}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <div style={styles.dropdown}>
          <div style={styles.header}>
            <span style={styles.headerTitle}>Notifications</span>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllRead} style={styles.markAllBtn}>
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div style={styles.empty}>No notifications yet</div>
          ) : (
            <div style={styles.list}>
              {notifications.map((notif, i) => (
                <div
                  key={notif.id || i}
                  onClick={() => handleNotifClick(notif)}
                  style={{
                    ...styles.item,
                    background: notif.is_read ? 'transparent' : '#f0f4ff',
                  }}
                >
                  <span style={styles.icon}>
                    {TYPE_ICONS[notif.notif_type || notif.type] || '🔔'}
                  </span>
                  <div style={styles.itemContent}>
                    <p style={styles.message}>{notif.message}</p>
                    <span style={styles.time}>
                      {new Date(notif.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  {!notif.is_read && <div style={styles.dot}/>}
                </div>
              ))}
            </div>
          )}

          <div style={styles.footer}>
            <Link
              to="/notifications"
              onClick={() => setShowDropdown(false)}
              style={styles.viewAll}
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  wrapper:     { position: 'relative' },
  bellBtn:     { background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', position: 'relative', padding: '0.25rem', lineHeight: 1 },
  badge:       { position: 'absolute', top: '-4px', right: '-6px', background: '#e74c3c', color: '#fff', borderRadius: '20px', fontSize: '0.65rem', fontWeight: '800', padding: '1px 5px', minWidth: '16px', textAlign: 'center', lineHeight: '14px' },
  dropdown:    { position: 'absolute', top: '110%', right: 0, width: '340px', background: '#fff', borderRadius: '12px', border: '1px solid #f0f0f0', boxShadow: '0 8px 32px rgba(0,0,0,0.12)', zIndex: 200, overflow: 'hidden' },
  header:      { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1rem', borderBottom: '1px solid #f5f5f5' },
  headerTitle: { fontWeight: '700', fontSize: '0.95rem' },
  markAllBtn:  { background: 'none', border: 'none', color: '#5c6ac4', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer' },
  empty:       { padding: '2rem', textAlign: 'center', color: '#aaa', fontSize: '0.9rem' },
  list:        { maxHeight: '360px', overflowY: 'auto' },
  item:        { display: 'flex', alignItems: 'flex-start', gap: '0.75rem', padding: '0.75rem 1rem', cursor: 'pointer', borderBottom: '1px solid #fafafa' },
  icon:        { fontSize: '1rem', flexShrink: 0, marginTop: '2px' },
  itemContent: { flex: 1, minWidth: 0 },
  message:     { fontSize: '0.85rem', color: '#333', margin: '0 0 0.2rem', lineHeight: '1.4' },
  time:        { fontSize: '0.75rem', color: '#aaa' },
  dot:         { width: '8px', height: '8px', borderRadius: '50%', background: '#5c6ac4', flexShrink: 0, marginTop: '4px' },
  footer:      { padding: '0.75rem 1rem', borderTop: '1px solid #f5f5f5', textAlign: 'center' },
  viewAll:     { color: '#5c6ac4', fontSize: '0.85rem', fontWeight: '600', textDecoration: 'none' },
}