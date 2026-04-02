import RoleBadge from '../ui/RoleBadge'

export default function ProfileIdentity({ profile }) {
  if (!profile) return null

  return (
    <div style={styles.wrapper}>

      {/* Avatar + name */}
      <div style={styles.top}>
        <div style={styles.avatarWrapper}>
          {profile.profile?.avatar
            ? <img
                src={`http://localhost:8001${profile.profile.avatar}`}
                alt="avatar"
                style={styles.avatar}
              />
            : <div style={styles.avatarPlaceholder}>
                {profile.username?.[0]?.toUpperCase()}
              </div>
          }
        </div>

        <div style={styles.info}>
          <h2 style={styles.username}>@{profile.username}</h2>
          {profile.full_name && (
            <p style={styles.fullName}>{profile.full_name}</p>
          )}
          <RoleBadge role={profile.role} />
        </div>
      </div>

      {/* Bio */}
      {profile.profile?.bio && (
        <p style={styles.bio}>{profile.profile.bio}</p>
      )}

      {/* Meta */}
      <div style={styles.meta}>
        {profile.profile?.location && (
          <span style={styles.metaItem}>📍 {profile.profile.location}</span>
        )}
        {profile.profile?.website && (
          <a href={profile.profile.website} style={styles.metaLink} target="_blank" rel="noreferrer">
            🔗 {profile.profile.website}
          </a>
        )}
        <span style={styles.metaItem}>
          📅 Joined {new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </span>
      </div>

      {/* Stats row */}
      <div style={styles.stats}>
        <div style={styles.stat}>
          <span style={styles.statNum}>{profile.profile?.post_count || 0}</span>
          <span style={styles.statLabel}>Threads</span>
        </div>
        <div style={styles.statDivider}/>
        <div style={styles.stat}>
          <span style={styles.statNum}>{profile.profile?.comment_count || 0}</span>
          <span style={styles.statLabel}>Comments</span>
        </div>
        <div style={styles.statDivider}/>
        <div style={styles.stat}>
          <span style={styles.statNum}>{profile.email}</span>
          <span style={styles.statLabel}>Email</span>
        </div>
      </div>
    </div>
  )
}

const styles = {
  wrapper:           { display: 'flex', flexDirection: 'column', gap: '1rem' },
  top:               { display: 'flex', alignItems: 'center', gap: '1.25rem' },
  avatarWrapper:     {},
  avatar:            { width: '88px', height: '88px', borderRadius: '50%', objectFit: 'cover', border: '3px solid #f0f4ff' },
  avatarPlaceholder: {
    width: '88px', height: '88px', borderRadius: '50%',
    background: '#5c6ac4', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '2.2rem', fontWeight: '700', border: '3px solid #f0f4ff',
  },
  info:     { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  username: { fontSize: '1.4rem', fontWeight: '700', margin: 0 },
  fullName: { color: '#555', margin: 0 },
  bio:      { color: '#444', lineHeight: '1.6', padding: '0.75rem', background: '#fafafa', borderRadius: '8px', border: '1px solid #f0f0f0' },
  meta:     { display: 'flex', flexWrap: 'wrap', gap: '1rem' },
  metaItem: { color: '#888', fontSize: '0.88rem' },
  metaLink: { color: '#5c6ac4', fontSize: '0.88rem', textDecoration: 'none' },
  stats: {
    display: 'flex', alignItems: 'center',
    background: '#fafafa', borderRadius: '10px',
    border: '1px solid #f0f0f0', padding: '1rem',
    gap: '1rem',
  },
  stat:        { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem', flex: 1 },
  statNum:     { fontWeight: '700', fontSize: '1.1rem', color: '#1a1a1a' },
  statLabel:   { fontSize: '0.78rem', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  statDivider: { width: '1px', height: '40px', background: '#e0e0e0' },
}