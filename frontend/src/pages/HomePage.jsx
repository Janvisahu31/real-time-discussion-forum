import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Layout from '../components/Layout'
import RoleBadge from '../components/ui/RoleBadge'

export default function HomePage() {
  const { user } = useAuth()

  return (
    <Layout>
      <div style={styles.hero}>
        <h1 style={styles.title}>Welcome to Stacktalk</h1>
        <p style={styles.sub}>
          A place for developers to discuss, share, and learn together.
        </p>

        <div style={styles.userCard}>
          <div style={styles.avatarCircle}>
            {user?.username?.[0]?.toUpperCase()}
          </div>
          <div>
            <div style={styles.username}>@{user?.username}</div>
            <RoleBadge role={user?.role} />
          </div>
        </div>

        <div style={styles.actions}>
          <Link to="/communities" style={styles.primaryBtn}>Browse communities</Link>
          <Link to="/profile"     style={styles.secondaryBtn}>My profile</Link>
        </div>
      </div>
    </Layout>
  )
}

const styles = {
  hero: { maxWidth: '600px', margin: '4rem auto', textAlign: 'center' },
  title: { fontSize: '2.5rem', fontWeight: '800', marginBottom: '0.75rem', color: '#1a1a1a' },
  sub:   { color: '#666', fontSize: '1.1rem', marginBottom: '2rem', lineHeight: '1.6' },
  userCard: {
    display: 'inline-flex', alignItems: 'center', gap: '0.75rem',
    background: '#fff', borderRadius: '12px', padding: '1rem 1.5rem',
    boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
    marginBottom: '2rem', border: '1px solid #f0f0f0',
  },
  avatarCircle: {
    width: '44px', height: '44px', borderRadius: '50%',
    background: '#5c6ac4', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: '700', fontSize: '1.1rem',
  },
  username:     { fontWeight: '700', fontSize: '1rem', marginBottom: '0.3rem' },
  actions:      { display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' },
  primaryBtn:   { padding: '0.75rem 1.75rem', borderRadius: '8px', background: '#5c6ac4', color: '#fff', fontWeight: '700', textDecoration: 'none', fontSize: '1rem' },
  secondaryBtn: { padding: '0.75rem 1.75rem', borderRadius: '8px', background: '#fff', color: '#5c6ac4', fontWeight: '700', textDecoration: 'none', fontSize: '1rem', border: '1.5px solid #5c6ac4' },
}