import { useState, useEffect } from 'react'
import Layout from '../../components/Layout'
import CommunityCard from '../../components/community/CommunityCard'
import threadApi from '../../api/threadApi'

export default function CommunitiesPage() {
  const [communities, setCommunities] = useState([])
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState('')
  const [creating,    setCreating]    = useState(false)
  const [showForm,    setShowForm]    = useState(false)

  const [formData, setFormData] = useState({
    name: '', description: '', is_private: false
  })

  useEffect(() => { fetchCommunities() }, [])

  const fetchCommunities = async () => {
    try {
      const { data } = await threadApi.get('/api/communities/')
      setCommunities(data)
    } catch {
      setError('Failed to load communities')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreating(true)
    try {
      const { data } = await threadApi.post('/api/communities/', formData)
      setCommunities([data, ...communities])
      setShowForm(false)
      setFormData({ name: '', description: '', is_private: false })
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create community')
    } finally {
      setCreating(false)
    }
  }

  const handleJoin = async (communityId) => {
    try {
      await threadApi.post(`/api/communities/${communityId}/join`)
      setCommunities(communities.map(c =>
        c.id === communityId
          ? { ...c, is_member: true, member_count: c.member_count + 1 }
          : c
      ))
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to join')
    }
  }

  const handleLeave = async (communityId) => {
    try {
      await threadApi.post(`/api/communities/${communityId}/leave`)
      setCommunities(communities.map(c =>
        c.id === communityId
          ? { ...c, is_member: false, member_count: c.member_count - 1 }
          : c
      ))
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to leave')
    }
  }

  return (
    <Layout>
      <div style={styles.container}>

        {/* Header */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>Communities</h1>
            <p style={styles.sub}>Join communities or create your own</p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            style={styles.createBtn}
          >
            {showForm ? 'Cancel' : '+ New community'}
          </button>
        </div>

        {error && <div style={styles.error}>{error}</div>}

        {/* Create form */}
        {showForm && (
          <div style={styles.formCard}>
            <h3 style={styles.formTitle}>Create a community</h3>
            <form onSubmit={handleCreate} style={styles.form}>
              <input
                style={styles.input}
                placeholder="Community name (e.g. django-devs)"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                required
                minLength={3}
              />
              <textarea
                style={{ ...styles.input, minHeight: '80px', resize: 'vertical' }}
                placeholder="What is this community about?"
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
              />
              <label style={styles.checkLabel}>
                <input
                  type="checkbox"
                  checked={formData.is_private}
                  onChange={e => setFormData({ ...formData, is_private: e.target.checked })}
                />
                Private community (invite only)
              </label>
              <button
                type="submit"
                style={{ ...styles.submitBtn, opacity: creating ? 0.7 : 1 }}
                disabled={creating}
              >
                {creating ? 'Creating...' : 'Create community'}
              </button>
            </form>
          </div>
        )}

        {/* Communities grid */}
        {loading && <div style={styles.center}>Loading communities...</div>}

        {!loading && communities.length === 0 && (
          <div style={styles.empty}>
            No communities yet. Create the first one!
          </div>
        )}

        <div style={styles.grid}>
          {communities.map(community => (
            <CommunityCard
              key={community.id}
              community={community}
              onJoin={handleJoin}
              onLeave={handleLeave}
            />
          ))}
        </div>
      </div>
    </Layout>
  )
}

const styles = {
  container: { maxWidth: '900px', margin: '0 auto' },
  header:    { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' },
  title:     { fontSize: '1.75rem', fontWeight: '700', margin: 0 },
  sub:       { color: '#888', marginTop: '0.25rem' },
  createBtn: { padding: '0.6rem 1.25rem', borderRadius: '8px', background: '#5c6ac4', color: '#fff', fontWeight: '600', border: 'none', cursor: 'pointer', fontSize: '0.95rem' },
  error:     { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' },
  formCard:  { background: '#fff', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem', boxShadow: '0 4px 24px rgba(0,0,0,0.06)', border: '1px solid #f0f0f0' },
  formTitle: { fontSize: '1.1rem', fontWeight: '700', marginBottom: '1rem' },
  form:      { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  input:     { padding: '0.7rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.95rem', outline: 'none', fontFamily: 'inherit' },
  checkLabel:{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', color: '#555', cursor: 'pointer' },
  submitBtn: { padding: '0.7rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer', fontSize: '0.95rem' },
  center:    { textAlign: 'center', padding: '2rem', color: '#888' },
  empty:     { textAlign: 'center', padding: '3rem', color: '#888' },
  grid:      { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1rem' },
}