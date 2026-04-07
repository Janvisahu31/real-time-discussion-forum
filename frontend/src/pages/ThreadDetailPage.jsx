import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import CommentSection from '../components/threads/CommentSection'
import { useWebSocket } from '../hooks/useWebSocket'
import { useAuth } from '../context/AuthContext'
import threadApi from '../api/threadApi'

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

  useEffect(() => {
    fetchThread()
    fetchComments()
  }, [id])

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

  // WebSocket — live updates for this thread
  const handleWsMessage = useCallback((data) => {
  if (data.type === 'new_comment') {
    setComments(prev => {
      // Prevent duplicates by checking if comment already exists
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
    
    setThread(prev => prev ? { ...prev, comment_count: prev.comment_count + 1 } : prev)
  }

  const handleLikeComment = async (commentId) => {
    try {
      await threadApi.post(`/api/comments/${commentId}/like`)
      fetchComments() // refresh to get updated like counts
    } catch {
      console.error('Failed to like comment')
    }
  }

  const handleLikeThread = async () => {
    try {
      const { data } = await threadApi.post(`/api/threads/${id}/like`)
      setThread(prev => prev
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

  if (loading) return <Layout><div style={styles.center}>Loading...</div></Layout>
  if (error)   return <Layout><div style={styles.center}>{error}</div></Layout>

  const isAuthor = user?.username === thread?.author_name
  const isAdmin  = user?.role === 'admin'

  return (
    <Layout>
      <div style={styles.container}>
        <div style={styles.card}>

          {/* Thread header */}
          <div style={styles.threadHeader}>
            <div style={styles.authorRow}>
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
             
            </div>

            {(isAuthor || isAdmin) && (
              <button onClick={handleDelete} style={styles.deleteBtn}>
                Delete
              </button>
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
        </div>

        {/* Comments */}
        <CommentSection
          comments={comments}
          onComment={handleComment}
          onLike={handleLikeComment}
        />
      </div>
    </Layout>
  )
}

const styles = {
  container:    { maxWidth: '760px', margin: '0 auto' },
  center:       { textAlign: 'center', padding: '3rem', color: '#888' },
  card:         { background: '#fff', borderRadius: '12px', padding: '2rem', boxShadow: '0 4px 24px rgba(0,0,0,0.06)', marginBottom: '1.5rem' },
  threadHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' },
  authorRow:    { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  avatar:       { width: '36px', height: '36px', borderRadius: '50%', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700' },
  author:       { fontWeight: '600', fontSize: '0.95rem', marginRight: '0.5rem' },
  date:         { fontSize: '0.82rem', color: '#aaa' },
  deleteBtn:    { padding: '0.4rem 0.9rem', borderRadius: '6px', border: '1px solid #f5c6c6', background: '#fff0f0', color: '#c0392b', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' },
  title:        { fontSize: '1.75rem', fontWeight: '800', color: '#1a1a1a', lineHeight: '1.3', marginBottom: '0.75rem' },
  tags:         { display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1rem' },
  tag:          { background: '#f0f4ff', color: '#5c6ac4', padding: '2px 10px', borderRadius: '20px', fontSize: '0.8rem' },
  content:      { fontSize: '1rem', lineHeight: '1.8', color: '#333', marginBottom: '1.5rem', whiteSpace: 'pre-wrap' },
  stats:        { display: 'flex', gap: '1rem', alignItems: 'center', paddingTop: '1rem', borderTop: '1px solid #f5f5f5' },
  likeBtn:      { padding: '0.4rem 1rem', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' },
  stat:         { fontSize: '0.9rem', color: '#888' },
}