import { useState, useEffect } from 'react'
import RoleBadge from '../ui/RoleBadge'
import api from '../../api/axiosInstance'

export default function AdminPanel() {
  const [users,   setUsers]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState('')
  const [search,  setSearch]  = useState('')

  useEffect(() => { fetchUsers() }, [])

  const fetchUsers = async () => {
    try {
      const { data } = await api.get('/api/users/')
      setUsers(data)
    } catch {
      setError('Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  const handleRoleChange = async (userId, newRole) => {
    try {
      await api.patch(`/api/users/${userId}/role/`, { role: newRole })
      setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u))
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update role')
    }
  }

  const handleStatusToggle = async (userId, currentStatus) => {
    try {
      await api.patch(`/api/users/${userId}/status/`, { is_active: !currentStatus })
      setUsers(users.map(u => u.id === userId ? { ...u, is_active: !currentStatus } : u))
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update status')
    }
  }

  const filtered = users.filter(u =>
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading users...</div>

  return (
    <div style={styles.wrapper}>
      <div style={styles.topBar}>
        <div>
          <h3 style={styles.heading}>User management</h3>
          <p style={styles.sub}>{users.length} total users on platform</p>
        </div>
        <input
          style={styles.search}
          placeholder="Search users..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {error && <div style={styles.error}>{error}</div>}

      <div style={styles.list}>
        {filtered.map(u => (
          <div key={u.id} style={styles.userRow}>
            {/* Avatar + info */}
            <div style={styles.userInfo}>
              <div style={styles.avatar}>{u.username[0].toUpperCase()}</div>
              <div>
                <div style={styles.username}>@{u.username}</div>
                <div style={styles.email}>{u.email}</div>
              </div>
            </div>

            {/* Role badge */}
            <RoleBadge role={u.role} />

            {/* Status */}
            <span style={{
              ...styles.statusBadge,
              background: u.is_active ? '#f0fff4' : '#fff0f0',
              color:      u.is_active ? '#27ae60' : '#c0392b',
            }}>
              {u.is_active ? 'Active' : 'Inactive'}
            </span>

            {/* Joined */}
            <span style={styles.joined}>
              {new Date(u.created_at).toLocaleDateString()}
            </span>

            {/* Actions */}
            <div style={styles.actions}>
              <select
                value={u.role}
                onChange={e => handleRoleChange(u.id, e.target.value)}
                style={styles.select}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>

              <button
                onClick={() => handleStatusToggle(u.id, u.is_active)}
                style={{
                  ...styles.actionBtn,
                  background: u.is_active ? '#fff0f0' : '#f0fff4',
                  color:      u.is_active ? '#c0392b' : '#27ae60',
                  border:     u.is_active ? '1px solid #f5c6c6' : '1px solid #a8e6b8',
                }}
              >
                {u.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const styles = {
  wrapper:     { display: 'flex', flexDirection: 'column', gap: '1rem' },
  topBar:      { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' },
  heading:     { fontSize: '1.1rem', fontWeight: '700', margin: 0 },
  sub:         { color: '#888', fontSize: '0.85rem', marginTop: '0.2rem' },
  search:      { padding: '0.6rem 0.9rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.9rem', outline: 'none', minWidth: '220px' },
  error:       { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', fontSize: '0.9rem' },
  list:        { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  userRow: {
    display: 'flex', alignItems: 'center',
    gap: '1rem', padding: '0.9rem 1rem',
    background: '#fff', borderRadius: '10px',
    border: '1px solid #f0f0f0',
    flexWrap: 'wrap',
  },
  userInfo:    { display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '180px' },
  avatar:      { width: '38px', height: '38px', borderRadius: '50%', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.95rem', flexShrink: 0 },
  username:    { fontWeight: '600', fontSize: '0.95rem' },
  email:       { color: '#888', fontSize: '0.82rem' },
  statusBadge: { padding: '3px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600', whiteSpace: 'nowrap' },
  joined:      { color: '#aaa', fontSize: '0.82rem', whiteSpace: 'nowrap' },
  actions:     { display: 'flex', gap: '0.5rem', alignItems: 'center', marginLeft: 'auto' },
  select:      { padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1.5px solid #e0e0e0', fontSize: '0.85rem', cursor: 'pointer', outline: 'none' },
  actionBtn:   { padding: '0.35rem 0.75rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer' },
}