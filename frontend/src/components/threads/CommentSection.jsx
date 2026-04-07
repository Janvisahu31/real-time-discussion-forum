import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import CommentForm from './CommentForm'
import { useUserProfiles } from '../../hooks/useUserProfiles'
import UserAvatar from '../ui/UserAvatar'
import ReportModal from '../ReportModal'


function CommentItem({ comment, onReply, onLike, depth = 0 }) {
  const [showReply,  setShowReply]  = useState(false)
  const [showReport, setShowReport] = useState(false)
  const { user } = useAuth()
  const { profiles } = useUserProfiles([comment.author_id])
  const authorProfile = profiles[comment.author_id]
  const maxDepth = 3
  const isOwnComment = user?.username === comment.author_name

  return (
    <div style={{
      ...styles.comment,
      marginLeft: depth > 0 ? '1.5rem' : 0,
      borderLeft: depth > 0 ? '2px solid #f0f0f0' : 'none',
      paddingLeft: depth > 0 ? '1rem' : 0,
    }}>
      <div style={styles.commentHeader}>
        <UserAvatar
          avatar   = {authorProfile?.avatar}
          username = {comment.author_name}
          size     = {28}
        />
        <span style={styles.author}>@{comment.author_name}</span>
        <span style={styles.date}>
          {new Date(comment.created_at).toLocaleDateString()}
        </span>
      </div>

      <p style={{
        ...styles.content,
        color     : comment.is_hidden ? '#aaa' : '#333',
        fontStyle : comment.is_hidden ? 'italic' : 'normal',
      }}>
        {comment.content}
      </p>

      <div style={styles.actions}>
        <button
          onClick={() => onLike(comment.id)}
          style={{
            ...styles.actionBtn,
            color: comment.is_liked ? '#e74c3c' : '#aaa',
          }}
        >
          {comment.is_liked ? '❤️' : '🤍'} {comment.like_count}
        </button>

        {depth < maxDepth && (
          <button
            onClick={() => setShowReply(!showReply)}
            style={styles.actionBtn}
          >
            💬 Reply
          </button>
        )}

        {/* Report button — only show to non-authors */}
        {!isOwnComment && (
          <button
            onClick={() => setShowReport(true)}
            style={{ ...styles.actionBtn, color: '#ddd', marginLeft: 'auto' }}
          >
            🚩
          </button>
        )}
      </div>

      {showReply && (
        <CommentForm
          onSubmit={(content) => {
            onReply(content, comment.id)
            setShowReply(false)
          }}
          onCancel={() => setShowReply(false)}
          replyTo={comment.id}
          placeholder={`Reply to @${comment.author_name}...`}
        />
      )}

      {showReport && (
        <ReportModal
          targetId    = {comment.id}
          targetType  = "comment"
          onClose     = {() => setShowReport(false)}
        />
      )}

      {comment.replies?.length > 0 && (
        <div style={styles.replies}>
          {comment.replies.map(reply => (
            <CommentItem
              key={reply.id}
              comment={reply}
              onReply={onReply}
              onLike={onLike}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function CommentSection({ comments, onComment, onLike }) {
  return (
    <div style={styles.section}>
      <h3 style={styles.heading}>
        Comments ({comments.length})
      </h3>

      <CommentForm
        onSubmit={(content) => onComment(content, null)}
        placeholder="Share your thoughts..."
      />

      <div style={styles.list}>
        {comments.length === 0 && (
          <div style={styles.empty}>
            No comments yet. Be the first to comment!
          </div>
        )}
        {comments.map(comment => (
          <CommentItem
            key={comment.id}
            comment={comment}
            onReply={onComment}
            onLike={onLike}
          />
        ))}
      </div>
    </div>
  )
}



const styles = {
  section:       { marginTop: '2rem' },
  heading:       { fontSize: '1.1rem', fontWeight: '700', marginBottom: '1rem' },
  list:          { display: 'flex', flexDirection: 'column', gap: '1rem' },
  empty:         { textAlign: 'center', color: '#aaa', padding: '2rem' },
  comment:       { paddingTop: '0.75rem' },
  commentHeader: { display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' },
  author:        { fontWeight: '600', fontSize: '0.88rem', color: '#333' },
  date:          { fontSize: '0.78rem', color: '#aaa' },
  content:       { fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '0.4rem' },
  actions:       { display: 'flex', gap: '0.75rem', marginBottom: '0.5rem' },
  actionBtn:     { background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.85rem', color: '#aaa', padding: '0.2rem 0.4rem', borderRadius: '4px' },
  replies:       { marginTop: '0.5rem' },
}