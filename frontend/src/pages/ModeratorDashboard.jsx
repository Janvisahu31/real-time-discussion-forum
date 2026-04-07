import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import { useAuth } from '../context/AuthContext'
import threadApi from '../api/threadApi'

export default function ModeratorDashboard() {
  const { user }                          = useAuth()
  const [communities, setCommunities]     = useState([])
  const [reports,     setReports]         = useState([])
  const [threads,     setThreads]         = useState([])
  const [activeTab,   setActiveTab]       = useState('overview')
  const [loading,     setLoading]         = useState(true)
  const [error,       setError]           = useState('')

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const commRes = await threadApi.get('/api/communities/')
      const myCommunities = commRes.data.filter(c => c.is_moderator)
      setCommunities(myCommunities)

      // Fetch reports for each moderated community
      const allReports = []
      for (const community of myCommunities) {
        try {
          const repRes = await threadApi.get('/api/reports/my-community', {
            params: { community_id: community.id }
          })
          allReports.push(...repRes.data.map(r => ({ ...r, community_name: community.name })))
        } catch {}
      }
      setReports(allReports)

      // Fetch recent threads in moderated communities
      const allThreads = []
      for (const community of myCommunities) {
        try {
          const tRes = await threadApi.get('/api/threads/', {
            params: { community_id: community.id, limit: 10 }
          })
          allThreads.push(...tRes.data.map(t => ({ ...t, community_name: community.name })))
        } catch {}
      }
      setThreads(allThreads)
    } catch (err) {
      setError('Failed to load moderator data')
    } finally {
      setLoading(false)
    }
  }

  const handleResolveReport = async (reportId, reportStatus) => {
    try {
      await threadApi.patch(`/api/reports/${reportId}/resolve`, { status: reportStatus })
      setReports(reports.map(r =>
        r.id === reportId ? { ...r, status: reportStatus } : r
      ))
    } catch {
      setError('Failed to resolve report')
    }
  }

  const handleDeleteThread = async (threadId) => {
    if (!window.confirm('Delete this thread?')) return
    try {
      await threadApi.delete(`/api/threads/${threadId}`)
      setThreads(threads.filter(t => t.id !== threadId))
    } catch {
      setError('Failed to delete thread')
    }
  }

  const pendingReports = reports.filter(r => r.status === 'pending')
  const resolvedReports = reports.filter(r => r.status !== 'pending')

  if (loading) return <Layout><div style={styles.center}>Loading...</div></Layout>

  return (
    <Layout>
      <div style={styles.container}>

        {/* Header */}
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>Moderator dashboard</h1>
            <p style={styles.sub}>Managing {communities.length} {communities.length === 1 ? 'community' : 'communities'}</p>
          </div>
        </div>

        {error && <div style={styles.error}>{error}</div>}

        {/* Stats row */}
        <div style={styles.statsRow}>
          <div style={styles.statCard}>
            <span style={styles.statNum}>{communities.length}</span>
            <span style={styles.statLabel}>Communities</span>
          </div>
          <div style={{ ...styles.statCard, borderColor: pendingReports.length > 0 ? '#e74c3c' : '#f0f0f0' }}>
            <span style={{ ...styles.statNum, color: pendingReports.length > 0 ? '#e74c3c' : '#5c6ac4' }}>
              {pendingReports.length}
            </span>
            <span style={styles.statLabel}>Pending reports</span>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statNum}>{threads.length}</span>
            <span style={styles.statLabel}>Total threads</span>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statNum}>{resolvedReports.length}</span>
            <span style={styles.statLabel}>Resolved reports</span>
          </div>
        </div>

        {/* Tabs */}
        <div style={styles.tabs}>
          {[
            { key: 'overview',  label: 'Communities' },
            { key: 'reports',   label: `Reports ${pendingReports.length > 0 ? `(${pendingReports.length})` : ''}` },
            { key: 'threads',   label: 'Threads' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                ...styles.tab,
                ...(activeTab === tab.key ? styles.activeTab : {})
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Communities tab */}
        {activeTab === 'overview' && (
          <div style={styles.list}>
            {communities.length === 0 && (
              <div style={styles.empty}>
                You are not a moderator of any community yet.
                <br/>
                <Link to="/communities" style={styles.link}>Create or join a community</Link>
              </div>
            )}
            {communities.map(c => (
              <div key={c.id} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div style={styles.communityIcon}>{c.name[0].toUpperCase()}</div>
                  <div>
                    <Link to={`/communities/${c.id}`} style={styles.cardTitle}>{c.name}</Link>
                    <p style={styles.cardSub}>{c.member_count} members</p>
                  </div>
                  <span style={styles.modBadge}>Moderator</span>
                </div>
                {c.description && <p style={styles.cardDesc}>{c.description}</p>}
                <div style={styles.cardActions}>
                  <Link to={`/communities/${c.id}`} style={styles.actionBtn}>View community</Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Reports tab */}
        {activeTab === 'reports' && (
          <div>
            {reports.length === 0 && (
              <div style={styles.empty}>No reports yet across your communities.</div>
            )}

            {pendingReports.length > 0 && (
              <>
                <h3 style={styles.sectionTitle}>Pending ({pendingReports.length})</h3>
                <div style={styles.list}>
                  {pendingReports.map(report => (
                    <div key={report.id} style={{ ...styles.card, borderLeft: '3px solid #e74c3c' }}>
                      <div style={styles.reportHeader}>
                        <div>
                          <span style={styles.reasonBadge}>{report.reason}</span>
                          <span style={styles.communityTag}>{report.community_name}</span>
                        </div>
                        <span style={styles.reportDate}>
                          {new Date(report.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {report.description && (
                        <p style={styles.reportDesc}>{report.description}</p>
                      )}
                      <p style={styles.reportMeta}>
                        Target: <strong>{report.target_type}</strong>
                      </p>
                      <div style={styles.reportActions}>
                        <button
                          onClick={() => handleResolveReport(report.id, 'resolved')}
                          style={styles.resolveBtn}
                        >
                          Mark resolved
                        </button>
                        <button
                          onClick={() => handleResolveReport(report.id, 'dismissed')}
                          style={styles.dismissBtn}
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {resolvedReports.length > 0 && (
              <>
                <h3 style={{ ...styles.sectionTitle, marginTop: '1.5rem' }}>
                  Resolved ({resolvedReports.length})
                </h3>
                <div style={styles.list}>
                  {resolvedReports.map(report => (
                    <div key={report.id} style={{ ...styles.card, opacity: 0.7 }}>
                      <div style={styles.reportHeader}>
                        <div>
                          <span style={styles.reasonBadge}>{report.reason}</span>
                          <span style={{
                            ...styles.communityTag,
                            background: report.status === 'resolved' ? '#f0fff4' : '#f9f9f9',
                            color: report.status === 'resolved' ? '#27ae60' : '#888',
                          }}>
                            {report.status}
                          </span>
                        </div>
                        <span style={styles.reportDate}>
                          {new Date(report.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Threads tab */}
        {activeTab === 'threads' && (
          <div style={styles.list}>
            {threads.length === 0 && (
              <div style={styles.empty}>No threads in your communities yet.</div>
            )}
            {threads.map(thread => (
              <div key={thread.id} style={styles.card}>
                <div style={styles.threadHeader}>
                  <div style={{ flex: 1 }}>
                    <Link to={`/threads/${thread.id}`} style={styles.threadTitle}>
                      {thread.title}
                    </Link>
                    <div style={styles.threadMeta}>
                      <span>@{thread.author_name}</span>
                      <span>·</span>
                      <span>{thread.community_name}</span>
                      <span>·</span>
                      <span>❤️ {thread.like_count}</span>
                      <span>·</span>
                      <span>💬 {thread.comment_count}</span>
                    </div>
                  </div>
                  <div style={styles.threadActions}>
                    <Link to={`/threads/${thread.id}`} style={styles.viewBtn}>View</Link>
                    <button
                      onClick={() => handleDeleteThread(thread.id)}
                      style={styles.deleteBtn}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}

const styles = {
  container:    { maxWidth: '900px', margin: '0 auto' },
  center:       { textAlign: 'center', padding: '3rem', color: '#888' },
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' },
  title:        { fontSize: '1.75rem', fontWeight: '700', margin: 0 },
  sub:          { color: '#888', marginTop: '0.25rem' },
  error:        { background: '#fff0f0', color: '#c0392b', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' },
  statsRow:     { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' },
  statCard:     { background: '#fff', borderRadius: '10px', padding: '1.25rem', textAlign: 'center', border: '1px solid #f0f0f0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  statNum:      { display: 'block', fontSize: '2rem', fontWeight: '800', color: '#5c6ac4' },
  statLabel:    { fontSize: '0.78rem', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em' },
  tabs:         { display: 'flex', gap: '0.25rem', borderBottom: '2px solid #f0f0f0', marginBottom: '1.5rem' },
  tab:          { padding: '0.65rem 1.1rem', border: 'none', background: 'transparent', color: '#888', fontWeight: '600', fontSize: '0.9rem', cursor: 'pointer', borderBottom: '2px solid transparent', marginBottom: '-2px' },
  activeTab:    { color: '#5c6ac4', borderBottomColor: '#5c6ac4' },
  list:         { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  card:         { background: '#fff', borderRadius: '10px', padding: '1.25rem', border: '1px solid #f0f0f0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  cardHeader:   { display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' },
  communityIcon:{ width: '44px', height: '44px', borderRadius: '10px', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.1rem', flexShrink: 0 },
  cardTitle:    { fontWeight: '700', color: '#1a1a1a', textDecoration: 'none', fontSize: '1rem', display: 'block' },
  cardSub:      { color: '#888', fontSize: '0.82rem', margin: '0.2rem 0 0' },
  modBadge:     { background: '#fef3e2', color: '#e67e22', padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600', border: '1px solid #fde0a0', marginLeft: 'auto' },
  cardDesc:     { color: '#555', fontSize: '0.9rem', marginBottom: '0.75rem' },
  cardActions:  { display: 'flex', gap: '0.5rem' },
  actionBtn:    { padding: '0.4rem 0.9rem', borderRadius: '6px', background: '#f0f4ff', color: '#5c6ac4', border: '1px solid #dde3f8', fontWeight: '600', fontSize: '0.85rem', textDecoration: 'none' },
  empty:        { textAlign: 'center', padding: '3rem', color: '#888', lineHeight: '2' },
  link:         { color: '#5c6ac4', fontWeight: '600' },
  sectionTitle: { fontSize: '0.9rem', fontWeight: '700', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' },
  reportHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' },
  reasonBadge:  { background: '#fff0f0', color: '#c0392b', padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600', marginRight: '0.5rem' },
  communityTag: { background: '#f0f4ff', color: '#5c6ac4', padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600' },
  reportDate:   { color: '#aaa', fontSize: '0.8rem' },
  reportDesc:   { color: '#555', fontSize: '0.9rem', marginBottom: '0.5rem' },
  reportMeta:   { color: '#888', fontSize: '0.85rem', marginBottom: '0.75rem' },
  reportActions:{ display: 'flex', gap: '0.5rem' },
  resolveBtn:   { padding: '0.4rem 0.9rem', borderRadius: '6px', border: 'none', background: '#f0fff4', color: '#27ae60', fontWeight: '600', cursor: 'pointer', fontSize: '0.85rem' },
  dismissBtn:   { padding: '0.4rem 0.9rem', borderRadius: '6px', border: '1px solid #e0e0e0', background: '#fff', color: '#888', fontWeight: '600', cursor: 'pointer', fontSize: '0.85rem' },
  threadHeader: { display: 'flex', alignItems: 'flex-start', gap: '1rem' },
  threadTitle:  { fontWeight: '700', color: '#1a1a1a', textDecoration: 'none', fontSize: '0.95rem', display: 'block', marginBottom: '0.35rem' },
  threadMeta:   { display: 'flex', gap: '0.5rem', fontSize: '0.82rem', color: '#aaa', flexWrap: 'wrap' },
  threadActions:{ display: 'flex', gap: '0.5rem', flexShrink: 0 },
  viewBtn:      { padding: '0.35rem 0.8rem', borderRadius: '6px', background: '#f0f4ff', color: '#5c6ac4', fontWeight: '600', fontSize: '0.82rem', textDecoration: 'none', border: '1px solid #dde3f8' },
  deleteBtn:    { padding: '0.35rem 0.8rem', borderRadius: '6px', background: '#fff0f0', color: '#c0392b', fontWeight: '600', fontSize: '0.82rem', border: '1px solid #f5c6c6', cursor: 'pointer' },
}