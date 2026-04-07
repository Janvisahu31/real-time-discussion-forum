import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import CommentSection from '../components/threads/CommentSection'
import { useWebSocket } from '../hooks/useWebSocket'
import { useAuth } from '../context/AuthContext'
import threadApi from '../api/threadApi'

import ReportModal from '../components/ReportModal'

import { useUserProfiles } from '../hooks/useUserProfiles'
import UserAvatar from '../components/ui/UserAvatar'

export default function ThreadDetailPage() {

  
  const { id }       = useParams()
  const navigate     = useNavigate()
  const { user }     = useAuth()

  const [thread,   setThread]   = useState(null)
  const [comments, setComments] = useState([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState('')

  const { profiles } = useUserProfiles(thread ? [thread.author_id] : [])
  const authorProfile = profiles[thread?.author_id]

  const [editing,     setEditing]     = useState(false)
  const [editTitle,   setEditTitle]   = useState('')
  const [editContent, setEditContent] = useState('')
  const [editTags,    setEditTags]    = useState('')


  const isAuthor    = user?.username === thread?.author_name
  const isAdmin     = user?.role === 'admin'
  const isModerator = user?.role === 'moderator'
  const canEdit     = isAuthor || isAdmin || isModerator

  const [showReport, setShowReport] = useState(false)

  useEffect(() => {
    fetchThread()
    fetchComments()
  }, [id])

  useEffect(() => {
    if (thread) {
      setEditTitle(thread.title)
      setEditContent(thread.content)
      setEditTags(thread.tags?.join(', ') || '')
    }
  }, [thread])

  const fetchThread = async () => {
    try {
      const { data } = await threadApi.get(`/api/threads/${id}`)
      setThread(data)
    } catch {
      setError('Thread not found')
    } finally {
      setLoading(false)
    }
  }

  const fetchComments = async () => {
    try {
      const { data } = await threadApi.get(`/api/comments/thread/${id}`)
      setComments(data)
    } catch {
      console.error('Failed to load comments')
    }
  }

  // WebSocket updates
  const handleWsMessage = useCallback((data) => {
    if (data.type === 'new_comment') {
      setComments(prev => {
        const exists = prev.some(c => c.id === data.comment.id)
        if (exists) return prev
        return [...prev, data.comment]
      })
    }

    if (data.type === 'like_update' && data.thread_id === id) {
      setThread(prev => prev ? { ...prev, like_count: data.like_count } : prev)
    }
  }, [id])

  const wsUrl = `ws://localhost/ws/threads/${id}`
  useWebSocket(wsUrl, handleWsMessage)

  const handleComment = async (content, parentId) => {
    const { data } = await threadApi.post(`/api/comments/thread/${id}`, {
      content,
      parent_id: parentId || null,
    })

    setComments(prev => {
      const exists = prev.some(c => c.id === data.id)
      if (exists) return prev
      return [...prev, data]
    })

    setThread(prev =>
      prev ? { ...prev, comment_count: prev.comment_count + 1 } : prev
    )
  }

  const handleLikeComment = async (commentId) => {
    try {
      await threadApi.post(`/api/comments/${commentId}/like`)
      fetchComments()
    } catch {
      console.error('Failed to like comment')
    }
  }

  const handleLikeThread = async () => {
    try {
      const { data } = await threadApi.post(`/api/threads/${id}/like`)
      setThread(prev =>
        prev
          ? { ...prev, is_liked: data.liked, like_count: data.like_count }
          : prev
      )
    } catch {
      console.error('Failed to like thread')
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Delete this thread?')) return
    try {
      await threadApi.delete(`/api/threads/${id}`)
      navigate('/threads')
    } catch {
      setError('Failed to delete thread')
    }
  }

  const handleSaveEdit = async () => {
    try {
      const { data } = await threadApi.put(`/api/threads/${id}`, {
        title: editTitle,
        content: editContent,
        tags: editTags
          ? editTags.split(',').map(t => t.trim()).filter(Boolean)
          : [],
      })
      setThread(data)
      setEditing(false)
    } catch {
      setError('Failed to update thread')
    }
  }

  if (loading)
    return <Layout><div style={styles.center}>Loading...</div></Layout>

  if (error)
    return <Layout><div style={styles.center}>{error}</div></Layout>

 return (
  <Layout>
    <div style={styles.container}>
      <div style={styles.card}>

        {editing ? (
          /* ── Edit form ── */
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
          /* ── View mode ── */
          <>
            {/* Header row */}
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

              {/* Edit / Delete buttons */}
              {canEdit && (
                <div style={styles.threadActions}>
                  <button
                    onClick={() => setEditing(true)}
                    style={styles.editBtn}
                  >
                    ✏️ Edit
                  </button>
                  <button onClick={handleDelete} style={styles.deleteBtn}>
                    🗑️ Delete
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

            {/* Stats row */}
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

              {/* Report — only for non-authors */}
              {!isAuthor && (
                <button
                  onClick={() => setShowReport(true)}
                  style={styles.reportBtn}
                >
                  🚩 Report
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Comments */}
      <CommentSection
        comments={comments}
        onComment={handleComment}
        onLike={handleLikeComment}
      />
    </div>

    {/* Report modal */}
    {showReport && (
      <ReportModal
        targetId    = {thread.id}
        targetType  = "thread"
        communityId = {thread.community_id}
        onClose     = {() => setShowReport(false)}
      />
    )}
  </Layout>
)
}

const styles = {
  container: { maxWidth: '760px', margin: '0 auto' },
  center: { textAlign: 'center', padding: '3rem' },
  card: { background: '#fff', padding: '2rem', borderRadius: '12px' },
  threadHeader: { display: 'flex', justifyContent: 'space-between' },
  authorRow: { display: 'flex', gap: '0.6rem', alignItems: 'center' },
  author: { fontWeight: '600' },
  date: { fontSize: '0.8rem', color: '#aaa' },
  title: { fontSize: '1.5rem', fontWeight: '700' },
  tags: { display: 'flex', gap: '0.4rem' },
  tag: { background: '#eee', padding: '2px 8px', borderRadius: '10px' },
  content: { marginTop: '1rem' },
  stats: { display: 'flex', gap: '1rem', marginTop: '1rem' },
  likeBtn: { cursor: 'pointer' },

  threadActions : { display: 'flex', gap: '0.5rem' },
  editBtn       : { padding: '0.4rem 0.9rem', borderRadius: '6px', border: '1.5px solid #5c6ac4', background: 'transparent', color: '#5c6ac4', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' },
  editForm      : { display: 'flex', flexDirection: 'column', gap: '1rem' },
  editHeading   : { fontSize: '1.1rem', fontWeight: '700', margin: '0 0 0.5rem' },
  editField     : { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  editLabel     : { fontSize: '0.8rem', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  editInput     : { padding: '0.7rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.95rem', outline: 'none', fontFamily: 'inherit' },
  editActions   : { display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' },
  cancelEditBtn : { padding: '0.6rem 1.25rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', background: '#fff', color: '#666', fontWeight: '600', cursor: 'pointer' },
  saveEditBtn   : { padding: '0.6rem 1.25rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer' },
  reportBtn     : { background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.88rem', color: '#aaa', marginLeft: 'auto', padding: '0.3rem 0.6rem', borderRadius: '6px' },
}