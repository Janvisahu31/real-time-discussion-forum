import { Link } from 'react-router-dom'

export default function CommunityCard({ community, onJoin, onLeave }) {
  return (
    <div style={styles.card}>
      <div style={styles.header}>
        <div style={styles.icon}>
          {community.name[0].toUpperCase()}
        </div>
        <div style={styles.info}>
          <Link to={`/communities/${community.id}`} style={styles.nameLink}>
            <h3 style={styles.name}>{community.name}</h3>
          </Link>
          <span style={styles.members}>
            {community.member_count} member{community.member_count !== 1 ? 's' : ''}
          </span>
        </div>
        {community.is_moderator && (
          <span style={styles.modBadge}>Moderator</span>
        )}
      </div>

      {community.description && (
        <p style={styles.description}>{community.description}</p>
      )}

      <div style={styles.footer}>
        {community.is_member ? (
          <button
            onClick={() => onLeave(community.id)}
            style={styles.leaveBtn}
          >
            Leave
          </button>
        ) : (
          <button
            onClick={() => onJoin(community.id)}
            style={styles.joinBtn}
          >
            Join
          </button>
        )}
        <Link to={`/communities/${community.id}`} style={styles.viewLink}>
          View community →
        </Link>
      </div>
    </div>
  )
}

const styles = {
  card:        { background: '#fff', borderRadius: '12px', padding: '1.25rem 1.5rem', border: '1px solid #f0f0f0', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' },
  header:      { display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' },
  icon:        { width: '44px', height: '44px', borderRadius: '10px', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.2rem', flexShrink: 0 },
  info:        { flex: 1 },
  nameLink:    { textDecoration: 'none' },
  name:        { fontSize: '1.05rem', fontWeight: '700', color: '#1a1a1a', margin: 0, marginBottom: '0.2rem' },
  members:     { fontSize: '0.82rem', color: '#888' },
  modBadge:    { background: '#fef3e2', color: '#e67e22', padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600', border: '1px solid #fde0a0' },
  description: { color: '#555', fontSize: '0.92rem', lineHeight: '1.5', marginBottom: '1rem' },
  footer:      { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  joinBtn:     { padding: '0.45rem 1.1rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer', fontSize: '0.9rem' },
  leaveBtn:    { padding: '0.45rem 1.1rem', borderRadius: '8px', border: '1px solid #e0e0e0', background: '#fff', color: '#666', fontWeight: '600', cursor: 'pointer', fontSize: '0.9rem' },
  viewLink:    { color: '#5c6ac4', fontWeight: '600', fontSize: '0.88rem', textDecoration: 'none' },
}