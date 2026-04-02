import { useState } from 'react'

export default function CommentForm({ onSubmit, placeholder = 'Write a comment...', replyTo = null, onCancel = null }) {
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!content.trim()) return
    setLoading(true)
    try {
      await onSubmit(content, replyTo)
      setContent('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={styles.form}>
      {replyTo && (
        <div style={styles.replyingTo}>
          Replying to comment
          <button type="button" onClick={onCancel} style={styles.cancelReply}>
            Cancel
          </button>
        </div>
      )}
      <textarea
        value={content}
        onChange={e => setContent(e.target.value)}
        placeholder={placeholder}
        style={styles.textarea}
        rows={3}
      />
      <div style={styles.actions}>
        <span style={styles.charCount}>{content.length} / 5000</span>
        <button
          type="submit"
          disabled={loading || !content.trim()}
          style={{
            ...styles.submitBtn,
            opacity: loading || !content.trim() ? 0.6 : 1
          }}
        >
          {loading ? 'Posting...' : replyTo ? 'Post reply' : 'Post comment'}
        </button>
      </div>
    </form>
  )
}

const styles = {
  form:        { background: '#fafafa', borderRadius: '10px', padding: '1rem', border: '1px solid #f0f0f0', marginBottom: '1rem' },
  replyingTo:  { fontSize: '0.85rem', color: '#888', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  cancelReply: { background: 'none', border: 'none', color: '#e74c3c', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600' },
  textarea:    { width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.95rem', resize: 'vertical', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' },
  actions:     { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' },
  charCount:   { fontSize: '0.8rem', color: '#aaa' },
  submitBtn:   { padding: '0.5rem 1.25rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer', fontSize: '0.9rem' },
}