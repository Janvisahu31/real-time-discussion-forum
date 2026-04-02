import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import threadApi from '../../api/threadApi'

export default function MyThreads() {
  const [threads, setThreads] = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState('')
  const navigate = useNavigate()

  useEffect(() => { fetchMyThreads() }, [])

  const fetchMyThreads = async () => {
    try {
      const { data } = await threadApi.get('/api/threads/my/threads')
      setThreads(data)
    } catch {
      setError('Failed to load threads')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (threadId) => {
    if (!window.confirm('Delete this thread?')) return
    try {
      await threadApi.delete(`/api/threads/${threadId}`)
      setThreads(threads.filter(t => t.id !== threadId))
    } catch {
      setError('Failed to delete thread')
    }
  }

  if (loading) return <div style={styles.center}>Loading threads...</div>

  return (
    <div style={styles.wrapper}>

      {error && <div style={styles.error}>{error}</div>}

      {/* Stats */}
      <div style={styles.statsRow}>
        <div style={styles.stat}>
          <span style={styles.statNum}>{threads.length}</span>
          <span style={styles.statLabel}>Threads created</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.statNum}>
            {threads.reduce((sum, t) => sum + t.like_count, 0)}
          </span>
          <span style={styles.statLabel}>Total likes</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.statNum}>
            {threads.reduce((sum, t) => sum + t.comment_count, 0)}
          </span>
          <span style={styles.statLabel}>Total comments</span>
        </div>
      </div>

      {/* Create button */}
      <div style={styles.createRow}>
        <Link to="/threads/create" style={styles.createBtn}>
          + Create new thread
        </Link>
      </div>

      {/* Empty state */}
      {threads.length === 0 && (
        <div style={styles.empty}>
          <div style={styles.emptyIcon}>💬</div>
          <h3 style={styles.emptyTitle}>No threads yet</h3>
          <p style={styles.emptySub}>Start a discussion and share your thoughts.</p>
        </div>
      )}

      {/* Thread list */}
      <div style={styles.list}>
        {threads.map(thread => (
          <div key={thread.id} style={styles.threadRow}>

            <div style={styles.threadMain}>
              <Link to={`/threads/${thread.id}`} style={styles.threadTitle}>
                {thread.title}
              </Link>

              <p style={styles.threadPreview}>
                {thread.content.length > 120
                  ? thread.content.slice(0, 120) + '...'
                  : thread.content
                }
              </p>

              {/* Tags */}
              {thread.tags?.length > 0 && (
                <div style={styles.tags}>
                  {thread.tags.map(tag => (
                    <span key={tag} style={styles.tag}>#{tag}</span>
                  ))}
                </div>
              )}

              {/* Meta */}
              <div style={styles.threadMeta}>
                <span style={styles.metaItem}>
                  ❤️ {thread.like_count}
                </span>
                <span style={styles.metaItem}>
                  💬 {thread.comment_count}
                </span>
                <span style={styles.metaItem}>
                  👁 {thread.view_count}
                </span>
                <span style={styles.metaDate}>
                  {new Date(thread.created_at).toLocaleDateString()}
                </span>
                {thread.community_id && (
                  <span style={styles.communityTag}>Community thread</span>
                )}
              </div>
            </div>

            {/* Actions */}
            <div style={styles.threadActions}>
              <Link
                to={`/threads/${thread.id}`}
                style={styles.viewBtn}
              >
                View
              </Link>
              <button
                onClick={() => handleDelete(thread.id)}
                style={styles.deleteBtn}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const styles = {
  wrapper:       { display: 'flex', flexDirection: 'column', gap: '1rem' },
  center:        { textAlign: 'center', padding: '2rem', color: '#888' },
  error:         { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', fontSize: '0.9rem' },
  statsRow:      { display: 'flex', gap: '1rem' },
  stat:          { flex: 1, background: '#fafafa', borderRadius: '10px', padding: '1rem', border: '1px solid #f0f0f0', textAlign: 'center' },
  statNum:       { display: 'block', fontSize: '1.75rem', fontWeight: '800', color: '#5c6ac4' },
  statLabel:     { fontSize: '0.8rem', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  createRow:     { display: 'flex', justifyContent: 'flex-end' },
  createBtn:     { padding: '0.55rem 1.25rem', borderRadius: '8px', background: '#5c6ac4', color: '#fff', fontWeight: '600', textDecoration: 'none', fontSize: '0.9rem' },
  empty:         { textAlign: 'center', padding: '2.5rem' },
  emptyIcon:     { fontSize: '3rem', marginBottom: '0.75rem' },
  emptyTitle:    { fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' },
  emptySub:      { color: '#888', fontSize: '0.9rem' },
  list:          { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  threadRow: {
    display: 'flex', alignItems: 'flex-start', gap: '1rem',
    padding: '1rem 1.25rem', background: '#fafafa',
    borderRadius: '10px', border: '1px solid #f0f0f0',
  },
  threadMain:    { flex: 1 },
  threadTitle:   { fontWeight: '700', fontSize: '1rem', color: '#1a1a1a', textDecoration: 'none', display: 'block', marginBottom: '0.3rem' },
  threadPreview: { color: '#777', fontSize: '0.88rem', lineHeight: '1.5', marginBottom: '0.5rem' },
  tags:          { display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.5rem' },
  tag:           { background: '#f0f4ff', color: '#5c6ac4', padding: '1px 8px', borderRadius: '20px', fontSize: '0.78rem' },
  threadMeta:    { display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' },
  metaItem:      { fontSize: '0.82rem', color: '#888' },
  metaDate:      { fontSize: '0.78rem', color: '#bbb', marginLeft: 'auto' },
  communityTag:  { background: '#f0f4ff', color: '#5c6ac4', padding: '1px 8px', borderRadius: '20px', fontSize: '0.78rem' },
  threadActions: { display: 'flex', flexDirection: 'column', gap: '0.4rem', flexShrink: 0 },
  viewBtn:       { padding: '0.35rem 0.8rem', borderRadius: '6px', background: '#f0f4ff', color: '#5c6ac4', fontWeight: '600', fontSize: '0.82rem', textDecoration: 'none', textAlign: 'center', border: '1px solid #dde3f8' },
  deleteBtn:     { padding: '0.35rem 0.8rem', borderRadius: '6px', background: '#fff0f0', color: '#c0392b', fontWeight: '600', fontSize: '0.82rem', border: '1px solid #f5c6c6', cursor: 'pointer' },
}