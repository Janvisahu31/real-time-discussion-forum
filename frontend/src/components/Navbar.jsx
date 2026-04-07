import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import RoleBadge from './ui/RoleBadge'
import NotificationBell from './NotificationBell'
import { useUserProfiles } from '../hooks/useUserProfiles'
import UserAvatar from './ui/UserAvatar'
import RoleGuard from './RoleGuard'


export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate         = useNavigate()
  const location         = useLocation()
  const [search, setSearch] = useState('')
  const { profiles } = useUserProfiles(user ? [user.id] : [])
  const myProfile = profiles[user?.id]

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleSearch = (e) => {
    e.preventDefault()
    if (!search.trim()) return
    navigate(`/search?q=${encodeURIComponent(search.trim())}`)
    setSearch('')
  }

  const isActive = (path) => location.pathname === path

  return (
    <nav style={styles.nav}>
      <div style={styles.inner}>

        <Link to="/" style={styles.logo}>Stacktalk</Link>

        <form onSubmit={handleSearch} style={styles.searchForm}>
          <input
            style={styles.searchInput}
            placeholder="Search threads, communities, people..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </form>

        <div style={styles.links}>
          <Link to="/threads"     style={{ ...styles.link, ...(isActive('/threads')     ? styles.activeLink : {}) }}>Threads</Link>
          <Link to="/communities" style={{ ...styles.link, ...(isActive('/communities') ? styles.activeLink : {}) }}>Communities</Link>
                        {user?.role === 'moderator' && (
                <Link
                  to="/moderator"
                  style={{ ...styles.link, ...(isActive('/moderator') ? styles.activeLink : {}) }}
                >
                  Mod panel
                </Link>
              )}

              
              {user?.role === 'admin' && (
                <Link
                  to="/profile"
                  style={{ ...styles.link, ...(isActive('/profile') ? styles.activeLink : {}) }}
                >
                  Admin panel
                </Link>
       )}
        </div>

        <div style={styles.right}>
          {user && (
            <>
              <NotificationBell />
              <RoleBadge role={user.role} />
              <Link to="/profile" style={styles.profileLink}>
                <UserAvatar
                  avatar   = {myProfile?.avatar}
                  username = {user?.username}
                  size     = {30}
                />
                <span style={styles.username}>@{user?.username}</span>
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
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '0 1.5rem',
    height: '60px',
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  logo:        { fontSize: '1.3rem', fontWeight: '800', color: '#5c6ac4', textDecoration: 'none', letterSpacing: '-0.5px', flexShrink: 0 },
  searchForm:  { flex: 1, maxWidth: '360px' },
  searchInput: { width: '100%', padding: '0.45rem 1rem', borderRadius: '20px', border: '1.5px solid #e0e0e0', fontSize: '0.9rem', outline: 'none', background: '#f9f9f9', boxSizing: 'border-box' },
  links:       { display: 'flex', gap: '0.25rem' },
  link:        { padding: '0.4rem 0.9rem', borderRadius: '8px', textDecoration: 'none', color: '#555', fontWeight: '500', fontSize: '0.95rem' },
  activeLink:  { background: '#f0f4ff', color: '#5c6ac4' },
  right:       { display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' },
  username:    { color: '#333', textDecoration: 'none', fontWeight: '600', fontSize: '0.9rem' },
  logoutBtn:   { padding: '0.4rem 0.9rem', borderRadius: '8px', border: '1px solid #e0e0e0', background: 'transparent', color: '#666', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer' },
  profileLink: { display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none', color: '#333' },
}