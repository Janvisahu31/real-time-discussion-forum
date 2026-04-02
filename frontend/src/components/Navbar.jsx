import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import RoleBadge from './ui/RoleBadge'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate         = useNavigate()
  const location         = useLocation()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const isActive = (path) => location.pathname === path

  return (
    <nav style={styles.nav}>
      <div style={styles.inner}>

        {/* Logo */}
        <Link to="/" style={styles.logo}>Stacktalk</Link>

        {/* Center links */}
        <div style={styles.links}>
          <Link to="/"           style={{ ...styles.link, ...(isActive('/')           ? styles.activeLink : {}) }}>Home</Link>
          <Link to="/communities" style={{ ...styles.link, ...(isActive('/communities') ? styles.activeLink : {}) }}>Communities</Link>
          <Link to="/threads"    style={{ ...styles.link, ...(isActive('/threads')    ? styles.activeLink : {}) }}>Threads</Link>
        </div>

        {/* Right side */}
        <div style={styles.right}>
          {user && (
            <>
              <RoleBadge role={user.role} />
              <Link to="/profile" style={styles.username}>
                @{user.username}
              </Link>
              <button onClick={handleLogout} style={styles.logoutBtn}>
                Sign out
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

const styles = {
  nav: {
    background: '#fff',
    borderBottom: '1px solid #f0f0f0',
    position: 'sticky',
    top: 0,
    zIndex: 100,
    boxShadow: '0 1px 8px rgba(0,0,0,0.06)',
  },
  inner: {
    maxWidth: '1100px',
    margin: '0 auto',
    padding: '0 1.5rem',
    height: '60px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
  },
  logo: {
    fontSize: '1.3rem',
    fontWeight: '800',
    color: '#5c6ac4',
    textDecoration: 'none',
    letterSpacing: '-0.5px',
  },
  links: {
    display: 'flex',
    gap: '0.25rem',
  },
  link: {
    padding: '0.4rem 0.9rem',
    borderRadius: '8px',
    textDecoration: 'none',
    color: '#555',
    fontWeight: '500',
    fontSize: '0.95rem',
    transition: 'background 0.15s',
  },
  activeLink: {
    background: '#f0f4ff',
    color: '#5c6ac4',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  username: {
    color: '#333',
    textDecoration: 'none',
    fontWeight: '600',
    fontSize: '0.9rem',
  },
  logoutBtn: {
    padding: '0.4rem 0.9rem',
    borderRadius: '8px',
    border: '1px solid #e0e0e0',
    background: 'transparent',
    color: '#666',
    fontWeight: '600',
    fontSize: '0.85rem',
    cursor: 'pointer',
  },
}