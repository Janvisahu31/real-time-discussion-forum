import { Link } from 'react-router-dom'
import { useUserProfiles } from '../../hooks/useUserProfiles'
import UserAvatar from '../ui/UserAvatar'

export default function ThreadCard({ thread, onLike }) {
  const { profiles } = useUserProfiles([thread.author_id])
  const authorProfile = profiles[thread.author_id]

  const isAuthor    = user?.username === thread?.author_name
  const isAdmin     = user?.role === 'admin'
  const isModerator = user?.role === 'moderator'

  return (
    <div style={styles.card}>

  {/* Edit mode */}
  {editing ? (
    <div style={styles.editForm}>
      <h3 style={styles.editHeading}>Edit thread</h3>
      <div style={styles.editField}>
        <label style={styles.editLabel}>Title</label>
        <input
          style={styles.editInput}
          value={editTitle}
          onChange={e => setEditTitle(e.target.value)}
        />
      </div>
      <div style={styles.editField}>
        <label style={styles.editLabel}>Content</label>
        <textarea
          style={{ ...styles.editInput, minHeight: '140px', resize: 'vertical' }}
          value={editContent}
          onChange={e => setEditContent(e.target.value)}
        />
      </div>
      <div style={styles.editField}>
        <label style={styles.editLabel}>Tags (comma separated)</label>
        <input
          style={styles.editInput}
          value={editTags}
          onChange={e => setEditTags(e.target.value)}
          placeholder="python, django, webdev"
        />
      </div>
      <div style={styles.editActions}>
        <button onClick={() => setEditing(false)} style={styles.cancelEditBtn}>
          Cancel
        </button>
        <button onClick={handleSaveEdit} style={styles.saveEditBtn}>
          Save changes
        </button>
      </div>
    </div>
  ) : (
    <>
      {/* Thread header */}
      <div style={styles.threadHeader}>
        <div style={styles.authorRow}>
          <UserAvatar
            avatar   = {authorProfile?.avatar}
            username = {thread.author_name}
            size     = {36}
          />
          <div>
            <span style={styles.author}>@{thread.author_name}</span>
            <span style={styles.date}>
              {new Date(thread.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Action buttons — shown to author, moderator, admin */}
        {(isAuthor || isAdmin || isModerator) && (
          <div style={styles.threadActions}>
            {/* Edit — author, moderator, admin */}
            <button
              onClick={() => setEditing(true)}
              style={styles.editBtn}
            >
              Edit
            </button>
            {/* Delete — author, moderator, admin */}
            <button onClick={handleDelete} style={styles.deleteBtn}>
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Title */}
      <h1 style={styles.title}>{thread.title}</h1>

      {/* Tags */}
      {thread.tags?.length > 0 && (
        <div style={styles.tags}>
          {thread.tags.map(tag => (
            <span key={tag} style={styles.tag}>#{tag}</span>
          ))}
        </div>
      )}

      {/* Content */}
      <div style={styles.content}>{thread.content}</div>

      {/* Stats + like */}
      <div style={styles.stats}>
        <button
          onClick={handleLikeThread}
          style={{
            ...styles.likeBtn,
            background: thread.is_liked ? '#fff0f0' : '#f9f9f9',
            color:      thread.is_liked ? '#e74c3c' : '#666',
          }}
        >
          {thread.is_liked ? '❤️' : '🤍'} {thread.like_count} likes
        </button>
        <span style={styles.stat}>💬 {thread.comment_count} comments</span>
        <span style={styles.stat}>👁 {thread.view_count} views</span>
      </div>
    </>
  )}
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
  actionBtn:  { background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '0.9rem', color: '#888', padding: '0.3rem 0.6rem', borderRadius: '6px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.3rem' },
  views:      { fontSize: '0.9rem', color: '#aaa', marginLeft: 'auto' },
  editForm:      { display: 'flex', flexDirection: 'column', gap: '1rem' },
editHeading:   { fontSize: '1.1rem', fontWeight: '700', margin: '0 0 0.5rem' },
editField:     { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
editLabel:     { fontSize: '0.8rem', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
editInput:     { padding: '0.7rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.95rem', outline: 'none', fontFamily: 'inherit' },
editActions:   { display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' },
cancelEditBtn: { padding: '0.6rem 1.25rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', background: '#fff', color: '#666', fontWeight: '600', cursor: 'pointer' },
saveEditBtn:   { padding: '0.6rem 1.25rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer' },
threadActions: { display: 'flex', gap: '0.5rem' },
editBtn:       { padding: '0.4rem 0.9rem', borderRadius: '6px', border: '1.5px solid #5c6ac4', background: 'transparent', color: '#5c6ac4', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' },
}