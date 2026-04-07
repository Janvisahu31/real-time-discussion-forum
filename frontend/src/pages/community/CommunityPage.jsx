import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import Layout from '../../components/Layout'
import ThreadCard from '../../components/threads/ThreadCard'
import { useWebSocket } from '../../hooks/useWebSocket'
import { useAuth } from '../../context/AuthContext'
import threadApi from '../../api/threadApi'

export default function CommunityPage() {
  const { id }   = useParams()
  const { user } = useAuth()

  const [community,  setCommunity]  = useState(null)
  const [threads,    setThreads]    = useState([])
  const [messages,   setMessages]   = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [activeTab,  setActiveTab]  = useState('threads')
  const [loading,    setLoading]    = useState(true)

  const chatBottom = useRef(null)
  const { send }   = useWebSocket(
    community?.is_member ? `ws://${window.location.host}/ws/chat/${id}` : null,
    useCallback((data) => {
      if (data.type === 'message') {
        setMessages(prev => [...prev, data])
        setTimeout(() => chatBottom.current?.scrollIntoView({ behavior: 'smooth' }), 100)
      }
    }, [])
  )

  useEffect(() => {
    fetchCommunity()
    fetchThreads()
  }, [id])

  useEffect(() => {
    if (activeTab === 'chat' && community?.is_member) {
      fetchMessages()
    }
  }, [activeTab, community])

  const fetchCommunity = async () => {
    try {
      const { data } = await threadApi.get(`/api/communities/${id}`)
      setCommunity(data)
    } finally {
      setLoading(false)
    }
  }

 const fetchThreads = async () => {
  try {
    const { data } = await threadApi.get('/api/threads/', {
      params: { community_id: id }
    })
    setThreads(data)
  } catch (err) {
    console.error('Failed to load community threads:', err.response?.data)
  }
}

  const fetchMessages = async () => {
    try {
      const { data } = await threadApi.get(`/api/communities/${id}/messages`)
      setMessages(data.map(m => ({
        type     : 'message',
        id       : m.id,
        user_id  : m.user_id,
        username : m.username,
        content  : m.content,
        timestamp: m.created_at,
      })))
      setTimeout(() => chatBottom.current?.scrollIntoView(), 100)
    } catch {
      console.error('Failed to load messages')
    }
  }

  const handleLike = async (threadId) => {
    try {
      const { data } = await threadApi.post(`/api/threads/${threadId}/like`)
      setThreads(threads.map(t =>
        t.id === threadId
          ? { ...t, is_liked: data.liked, like_count: data.like_count }
          : t
      ))
    } catch {
      console.error('Failed to like')
    }
  }

  const handleSendMessage = (e) => {
    e.preventDefault()
    if (!newMessage.trim()) return
    send({ content: newMessage })
    setNewMessage('')
  }

  if (loading) return <Layout><div style={styles.center}>Loading...</div></Layout>
  if (!community) return <Layout><div style={styles.center}>Community not found</div></Layout>

  return (
    <Layout>
      <div style={styles.container}>

        {/* Community header */}
        <div style={styles.communityHeader}>
          <div style={styles.communityIcon}>
            {community.name[0].toUpperCase()}
          </div>
          <div style={styles.communityInfo}>
            <h1 style={styles.communityName}>{community.name}</h1>
            <p style={styles.communityDesc}>{community.description}</p>
            <span style={styles.memberCount}>{community.member_count} members</span>
          </div>
          {community.is_moderator && (
            <span style={styles.modBadge}>You are moderator</span>
          )}
        </div>

        {/* Tabs */}
        <div style={styles.tabs}>
          {['threads', 'chat'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                ...styles.tab,
                ...(activeTab === tab ? styles.activeTab : {})
              }}
            >
              {tab === 'threads' ? '💬 Threads' : '🗨️ Group chat'}
            </button>
          ))}
          {community.is_member && (
            <Link
              to={`/threads/create?community=${id}`}
              style={styles.newThreadBtn}
            >
              + New thread
            </Link>
          )}
        </div>

        {/* Threads tab */}
        {activeTab === 'threads' && (
          <div>
            {threads.length === 0 && (
              <div style={styles.empty}>
                No threads yet in this community.
              </div>
            )}
            {threads.map(thread => (
              <ThreadCard
                key={thread.id}
                thread={thread}
                onLike={handleLike}
              />
            ))}
          </div>
        )}

        {/* Chat tab */}
        {activeTab === 'chat' && (
          <div style={styles.chatContainer}>
            {!community.is_member ? (
              <div style={styles.joinPrompt}>
                Join this community to access the group chat
              </div>
            ) : (
              <>
                <div style={styles.messages}>
                  {messages.map((msg, i) => (
                    <div
                      key={msg.id || i}
                      style={{
                        ...styles.message,
                        ...(msg.username === user?.username ? styles.ownMessage : {})
                      }}
                    >
                      {msg.type === 'message' && (
                        <>
                          <span style={styles.msgUsername}>@{msg.username}</span>
                          <span style={styles.msgContent}>{msg.content}</span>
                          <span style={styles.msgTime}>
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </>
                      )}
                      {(msg.type === 'user_joined' || msg.type === 'user_left') && (
                        <span style={styles.systemMsg}>
                          {msg.username} {msg.type === 'user_joined' ? 'joined' : 'left'} the chat
                        </span>
                      )}
                    </div>
                  ))}
                  <div ref={chatBottom}/>
                </div>

                <form onSubmit={handleSendMessage} style={styles.chatForm}>
                  <input
                    style={styles.chatInput}
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                  />
                  <button type="submit" style={styles.sendBtn}>Send</button>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </Layout>
  )
}

const styles = {
  container:       { maxWidth: '860px', margin: '0 auto' },
  center:          { textAlign: 'center', padding: '3rem', color: '#888' },
  communityHeader: { display: 'flex', alignItems: 'flex-start', gap: '1rem', background: '#fff', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' },
  communityIcon:   { width: '60px', height: '60px', borderRadius: '12px', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.5rem', flexShrink: 0 },
  communityInfo:   { flex: 1 },
  communityName:   { fontSize: '1.5rem', fontWeight: '800', margin: '0 0 0.25rem' },
  communityDesc:   { color: '#555', margin: '0 0 0.25rem' },
  memberCount:     { color: '#888', fontSize: '0.85rem' },
  modBadge:        { background: '#fef3e2', color: '#e67e22', padding: '4px 12px', borderRadius: '20px', fontSize: '0.82rem', fontWeight: '600', whiteSpace: 'nowrap' },
  tabs:            { display: 'flex', gap: '0.25rem', borderBottom: '2px solid #f0f0f0', marginBottom: '1.5rem', alignItems: 'center' },
  tab:             { padding: '0.65rem 1.1rem', border: 'none', background: 'transparent', color: '#888', fontWeight: '600', fontSize: '0.9rem', cursor: 'pointer', borderBottom: '2px solid transparent', marginBottom: '-2px' },
  activeTab:       { color: '#5c6ac4', borderBottomColor: '#5c6ac4' },
  newThreadBtn:    { marginLeft: 'auto', padding: '0.45rem 1rem', borderRadius: '8px', background: '#5c6ac4', color: '#fff', fontWeight: '600', textDecoration: 'none', fontSize: '0.88rem' },
  empty:           { textAlign: 'center', padding: '3rem', color: '#888' },
  chatContainer:   { background: '#fff', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' },
  joinPrompt:      { textAlign: 'center', padding: '3rem', color: '#888' },
  messages:        { height: '420px', overflowY: 'auto', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  message:         { display: 'flex', alignItems: 'baseline', gap: '0.5rem', padding: '0.3rem 0' },
  ownMessage:      { flexDirection: 'row-reverse' },
  msgUsername:     { fontWeight: '700', fontSize: '0.85rem', color: '#5c6ac4', flexShrink: 0 },
  msgContent:      { background: '#f5f5f5', padding: '0.4rem 0.8rem', borderRadius: '8px', fontSize: '0.95rem', color: '#333' },
  msgTime:         { fontSize: '0.75rem', color: '#bbb', flexShrink: 0 },
  systemMsg:       { fontSize: '0.82rem', color: '#aaa', fontStyle: 'italic', margin: '0 auto' },
  chatForm:        { display: 'flex', gap: '0.5rem', padding: '1rem', borderTop: '1px solid #f0f0f0' },
  chatInput:       { flex: 1, padding: '0.65rem 1rem', borderRadius: '8px', border: '1.5px solid #e0e0e0', fontSize: '0.95rem', outline: 'none' },
  sendBtn:         { padding: '0.65rem 1.25rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer' },
}