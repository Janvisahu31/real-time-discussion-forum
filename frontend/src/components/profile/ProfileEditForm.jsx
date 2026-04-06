import { useState } from 'react'
import api from '../../api/axiosInstance'

export default function ProfileEditForm({ profile, onSaved }) {
  const [formData, setFormData] = useState({
    full_name: profile?.full_name || '',
    bio:       profile?.profile?.bio || '',
    website:   profile?.profile?.website || '',
    location:  profile?.profile?.location || '',
  })
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState('')

  const handleSave = async () => {
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await api.put('/api/users/profile/', formData)
      setSuccess('Profile updated successfully')
      onSaved()
    } catch (err) {
      setError('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const form = new FormData()
    form.append('avatar', file)
    try {
      await api.post('/api/users/profile/avatar/', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setSuccess('Avatar updated')
      onSaved()
    } catch {
      setError('Failed to upload avatar')
    }
  }

  return (
    <div style={styles.wrapper}>
      <h3 style={styles.heading}>Edit profile</h3>

      {error   && <div style={styles.error}>{error}</div>}
      {success && <div style={styles.success}>{success}</div>}

            {/* Avatar upload */}
            <div style={styles.avatarRow}>
              <div style={styles.avatarThumb}>
                {profile?.profile?.avatar
        ? <img
            src={profile.profile.avatar}
            alt=""
            style={styles.avatarImg}
          />
        : <div style={styles.avatarFallback}>
            {profile?.username?.[0]?.toUpperCase()}
          </div>
      }
        </div>
        <label style={styles.uploadLabel}>
          Change photo
          <input type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }}/>
        </label>
      </div>

      {/* Fields */}
      {[
        { label: 'Full name', key: 'full_name', type: 'text' },
        { label: 'Location',  key: 'location',  type: 'text' },
        { label: 'Website',   key: 'website',   type: 'url'  },
      ].map(({ label, key, type }) => (
        <div key={key} style={styles.field}>
          <label style={styles.label}>{label}</label>
          <input
            type={type}
            value={formData[key]}
            onChange={e => setFormData({ ...formData, [key]: e.target.value })}
            style={styles.input}
          />
        </div>
      ))}

      <div style={styles.field}>
        <label style={styles.label}>Bio</label>
        <textarea
          value={formData.bio}
          onChange={e => setFormData({ ...formData, bio: e.target.value })}
          style={{ ...styles.input, minHeight: '100px', resize: 'vertical' }}
          placeholder="Tell the community about yourself..."
        />
      </div>

      <button
        onClick={handleSave}
        style={{ ...styles.saveBtn, opacity: saving ? 0.7 : 1 }}
        disabled={saving}
      >
        {saving ? 'Saving...' : 'Save changes'}
      </button>
    </div>
  )
}

const styles = {
  wrapper:      { display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '520px' },
  heading:      { fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' },
  error:        { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', fontSize: '0.9rem' },
  success:      { background: '#f0fff4', color: '#27ae60', padding: '0.75rem', borderRadius: '8px', fontSize: '0.9rem' },
  avatarRow:    { display: 'flex', alignItems: 'center', gap: '1rem' },
  avatarThumb:  {},
  avatarImg:    { width: '60px', height: '60px', borderRadius: '50%', objectFit: 'cover' },
  avatarFallback: { width: '60px', height: '60px', borderRadius: '50%', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '1.4rem' },
  uploadLabel:  { color: '#5c6ac4', fontWeight: '600', fontSize: '0.9rem', cursor: 'pointer' },
  field:        { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  label:        { fontSize: '0.8rem', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  input:        { padding: '0.65rem 0.9rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.95rem', outline: 'none' },
  saveBtn:      { padding: '0.75rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '700', fontSize: '1rem', cursor: 'pointer', alignSelf: 'flex-start', paddingLeft: '2rem', paddingRight: '2rem' },
}