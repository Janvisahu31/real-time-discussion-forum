import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout'
import threadApi from '../api/threadApi'

export default function CreateThreadPage() {
  const navigate = useNavigate()
  const [searchParams]                = useSearchParams()
  const communityId                   = searchParams.get('community')

  const [formData, setFormData] = useState({
    title  : '',
    content: '',
    tags   : '',
  })
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const payload = {
        title  : formData.title,
        content: formData.content,
        tags   : formData.tags
                  ? formData.tags.split(',').map(t => t.trim()).filter(Boolean)
                  : [],
        community_id: communityId || null,
      }
      const { data } = await threadApi.post('/api/threads/', payload)
      if (communityId) {
        navigate(`/communities/${communityId}`)
      } else {
        navigate(`/threads/${data.id}`)
      }
    } catch (err) {
      const detail = err.response?.data?.detail
      if (Array.isArray(detail)) {
        setError(detail[0]?.msg || 'Validation error')
      } else {
        setError(detail || 'Failed to create thread')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <div style={styles.container}>
        <div style={styles.card}>
          <h1 style={styles.title}>Create a thread</h1>
          <p style={styles.sub}>Start a discussion open to everyone</p>

          {error && <div style={styles.error}>{error}</div>}

          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.field}>
              <label style={styles.label}>Title</label>
              <input
                style={styles.input}
                type="text"
                placeholder="What do you want to discuss?"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
                required
                minLength={5}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Content</label>
              <textarea
                style={{ ...styles.input, minHeight: '160px', resize: 'vertical' }}
                placeholder="Share your thoughts in detail..."
                value={formData.content}
                onChange={e => setFormData({ ...formData, content: e.target.value })}
                required
                minLength={10}
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Tags</label>
              <input
                style={styles.input}
                type="text"
                placeholder="django, python, webdev (comma separated)"
                value={formData.tags}
                onChange={e => setFormData({ ...formData, tags: e.target.value })}
              />
              <span style={styles.hint}>Separate tags with commas</span>
            </div>

            <div style={styles.actions}>
              <button
                type="button"
                onClick={() => navigate('/threads')}
                style={styles.cancelBtn}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }}
                disabled={loading}
              >
                {loading ? 'Creating...' : 'Create thread'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  )
}

const styles = {
  container: { maxWidth: '680px', margin: '0 auto' },
  card:      { background: '#fff', borderRadius: '12px', padding: '2rem', boxShadow: '0 4px 24px rgba(0,0,0,0.06)' },
  title:     { fontSize: '1.75rem', fontWeight: '700', marginBottom: '0.25rem' },
  sub:       { color: '#888', marginBottom: '1.5rem' },
  error:     { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' },
  form:      { display: 'flex', flexDirection: 'column', gap: '1.25rem' },
  field:     { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  label:     { fontSize: '0.8rem', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  input:     { padding: '0.75rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '1rem', outline: 'none', fontFamily: 'inherit' },
  hint:      { fontSize: '0.8rem', color: '#aaa' },
  actions:   { display: 'flex', gap: '1rem', justifyContent: 'flex-end' },
  cancelBtn: { padding: '0.65rem 1.25rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', background: '#fff', color: '#666', fontWeight: '600', cursor: 'pointer' },
  submitBtn: { padding: '0.65rem 1.5rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer', fontSize: '1rem' },
}