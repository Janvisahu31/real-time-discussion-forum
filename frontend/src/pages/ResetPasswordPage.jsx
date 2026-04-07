import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import api from '../api/axiosInstance'

export default function ResetPasswordPage() {
  const [searchParams]                  = useSearchParams()
  const token                           = searchParams.get('token')
  const navigate                        = useNavigate()

  const [tokenValid,  setTokenValid]    = useState(null)  // null = checking
  const [username,    setUsername]      = useState('')
  const [password,    setPassword]      = useState('')
  const [password2,   setPassword2]     = useState('')
  const [loading,     setLoading]       = useState(false)
  const [success,     setSuccess]       = useState(false)
  const [error,       setError]         = useState('')

  // Validate token on page load
  useEffect(() => {
    if (!token) {
      setTokenValid(false)
      return
    }

    const validateToken = async () => {
      try {
        const { data } = await api.get(
          `/api/auth/validate-reset-token/?token=${token}`
        )
        setTokenValid(data.valid)
        setUsername(data.username || '')
      } catch {
        setTokenValid(false)
      }
    }

    validateToken()
  }, [token])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (password !== password2) {
      setError('Passwords do not match')
      return
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }

    setLoading(true)

    try {
      await api.post('/api/auth/reset-password/', {
        token,
        password,
        password2,
      })
      setSuccess(true)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password')
    } finally {
      setLoading(false)
    }
  }

  // Token is being validated
  if (tokenValid === null) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <p style={styles.checking}>Validating reset link...</p>
        </div>
      </div>
    )
  }

  // Token is invalid or expired
  if (tokenValid === false) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.errorIcon}>⚠️</div>
          <h1 style={styles.title}>Link expired</h1>
          <p style={styles.sub}>
            This password reset link is invalid or has expired.
            Reset links are only valid for 15 minutes.
          </p>
          <Link to="/forgot-password" style={styles.button}>
            Request a new link
          </Link>
        </div>
      </div>
    )
  }

  // Password reset successful
  if (success) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.successIcon}>✅</div>
          <h1 style={styles.title}>Password reset!</h1>
          <p style={styles.sub}>
            Your password has been successfully updated.
            You can now sign in with your new password.
          </p>
          <button
            onClick={() => navigate('/login')}
            style={styles.button}
          >
            Sign in
          </button>
        </div>
      </div>
    )
  }

  // Reset form
  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>Reset password</h1>
        {username && (
          <p style={styles.sub}>
            Setting new password for <strong>@{username}</strong>
          </p>
        )}

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label style={styles.label}>New password</label>
            <input
              style={styles.input}
              type="password"
              placeholder="At least 8 characters"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={8}
              autoFocus
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Confirm new password</label>
            <input
              style={styles.input}
              type="password"
              placeholder="Repeat your new password"
              value={password2}
              onChange={e => setPassword2(e.target.value)}
              required
              minLength={8}
            />
          </div>

          {/* Password strength indicator */}
          {password && (
            <div style={styles.strengthBar}>
              <div style={{
                ...styles.strengthFill,
                width: `${Math.min(100, password.length * 8)}%`,
                background: password.length < 8 ? '#e74c3c'
                          : password.length < 12 ? '#f39c12'
                          : '#27ae60',
              }}/>
              <span style={styles.strengthLabel}>
                {password.length < 8  ? 'Too short'
                : password.length < 12 ? 'Fair'
                : 'Strong'}
              </span>
            </div>
          )}

          <button
            type="submit"
            style={{ ...styles.button, opacity: loading ? 0.7 : 1 }}
            disabled={loading}
          >
            {loading ? 'Resetting...' : 'Reset password'}
          </button>
        </form>
      </div>
    </div>
  )
}

const styles = {
  container:     { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f5f5', padding: '1rem' },
  card:          { background: '#fff', borderRadius: '12px', padding: '2.5rem', width: '100%', maxWidth: '400px', boxShadow: '0 4px 24px rgba(0,0,0,0.08)', textAlign: 'center' },
  checking:      { color: '#888', padding: '2rem 0' },
  errorIcon:     { fontSize: '2.5rem', marginBottom: '0.75rem' },
  successIcon:   { fontSize: '2.5rem', marginBottom: '0.75rem' },
  title:         { fontSize: '1.75rem', fontWeight: '700', marginBottom: '0.5rem' },
  sub:           { color: '#666', marginBottom: '1.5rem', lineHeight: '1.6' },
  error:         { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem', textAlign: 'left' },
  form:          { display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'left' },
  field:         { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  label:         { fontSize: '0.8rem', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  input:         { padding: '0.75rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '1rem', outline: 'none' },
  strengthBar:   { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  strengthFill:  { height: '4px', borderRadius: '2px', transition: 'all 0.3s', flex: 1 },
  strengthLabel: { fontSize: '0.78rem', color: '#888', whiteSpace: 'nowrap' },
  button:        { display: 'block', padding: '0.85rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontSize: '1rem', fontWeight: '600', cursor: 'pointer', textDecoration: 'none', textAlign: 'center' },
}