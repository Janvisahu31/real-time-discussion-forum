import { useState, useEffect } from 'react'
import RoleBadge from '../../components/ui/RoleBadge'
import api from '../../api/axiosInstance'

export default function AdminDashboard() {
  const [users,   setUsers]   = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState('')
  const [filter,  setFilter]  = useState('')

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    try {
      const { data } = await api.get('/api/users/')
      setUsers(data)
    } catch (err) {
      setError('Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  const handleRoleChange = async (userId, newRole) => {
    try {
      await api.patch(`/api/users/${userId}/role/`, { role: newRole })
      // Update local state instantly
      setUsers(users.map(u =>
        u.id === userId ? { ...u, role: newRole } : u
      ))
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update role')
    }
  }

  const handleStatusToggle = async (userId, currentStatus) => {
    try {
      await api.patch(`/api/users/${userId}/status/`, {
        is_active: !currentStatus
      })
      setUsers(users.map(u =>
        u.id === userId ? { ...u, is_active: !currentStatus } : u
      ))
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update status')
    }
  }

  const filtered = users.filter(u =>
    u.username.toLowerCase().includes(filter.toLowerCase()) ||
    u.email.toLowerCase().includes(filter.toLowerCase())
  )

  if (loading) return <div style={styles.center}>Loading users...</div>

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Admin dashboard</h1>
          <p style={styles.subtitle}>{users.length} total users</p>
        </div>
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {/* Search */}
      <input
        style={styles.search}
        placeholder="Search by username or email..."
        value={filter}
        onChange={e => setFilter(e.target.value)}
      />

      {/* User table */}
      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              {['User', 'Email', 'Role', 'Status', 'Joined', 'Actions'].map(h => (
                <th key={h} style={styles.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(u => (
              <tr key={u.id} style={styles.tr}>
                <td style={styles.td}>
                  <div style={styles.userCell}>
                    <div style={styles.userAvatar}>
                      {u.username[0].toUpperCase()}
                    </div>
                    <span style={styles.username}>@{u.username}</span>
                  </div>
                </td>
                <td style={styles.td}>{u.email}</td>
                <td style={styles.td}>
                  <RoleBadge role={u.role} />
                </td>
                <td style={styles.td}>
                  <span style={{
                    ...styles.statusBadge,
                    background: u.is_active ? '#f0fff4' : '#fff0f0',
                    color:      u.is_active ? '#27ae60' : '#c0392b',
                  }}>
                    {u.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td style={styles.td}>
                  {new Date(u.created_at).toLocaleDateString()}
                </td>
                <td style={styles.td}>
                  <div style={styles.actions}>
                    {/* Role selector */}
                    <select
                      value={u.role}
                      onChange={e => handleRoleChange(u.id, e.target.value)}
                      style={styles.select}
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                      <option value="moderator">Moderator</option>
                    </select>

                    {/* Activate / Deactivate */}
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const styles = {
  container:    { padding: '2rem', background: '#f5f5f5', minHeight: '100vh' },
  center:       { padding: '2rem', textAlign: 'center' },
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' },
  title:        { fontSize: '1.75rem', fontWeight: '700' },
  subtitle:     { color: '#888', marginTop: '0.25rem' },
  error:        { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' },
  search:       { width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '1rem', marginBottom: '1.5rem', outline: 'none', boxSizing: 'border-box' },
  tableWrapper: { background: '#fff', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.08)' },
  table:        { width: '100%', borderCollapse: 'collapse' },
  th:           { padding: '1rem', textAlign: 'left', fontSize: '0.8rem', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #f0f0f0' },
  tr:           { borderBottom: '1px solid #f9f9f9' },
  td:           { padding: '1rem', fontSize: '0.95rem', color: '#333' },
  userCell:     { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  userAvatar:   { width: '36px', height: '36px', borderRadius: '50%', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.9rem' },
  username:     { fontWeight: '600' },
  statusBadge:  { padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600' },
  actions:      { display: 'flex', gap: '0.5rem', alignItems: 'center' },
  select:       { padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1.5px solid #e0e0e0', fontSize: '0.85rem', cursor: 'pointer', outline: 'none' },
  actionBtn:    { padding: '0.35rem 0.75rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer' },
}