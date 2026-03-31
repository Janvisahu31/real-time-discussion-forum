import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

export default function HomePage() {
  const { user, logout } = useAuth()
  const navigate         = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>Welcome to Stacktalk</h1>
        <p style={styles.subtitle}>
          Logged in as <strong>{user?.username}</strong> · {user?.role}
        </p>
        <p style={styles.info}>Email: {user?.email}</p>
        <button onClick={handleLogout} style={styles.button}>
          Sign out
        </button>
      </div>
    </div>
  )
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    background: '#fff',
    borderRadius: '12px',
    padding: '2.5rem',
    maxWidth: '480px',
    width: '100%',
    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
    textAlign: 'center',
  },
  title: {
    fontSize: '1.75rem',
    fontWeight: '700',
    marginBottom: '0.5rem',
  },
  subtitle: {
    color: '#444',
    marginBottom: '0.5rem',
  },
  info: {
    color: '#888',
    fontSize: '0.9rem',
    marginBottom: '1.5rem',
  },
  button: {
    padding: '0.75rem 1.5rem',
    borderRadius: '8px',
    border: 'none',
    background: '#e74c3c',
    color: '#fff',
    fontSize: '1rem',
    fontWeight: '600',
    cursor: 'pointer',
  },
}