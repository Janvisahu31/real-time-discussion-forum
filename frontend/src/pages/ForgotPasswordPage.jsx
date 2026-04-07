import { useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axiosInstance'

export default function ForgotPasswordPage() {
  const [email,     setEmail]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error,     setError]     = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await api.post('/api/auth/forgot-password/', { email })
      setSubmitted(true)
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.successIcon}>📬</div>
          <h1 style={styles.title}>Check your email</h1>
          <p style={styles.sub}>
            If an account exists for <strong>{email}</strong>, we've sent
            a password reset link. It expires in 15 minutes.
          </p>
          <p style={styles.hint}>
            Didn't receive it? Check your spam folder or{' '}
            <button
              onClick={() => setSubmitted(false)}
              style={styles.retryBtn}
            >
              try again
            </button>
          </p>
          <Link to="/login" style={styles.backLink}>
            Back to sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>Forgot password?</h1>
        <p style={styles.sub}>
          Enter your email and we'll send you a reset link.
        </p>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <input
            style={styles.input}
            type="email"
            placeholder="Email address"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoFocus
          />
          <button
            type="submit"
            style={{ ...styles.button, opacity: loading ? 0.7 : 1 }}
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Send reset link'}
          </button>
        </form>

        <Link to="/login" style={styles.backLink}>
          Back to sign in
        </Link>
      </div>
    </div>
  )
}

const styles = {
  container:   { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f5f5', padding: '1rem' },
  card:        { background: '#fff', borderRadius: '12px', padding: '2.5rem', width: '100%', maxWidth: '400px', boxShadow: '0 4px 24px rgba(0,0,0,0.08)', textAlign: 'center' },
  successIcon: { fontSize: '3rem', marginBottom: '1rem' },
  title:       { fontSize: '1.75rem', fontWeight: '700', marginBottom: '0.5rem' },
  sub:         { color: '#666', marginBottom: '1.5rem', lineHeight: '1.6' },
  hint:        { color: '#888', fontSize: '0.88rem', marginTop: '1rem' },
  error:       { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem' },
  form:        { display: 'flex', flexDirection: 'column', gap: '0.75rem', textAlign: 'left' },
  input:       { padding: '0.75rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '1rem', outline: 'none' },
  button:      { padding: '0.85rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontSize: '1rem', fontWeight: '600', cursor: 'pointer' },
  retryBtn:    { background: 'none', border: 'none', color: '#5c6ac4', fontWeight: '600', cursor: 'pointer', padding: 0, fontSize: 'inherit' },
  backLink:    { display: 'inline-block', marginTop: '1.25rem', color: '#888', fontSize: '0.9rem', textDecoration: 'none' },
}