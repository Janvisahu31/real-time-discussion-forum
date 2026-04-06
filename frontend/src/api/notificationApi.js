import axios from 'axios'

const notificationApi = axios.create({
  baseURL: 'http://localhost:8003',
})

notificationApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

notificationApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// ── Named API functions ───────────────────────────────────

export const getNotifications = async (page = 1, pageSize = 20, unreadOnly = false) => {
  const skip = (page - 1) * pageSize
  const { data } = await notificationApi.get('/api/notifications/', {
    params: { skip, limit: pageSize, unread_only: unreadOnly }
  })
  // Backend returns a list — wrap into the shape the page expects
  const countRes = await notificationApi.get('/api/notifications/count')
  return {
    notifications: data,
    total        : countRes.data.total,
    unread_count : countRes.data.unread,
  }
}

export const markAsRead = async (notificationId) => {
  await notificationApi.post(`/api/notifications/${notificationId}/read`)
}

export const markAllAsRead = async () => {
  await notificationApi.post('/api/notifications/read-all')
}

export const deleteNotification = async (notificationId) => {
  await notificationApi.delete(`/api/notifications/${notificationId}`)
}

export const getUnreadCount = async () => {
  const { data } = await notificationApi.get('/api/notifications/count')
  return data.unread
}

export default notificationApi