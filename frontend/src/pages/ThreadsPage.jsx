import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import ThreadCard from '../components/threads/ThreadCard'
import threadApi from '../api/threadApi'

export default function ThreadsPage() {
  const [threads, setThreads] = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState('')
  const [tag,     setTag]     = useState('')

  useEffect(() => { fetchThreads() }, [tag])

  const fetchThreads = async () => {
    try {
      setLoading(true)
      const params = tag ? { tag } : {}
      const { data } = await threadApi.get('/api/threads/', { params })
      setThreads(data)
    } catch {
      setError('Failed to load threads')
    } finally {
      setLoading(false)
    }
  }

  const handleLike = async (threadId) => {
    try {
      const { data } = await threadApi.post(`/api/threads/${threadId}/like`)
      setThreads(threads.map(t =>
        t.id === threadId
          ? { ...t, is_liked: data.liked, like_count: data.like_count }
          : t
      ))
    } catch {
      console.error('Failed to like thread')
    }
  }

  return (
    <Layout>
      <div style={styles.container}>

        {/* Header */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>Global threads</h1>
            <p style={styles.sub}>Discussions open to everyone</p>
          </div>
          <Link to="/threads/create" style={styles.createBtn}>
            + New thread
          </Link>
        </div>

        {/* Tag filter */}
        <div style={styles.filterRow}>
          <input
            style={styles.tagInput}
            placeholder="Filter by tag..."
            value={tag}
            onChange={e => setTag(e.target.value)}
          />
          {tag && (
            <button onClick={() => setTag('')} style={styles.clearBtn}>
              Clear
            </button>
          )}
        </div>

        {/* Threads */}
        {loading && <div style={styles.center}>Loading threads...</div>}
        {error   && <div style={styles.error}>{error}</div>}

        {!loading && threads.length === 0 && (
          <div style={styles.empty}>
            <p>No threads yet.</p>
            <Link to="/threads/create" style={styles.createBtn}>
              Create the first thread
            </Link>
          </div>
        )}

        {threads.map(thread => (
          <ThreadCard
            key={thread.id}
            thread={thread}
            onLike={handleLike}
          />
        ))}
      </div>
    </Layout>
  )
}

const styles = {
  container: { maxWidth: '760px', margin: '0 auto' },
  header:    { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' },
  title:     { fontSize: '1.75rem', fontWeight: '700', margin: 0 },
  sub:       { color: '#888', marginTop: '0.25rem' },
  createBtn: { padding: '0.6rem 1.25rem', borderRadius: '8px', background: '#5c6ac4', color: '#fff', fontWeight: '600', textDecoration: 'none', fontSize: '0.95rem', border: 'none', cursor: 'pointer' },
  filterRow: { display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' },
  tagInput:  { flex: 1, padding: '0.6rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.95rem', outline: 'none' },
  clearBtn:  { padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e0e0e0', background: '#fff', cursor: 'pointer', color: '#666' },
  center:    { textAlign: 'center', padding: '2rem', color: '#888' },
  error:     { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px' },
  empty:     { textAlign: 'center', padding: '3rem', color: '#888' },
}