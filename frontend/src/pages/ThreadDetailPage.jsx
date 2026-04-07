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

          {/* Edit Mode */}
          {editing ? (
            <div style={styles.editForm}>
              <h3>Edit Thread</h3>

              <input
                style={styles.editInput}
                value={editTitle}
                onChange={e => setEditTitle(e.target.value)}
              />

              <textarea
                style={{ ...styles.editInput, minHeight: '120px' }}
                value={editContent}
                onChange={e => setEditContent(e.target.value)}
              />

              <input
                style={styles.editInput}
                value={editTags}
                onChange={e => setEditTags(e.target.value)}
                placeholder="tags"
              />

              <div style={styles.threadActions}>
                <button onClick={() => setEditing(false)}>Cancel</button>
                <button onClick={handleSaveEdit}>Save</button>
              </div>
            </div>
          ) : (
            <>
              {/* Header */}
              <div style={styles.threadHeader}>
                <div style={styles.authorRow}>
                  <UserAvatar
                    avatar={authorProfile?.avatar}
                    username={thread.author_name}
                    size={36}
                  />
                  <div>
                    <span style={styles.author}>@{thread.author_name}</span>
                    <span style={styles.date}>
                      {new Date(thread.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* ✅ FIXED BUTTON WRAP */}
                {canEdit && (
                  <div style={styles.threadActions}>
                    <button onClick={handleDelete} style={styles.deleteBtn}>
                      Delete
                    </button>
                    <button onClick={() => setEditing(true)} style={styles.editBtn}>
                      Edit
                    </button>
                  </div>
                )}
              </div>

              <h1 style={styles.title}>{thread.title}</h1>

              {thread.tags?.length > 0 && (
                <div style={styles.tags}>
                  {thread.tags.map(tag => (
                    <span key={tag} style={styles.tag}>#{tag}</span>
                  ))}
                </div>
              )}

              <div style={styles.content}>{thread.content}</div>

              <div style={styles.stats}>
                <button onClick={handleLikeThread} style={styles.likeBtn}>
                  {thread.is_liked ? '❤️' : '🤍'} {thread.like_count}
                </button>
                <span>💬 {thread.comment_count}</span>
                <span>👁 {thread.view_count}</span>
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

        <CommentSection
          comments={comments}
          onComment={handleComment}
          onLike={handleLikeComment}
        />
      </div>
    </Layout>
    {showReport && (
  <ReportModal
    targetId    = {thread.id}
    targetType  = "thread"
    communityId = {thread.community_id}
    onClose     = {() => setShowReport(false)}
  />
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

  threadActions: { display: 'flex', gap: '0.5rem' },
  deleteBtn: { color: 'red' },
  editBtn: { color: 'blue' },

  editForm: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  editInput: { padding: '0.5rem' },
  reportBtn: { background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.88rem', color: '#aaa', marginLeft: 'auto', padding: '0.3rem 0.6rem', borderRadius: '6px' },
}