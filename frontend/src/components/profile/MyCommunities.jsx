import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import threadApi from '../../api/threadApi'

export default function MyCommunities() {
  const [communities, setCommunities] = useState([])
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState('')

  useEffect(() => { fetchMyCommunities() }, [])

  const fetchMyCommunities = async () => {
    try {
      const { data } = await threadApi.get('/api/communities/')
      // Filter only communities where user is a member
      setCommunities(data.filter(c => c.is_member))
    } catch {
      setError('Failed to load communities')
    } finally {
      setLoading(false)
    }
  }

  const handleLeave = async (communityId) => {
    try {
      await threadApi.post(`/api/communities/${communityId}/leave`)
      setCommunities(communities.filter(c => c.id !== communityId))
    } catch (err) {
      setError(err.response?.data?.detail || 'Cannot leave this community')
    }
  }

  if (loading) return <div style={styles.center}>Loading communities...</div>

  return (
    <div style={styles.wrapper}>

      {error && <div style={styles.error}>{error}</div>}

      {/* Stats row */}
      <div style={styles.statsRow}>
        <div style={styles.stat}>
          <span style={styles.statNum}>{communities.length}</span>
          <span style={styles.statLabel}>Communities joined</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.statNum}>
            {communities.filter(c => c.is_moderator).length}
          </span>
          <span style={styles.statLabel}>Moderating</span>
        </div>
      </div>

      {/* Empty state */}
      {communities.length === 0 && (
        <div style={styles.empty}>
          <div style={styles.emptyIcon}>🏘️</div>
          <h3 style={styles.emptyTitle}>No communities yet</h3>
          <p style={styles.emptySub}>
            Join communities to connect with people who share your interests.
          </p>
          <Link to="/communities" style={styles.browseBtn}>
            Browse communities
          </Link>
        </div>
      )}

      {/* Community list */}
      <div style={styles.list}>
        {communities.map(community => (
          <div key={community.id} style={styles.communityRow}>

            {/* Icon + info */}
            <div style={styles.communityIcon}>
              {community.name[0].toUpperCase()}
            </div>

            <div style={styles.communityInfo}>
              <Link to={`/communities/${community.id}`} style={styles.nameLink}>
                {community.name}
              </Link>
              {community.description && (
                <p style={styles.description}>
                  {community.description.length > 80
                    ? community.description.slice(0, 80) + '...'
                    : community.description
                  }
                </p>
              )}
              <div style={styles.meta}>
                <span style={styles.memberCount}>
                  {community.member_count} members
                </span>
              </div>
            </div>

            {/* Role badge + actions */}
            <div style={styles.actions}>
              {community.is_moderator ? (
                <span style={styles.modBadge}>Moderator</span>
              ) : (
                <span style={styles.memberBadge}>Member</span>
              )}

              <div style={styles.btnGroup}>
                <Link
                  to={`/communities/${community.id}`}
                  style={styles.viewBtn}
                >
                  View
                </Link>
                {!community.is_moderator && (
                  <button
                    onClick={() => handleLeave(community.id)}
                    style={styles.leaveBtn}
                  >
                    Leave
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Browse more */}
      {communities.length > 0 && (
        <div style={styles.footer}>
          <Link to="/communities" style={styles.browseLink}>
            Browse all communities →
          </Link>
        </div>
      )}
    </div>
  )
}

const styles = {
  wrapper:       { display: 'flex', flexDirection: 'column', gap: '1rem' },
  center:        { textAlign: 'center', padding: '2rem', color: '#888' },
  error:         { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', fontSize: '0.9rem' },
  statsRow:      { display: 'flex', gap: '1rem', marginBottom: '0.5rem' },
  stat:          { flex: 1, background: '#fafafa', borderRadius: '10px', padding: '1rem', border: '1px solid #f0f0f0', textAlign: 'center' },
  statNum:       { display: 'block', fontSize: '1.75rem', fontWeight: '800', color: '#5c6ac4' },
  statLabel:     { fontSize: '0.8rem', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  empty:         { textAlign: 'center', padding: '2.5rem 1rem' },
  emptyIcon:     { fontSize: '3rem', marginBottom: '0.75rem' },
  emptyTitle:    { fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' },
  emptySub:      { color: '#888', marginBottom: '1.25rem', fontSize: '0.9rem' },
  browseBtn:     { display: 'inline-block', padding: '0.6rem 1.5rem', borderRadius: '8px', background: '#5c6ac4', color: '#fff', fontWeight: '600', textDecoration: 'none', fontSize: '0.9rem' },
  list:          { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  communityRow: {
    display: 'flex', alignItems: 'center', gap: '1rem',
    padding: '1rem', background: '#fafafa',
    borderRadius: '10px', border: '1px solid #f0f0f0',
    flexWrap: 'wrap',
  },
  communityIcon: {
    width: '46px', height: '46px', borderRadius: '10px',
    background: '#5c6ac4', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: '800', fontSize: '1.2rem', flexShrink: 0,
  },
  communityInfo: { flex: 1, minWidth: '140px' },
  nameLink:      { fontWeight: '700', fontSize: '1rem', color: '#1a1a1a', textDecoration: 'none' },
  description:   { color: '#888', fontSize: '0.82rem', margin: '0.2rem 0', lineHeight: '1.4' },
  meta:          { marginTop: '0.25rem' },
  memberCount:   { fontSize: '0.8rem', color: '#aaa' },
  actions:       { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' },
  modBadge:      { background: '#fef3e2', color: '#e67e22', padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600', border: '1px solid #fde0a0' },
  memberBadge:   { background: '#e8f4fd', color: '#2980b9', padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600', border: '1px solid #c0dff5' },
  btnGroup:      { display: 'flex', gap: '0.4rem' },
  viewBtn:       { padding: '0.35rem 0.8rem', borderRadius: '6px', background: '#f0f4ff', color: '#5c6ac4', fontWeight: '600', fontSize: '0.82rem', textDecoration: 'none', border: '1px solid #dde3f8' },
  leaveBtn:      { padding: '0.35rem 0.8rem', borderRadius: '6px', background: '#fff0f0', color: '#c0392b', fontWeight: '600', fontSize: '0.82rem', border: '1px solid #f5c6c6', cursor: 'pointer' },
  footer:        { textAlign: 'center', paddingTop: '0.5rem' },
  browseLink:    { color: '#5c6ac4', fontWeight: '600', fontSize: '0.9rem', textDecoration: 'none' },
}