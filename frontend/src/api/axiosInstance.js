import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8001',
})

// ─── Request interceptor ──────────────────────────────────
// Attaches JWT access token to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ─── Response interceptor ─────────────────────────────────
// Handles token expiry automatically
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const original = error.config

    // Token expired — try to refresh
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true

      try {
        const refresh = localStorage.getItem('refresh_token')

        if (!refresh) {
          throw new Error('No refresh token')
        }

        const { data } = await axios.post(
          'http://localhost:8001/api/auth/token/refresh/',
          { refresh }
        )

        localStorage.setItem('access_token', data.access)
        original.headers.Authorization = `Bearer ${data.access}`

        // Retry the original request with new token
        return api(original)

      } catch (refreshError) {
        // Refresh failed — clear storage and redirect to login
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  }
)

export default api