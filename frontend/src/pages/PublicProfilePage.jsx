import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import RoleBadge from '../components/ui/RoleBadge'
import api from '../api/axiosInstance'

export default function PublicProfilePage() {
  const { username }              = useParams()
  const [profile, setProfile]     = useState(null)
  const [loading, setLoading]     = useState(true)
  const [error,   setError]       = useState('')

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data } = await api.get(`/api/users/${username}/`)
        setProfile(data)
      } catch (err) {
        setError('User not found')
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [username])

  if (loading) return <div style={styles.center}>Loading...</div>
  if (error)   return <div style={styles.center}>{error}</div>

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.avatarSection}>
          {profile?.profile?.avatar
            ? <img
                src={profile.profile.avatar}
                alt="avatar"
                style={styles.avatar}
              />
            : <div style={styles.avatarPlaceholder}>
                {profile?.username?.[0]?.toUpperCase()}
              </div>
          }
          <div>
            <h1 style={styles.username}>@{profile?.username}</h1>
            <RoleBadge role={profile?.role} />
          </div>
        </div>

        {profile?.full_name && (
          <p style={styles.fullName}>{profile.full_name}</p>
        )}
        {profile?.profile?.bio && (
          <p style={styles.bio}>{profile.profile.bio}</p>
        )}
        {profile?.profile?.location && (
          <p style={styles.meta}>📍 {profile.profile.location}</p>
        )}
        {profile?.profile?.website && (
          <a href={profile.profile.website} style={styles.website} target="_blank" rel="noreferrer">
            {profile.profile.website}
          </a>
        )}
        <p style={styles.joined}>
          Joined {new Date(profile?.created_at).toLocaleDateString()}
        </p>
      </div>
    </div>
  )
}

const styles = {
  container: { minHeight: '100vh', padding: '2rem', background: '#f5f5f5' },
  center:    { padding: '2rem', textAlign: 'center' },
  card: {
    background: '#fff', borderRadius: '12px',
    padding: '2rem', maxWidth: '480px',
    margin: '0 auto', boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
  },
  avatarSection: { display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' },
  avatar: { width: '72px', height: '72px', borderRadius: '50%', objectFit: 'cover' },
  avatarPlaceholder: {
    width: '72px', height: '72px', borderRadius: '50%',
    background: '#5c6ac4', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '1.8rem', fontWeight: '700',
  },
  username: { fontSize: '1.3rem', fontWeight: '700', marginBottom: '0.4rem' },
  fullName: { fontSize: '1.1rem', color: '#333', marginBottom: '0.5rem' },
  bio:      { color: '#555', marginBottom: '0.75rem', lineHeight: '1.6' },
  meta:     { color: '#888', fontSize: '0.9rem', marginBottom: '0.4rem' },
  website:  { color: '#5c6ac4', fontSize: '0.9rem', display: 'block', marginBottom: '0.4rem' },
  joined:   { color: '#aaa', fontSize: '0.85rem', marginTop: '1rem' },
}