import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { getNotifications, markAsRead, markAllAsRead, deleteNotification } from '../api/notificationApi'
import { useNotifications } from '../context/NotificationContext'

const NOTIFICATION_TYPE_LABELS = {
  reply_to_comment: 'Reply to your comment',
  like_thread: 'Liked your thread',
  like_comment: 'Liked your comment',
  mention: 'Mentioned you',
  new_thread_in_community: 'New thread in your community',
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const { setUnreadCount, fetchUnreadCount } = useNotifications()
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [total, setTotal] = useState(0)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [unreadCount, setLocalUnreadCount] = useState(0)

  // Fetch notifications
  useEffect(() => {
    const fetchNots = async () => {
      setLoading(true)
      try {
        const data = await getNotifications(page, pageSize, unreadOnly)
        setNotifications(data.notifications)
        setTotal(data.total)
        setLocalUnreadCount(data.unread_count)
        setUnreadCount(data.unread_count)
      } catch (error) {
        console.error('Failed to fetch notifications:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchNots()
  }, [page, pageSize, unreadOnly, setUnreadCount])

  const handleMarkAsRead = async (notificationId, isRead) => {
    if (isRead) return // Already read

    try {
      await markAsRead(notificationId)
      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, is_read: true } : n
        )
      )
      setLocalUnreadCount(prev => Math.max(0, prev - 1))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch (error) {
      console.error('Failed to mark as read:', error)
    }
  }

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return

    try {
      await markAllAsRead()
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
      setLocalUnreadCount(0)
      setUnreadCount(0)
    } catch (error) {
      console.error('Failed to mark all as read:', error)
    }
  }

  const handleDelete = async (notificationId) => {
    try {
      await deleteNotification(notificationId)
      const notification = notifications.find(n => n.id === notificationId)
      setNotifications(prev => prev.filter(n => n.id !== notificationId))
      setTotal(prev => prev - 1)
      if (!notification?.is_read) {
        setLocalUnreadCount(prev => Math.max(0, prev - 1))
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
    } catch (error) {
      console.error('Failed to delete notification:', error)
    }
  }

  const handleNotificationClick = (notification) => {
    if (!notification.is_read) {
      handleMarkAsRead(notification.id, false)
    }

    // Navigate to the target thread/comment
    const fragment = notification.target_type === 'comment' ? `#${notification.target_id}` : ''
    navigate(`/threads/${notification.target_id}${fragment}`)
  }

  const getNotificationTypeLabel = (type) => {
    return NOTIFICATION_TYPE_LABELS[type] || type
  }

  const getNotificationIcon = (type) => {
    const icons = {
      reply_to_comment: '💬',
      like_thread: '❤️',
      like_comment: '❤️',
      mention: '@️',
      new_thread_in_community: '📝',
    }
    return icons[type] || '🔔'
  }

  const formatTime = (dateStr) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now - date
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return 'just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`

    return date.toLocaleDateString()
  }

  const totalPages = Math.ceil(total / pageSize)

  return (
    <Layout>
      <div style={styles.container}>
        <div style={styles.header}>
          <div style={styles.titleSection}>
            <h1 style={styles.title}>Notifications</h1>
            <span style={styles.count}>
              {unreadCount > 0 && `${unreadCount} unread`}
              {unreadCount === 0 && total > 0 && 'All read'}
              {total === 0 && 'No notifications'}
            </span>
          </div>

          <div style={styles.controls}>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllAsRead} style={styles.markAllBtn}>
                Mark all as read
              </button>
            )}
            <select
              value={unreadOnly}
              onChange={e => {
                setUnreadOnly(e.target.value === 'true')
                setPage(1)
              }}
              style={styles.filterSelect}
            >
              <option value="false">All notifications</option>
              <option value="true">Unread only</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>🔔</div>
            <p>No notifications yet</p>
          </div>
        ) : (
          <>
            <div style={styles.list}>
              {notifications.map(notification => (
                <div
                  key={notification.id}
                  style={{
                    ...styles.notificationItem,
                    ...(notification.is_read ? styles.notificationItemRead : styles.notificationItemUnread),
                  }}
                >
                  <div style={styles.notificationContent}>
                    <div
                      style={styles.clickableArea}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <span style={styles.icon}>
                        {getNotificationIcon(notification.notification_type)}
                      </span>
                      <div style={styles.textContent}>
                        <p style={styles.message}>
                          <strong>{notification.actor_name}</strong>{' '}
                          {getNotificationTypeLabel(notification.notification_type)}
                        </p>
                        <time style={styles.time}>
                          {formatTime(notification.created_at)}
                        </time>
                      </div>
                    </div>

                    <div style={styles.actions}>
                      {!notification.is_read && (
                        <button
                          onClick={() => handleMarkAsRead(notification.id, false)}
                          style={styles.readBtn}
                          title="Mark as read"
                        >
                          ✓
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(notification.id)}
                        style={styles.deleteBtn}
                        title="Delete"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {totalPages > 1 && (
              <div style={styles.pagination}>
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  style={styles.paginationBtn}
                >
                  ← Previous
                </button>
                <span style={styles.pageInfo}>
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => p + 1)}
                  disabled={page >= totalPages}
                  style={styles.paginationBtn}
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}

const styles = {
  container: {
    maxWidth: '800px',
    margin: '2rem auto',
    padding: '0 1rem',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '2rem',
    gap: '1rem',
  },
  titleSection: {
    flex: 1,
  },
  title: {
    fontSize: '1.8rem',
    fontWeight: '700',
    color: '#333',
    margin: '0 0 0.25rem 0',
  },
  count: {
    fontSize: '0.9rem',
    color: '#999',
  },
  controls: {
    display: 'flex',
    gap: '0.5rem',
  },
  markAllBtn: {
    padding: '0.5rem 1rem',
    borderRadius: '6px',
    border: '1px solid #5c6ac4',
    background: '#5c6ac4',
    color: 'white',
    fontWeight: '600',
    fontSize: '0.85rem',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'background 0.2s',
  },
  filterSelect: {
    padding: '0.5rem 0.75rem',
    borderRadius: '6px',
    border: '1px solid #e0e0e0',
    background: 'white',
    fontSize: '0.85rem',
    cursor: 'pointer',
  },
  loading: {
    textAlign: 'center',
    padding: '2rem',
    color: '#999',
  },
  empty: {
    textAlign: 'center',
    padding: '3rem 2rem',
    background: '#f9f9f9',
    borderRadius: '8px',
  },
  emptyIcon: {
    fontSize: '3rem',
    marginBottom: '1rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  notificationItem: {
    padding: '1rem',
    borderRadius: '8px',
    border: '1px solid #e0e0e0',
    transition: 'all 0.2s',
  },
  notificationItemUnread: {
    background: '#f0f4ff',
    borderLeft: '4px solid #5c6ac4',
  },
  notificationItemRead: {
    background: '#f9f9f9',
  },
  notificationContent: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
  },
  clickableArea: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flex: 1,
    cursor: 'pointer',
  },
  icon: {
    fontSize: '1.5rem',
    flexShrink: 0,
  },
  textContent: {
    flex: 1,
    minWidth: 0,
  },
  message: {
    margin: '0 0 0.25rem 0',
    fontSize: '0.95rem',
    color: '#333',
    wordBreak: 'break-word',
  },
  time: {
    fontSize: '0.8rem',
    color: '#999',
  },
  actions: {
    display: 'flex',
    gap: '0.5rem',
  },
  readBtn: {
    padding: '0.4rem 0.6rem',
    borderRadius: '4px',
    border: '1px solid #ccc',
    background: 'white',
    color: '#666',
    fontSize: '0.85rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  deleteBtn: {
    padding: '0.4rem 0.6rem',
    borderRadius: '4px',
    border: '1px solid #e0e0e0',
    background: 'white',
    color: '#999',
    fontSize: '0.85rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  pagination: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '1rem',
    marginTop: '2rem',
    paddingTop: '1rem',
    borderTop: '1px solid #e0e0e0',
  },
  paginationBtn: {
    padding: '0.5rem 1rem',
    borderRadius: '6px',
    border: '1px solid #e0e0e0',
    background: 'white',
    color: '#666',
    fontWeight: '600',
    fontSize: '0.85rem',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  pageInfo: {
    fontSize: '0.85rem',
    color: '#999',
  },
}
