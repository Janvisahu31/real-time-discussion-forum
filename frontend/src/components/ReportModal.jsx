import { useState } from 'react'
import threadApi from '../api/threadApi'

const REASONS = [
  { value: 'spam',            label: 'Spam or misleading' },
  { value: 'harassment',      label: 'Harassment or bullying' },
  { value: 'hate_speech',     label: 'Hate speech' },
  { value: 'misinformation',  label: 'Misinformation' },
  { value: 'other',           label: 'Other' },
]

export default function ReportModal({ targetId, targetType, communityId = null, onClose }) {
  const [reason,      setReason]      = useState('')
  const [description, setDescription] = useState('')
  const [loading,     setLoading]     = useState(false)
  const [success,     setSuccess]     = useState(false)
  const [error,       setError]       = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!reason) {
      setError('Please select a reason')
      return
    }
    setLoading(true)
    setError('')

    try {
      await threadApi.post('/api/reports/', {
        target_id   : targetId,
        target_type : targetType,
        community_id: communityId,
        reason,
        description : description.trim() || null,
      })
      setSuccess(true)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit report')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={styles.backdrop}/>

      {/* Modal */}
      <div style={styles.modal}>
        {success ? (
          <div style={styles.successState}>
            <div style={styles.successIcon}>✅</div>
            <h3 style={styles.successTitle}>Report submitted</h3>
            <p style={styles.successSub}>
              Thank you. A moderator will review this shortly.
            </p>
            <button onClick={onClose} style={styles.closeBtn}>
              Done
            </button>
          </div>
        ) : (
          <>
            <div style={styles.header}>
              <h3 style={styles.title}>Report {targetType}</h3>
              <button onClick={onClose} style={styles.xBtn}>✕</button>
            </div>

            <p style={styles.sub}>
              Help us understand what's wrong with this {targetType}.
            </p>

            {error && <div style={styles.error}>{error}</div>}

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.reasons}>
                {REASONS.map(r => (
                  <label key={r.value} style={{
                    ...styles.reasonOption,
                    ...(reason === r.value ? styles.reasonSelected : {})
                  }}>
                    <input
                      type="radio"
                      name="reason"
                      value={r.value}
                      checked={reason === r.value}
                      onChange={() => setReason(r.value)}
                      style={{ display: 'none' }}
                    />
                    {r.label}
                  </label>
                ))}
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Additional details (optional)</label>
                <textarea
                  style={styles.textarea}
                  placeholder="Tell us more about the issue..."
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={3}
                />
              </div>

              <div style={styles.actions}>
                <button type="button" onClick={onClose} style={styles.cancelBtn}>
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }}
                  disabled={loading}
                >
                  {loading ? 'Submitting...' : 'Submit report'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </>
  )
}

const styles = {
  backdrop: {
    position: 'fixed', inset: 0,
    background: 'rgba(0,0,0,0.45)',
    zIndex: 300,
  },
  modal: {
    position: 'fixed',
    top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    background: '#fff',
    borderRadius: '14px',
    padding: '1.75rem',
    width: '100%',
    maxWidth: '440px',
    zIndex: 301,
    boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
  },
  header:        { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' },
  title:         { fontSize: '1.1rem', fontWeight: '700', margin: 0 },
  xBtn:          { background: 'none', border: 'none', fontSize: '1rem', cursor: 'pointer', color: '#888', padding: '0.25rem' },
  sub:           { color: '#666', fontSize: '0.9rem', marginBottom: '1.25rem' },
  error:         { background: '#fff0f0', color: '#c0392b', padding: '0.65rem 0.9rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.88rem' },
  form:          { display: 'flex', flexDirection: 'column', gap: '1rem' },
  reasons:       { display: 'flex', flexDirection: 'column', gap: '0.4rem' },
  reasonOption: {
    padding: '0.65rem 0.9rem', borderRadius: '8px',
    border: '1.5px solid #e0e0e0',
    fontSize: '0.9rem', cursor: 'pointer',
    transition: 'all 0.15s',
  },
  reasonSelected: {
    border: '1.5px solid #5c6ac4',
    background: '#f0f4ff',
    color: '#5c6ac4',
    fontWeight: '600',
  },
  field:    { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  label:    { fontSize: '0.8rem', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  textarea: { padding: '0.7rem 0.9rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.9rem', resize: 'vertical', outline: 'none', fontFamily: 'inherit' },
  actions:  { display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' },
  cancelBtn:{ padding: '0.6rem 1.1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', background: '#fff', color: '#666', fontWeight: '600', cursor: 'pointer', fontSize: '0.9rem' },
  submitBtn:{ padding: '0.6rem 1.25rem', borderRadius: '8px', border: 'none', background: '#e74c3c', color: '#fff', fontWeight: '600', cursor: 'pointer', fontSize: '0.9rem' },
  successState: { textAlign: 'center', padding: '1rem 0' },
  successIcon:  { fontSize: '2.5rem', marginBottom: '0.75rem' },
  successTitle: { fontSize: '1.2rem', fontWeight: '700', marginBottom: '0.5rem' },
  successSub:   { color: '#666', marginBottom: '1.5rem' },
  closeBtn:     { padding: '0.65rem 2rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer', fontSize: '0.95rem' },
}