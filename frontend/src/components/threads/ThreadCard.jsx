import { Link } from 'react-router-dom'
import { useUserProfiles } from '../../hooks/useUserProfiles'
import UserAvatar from '../ui/UserAvatar'

export default function ThreadCard({ thread, onLike }) {
  const { profiles }  = useUserProfiles([thread.author_id])
  const authorProfile = profiles[thread.author_id]

  return (
    <div style={styles.card}>

      {/* Header */}
      <div style={styles.header}>
        <div style={styles.authorInfo}>
          <UserAvatar
            avatar   = {authorProfile?.avatar}
            username = {thread.author_name}
            size     = {32}
          />
          <div>
            <span style={styles.author}>@{thread.author_name}</span>
            <span style={styles.date}>
              {new Date(thread.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>
        {thread.is_pinned && (
          <span style={styles.pinned}>📌 Pinned</span>
        )}
      </div>

      {/* Title */}
      <Link to={`/threads/${thread.id}`} style={styles.titleLink}>
        <h2 style={styles.title}>{thread.title}</h2>
      </Link>

      {/* Preview */}
      <p style={styles.preview}>
        {thread.content.length > 200
          ? thread.content.slice(0, 200) + '...'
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

      {/* Footer */}
      <div style={styles.footer}>
        <button
          onClick={() => onLike(thread.id)}
          style={{
            ...styles.actionBtn,
            color     : thread.is_liked ? '#e74c3c' : '#888',
            background: thread.is_liked ? '#fff0f0' : 'transparent',
          }}
        >
          {thread.is_liked ? '❤️' : '🤍'} {thread.like_count}
        </button>

        <Link to={`/threads/${thread.id}`} style={styles.actionBtn}>
          💬 {thread.comment_count}
        </Link>

        <span style={styles.views}>👁 {thread.view_count}</span>
      </div>
    </div>
  )
}

const styles = {
  card:       { background: '#fff', borderRadius: '12px', padding: '1.25rem 1.5rem', marginBottom: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', border: '1px solid #f0f0f0' },
  header:     { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' },
  authorInfo: { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  author:     { fontWeight: '600', fontSize: '0.9rem', color: '#333', marginRight: '0.5rem' },
  date:       { fontSize: '0.8rem', color: '#aaa' },
  pinned:     { fontSize: '0.8rem', color: '#e67e22' },
  titleLink:  { textDecoration: 'none' },
  title:      { fontSize: '1.15rem', fontWeight: '700', color: '#1a1a1a', marginBottom: '0.5rem', lineHeight: '1.4' },
  preview:    { color: '#555', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '0.75rem' },
  tags:       { display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.75rem' },
  tag:        { background: '#f0f4ff', color: '#5c6ac4', padding: '2px 10px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '500' },
  footer:     { display: 'flex', alignItems: 'center', gap: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #f5f5f5' },
  actionBtn:  { background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '0.9rem', color: '#888', padding: '0.3rem 0.6rem', borderRadius: '1px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.3rem' },
  views:      { fontSize: '0.9rem', color: '#aaa', marginLeft: 'auto' },
}