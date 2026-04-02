import { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout'
import RoleBadge from '../components/ui/RoleBadge'
import threadApi from '../api/threadApi'
import api from '../api/axiosInstance'

const TABS = ['all', 'threads', 'communities', 'users']

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') || ''

  const [query,       setQuery]       = useState(initialQuery)
  const [input,       setInput]       = useState(initialQuery)
  const [activeTab,   setActiveTab]   = useState('all')
  const [loading,     setLoading]     = useState(false)

  const [threads,     setThreads]     = useState([])
  const [communities, setCommunities] = useState([])
  const [users,       setUsers]       = useState([])

  useEffect(() => {
    if (query.trim()) {
      runSearch(query)
    }
  }, [query])

  const runSearch = async (q) => {
    if (!q.trim()) return
    setLoading(true)

    try {
      const [threadsRes, communitiesRes, usersRes] = await Promise.allSettled([
        threadApi.get('/api/threads/search', { params: { q } }),
        threadApi.get('/api/communities/search', { params: { q } }),
        api.get('/api/users/search/', { params: { q } }),
      ])

      setThreads(     threadsRes.status     === 'fulfilled' ? threadsRes.value.data     : [])
      setCommunities( communitiesRes.status === 'fulfilled' ? communitiesRes.value.data : [])
      setUsers(       usersRes.status       === 'fulfilled' ? usersRes.value.data       : [])
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    if (!input.trim()) return
    setQuery(input)
    setSearchParams({ q: input })
  }

  const totalResults = threads.length + communities.length + users.length

  const tabCounts = {
    all         : totalResults,
    threads     : threads.length,
    communities : communities.length,
    users       : users.length,
  }

  return (
    <Layout>
      <div style={styles.container}>

        {/* Search bar */}
        <form onSubmit={handleSearch} style={styles.searchForm}>
          <input
            style={styles.searchInput}
            placeholder="Search threads, communities, people..."
            value={input}
            onChange={e => setInput(e.target.value)}
            autoFocus
          />
          <button type="submit" style={styles.searchBtn}>
            Search
          </button>
        </form>

        {/* No query yet */}
        {!query && (
          <div style={styles.hint}>
            <p style={styles.hintText}>
              Search for threads, communities, or people.
            </p>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div style={styles.center}>Searching...</div>
        )}

        {/* Results */}
        {!loading && query && (
          <>
            {/* Result summary */}
            <div style={styles.summary}>
              {totalResults === 0
                ? `No results for "${query}"`
                : `${totalResults} result${totalResults !== 1 ? 's' : ''} for "${query}"`
              }
            </div>

            {/* Tabs */}
            <div style={styles.tabs}>
              {TABS.map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  style={{
                    ...styles.tab,
                    ...(activeTab === tab ? styles.activeTab : {})
                  }}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  <span style={{
                    ...styles.count,
                    ...(activeTab === tab ? styles.activeCount : {})
                  }}>
                    {tabCounts[tab]}
                  </span>
                </button>
              ))}
            </div>

            {/* All results */}
            {totalResults === 0 && (
              <div style={styles.empty}>
                <div style={styles.emptyIcon}>🔍</div>
                <h3 style={styles.emptyTitle}>No results found</h3>
                <p style={styles.emptySub}>
                  Try different keywords or check your spelling.
                </p>
              </div>
            )}

            {/* Threads section */}
            {(activeTab === 'all' || activeTab === 'threads') && threads.length > 0 && (
              <section style={styles.section}>
                {activeTab === 'all' && (
                  <h2 style={styles.sectionTitle}>Threads</h2>
                )}
                <div style={styles.list}>
                  {threads.map(thread => (
                    <Link
                      key={thread.id}
                      to={`/threads/${thread.id}`}
                      style={styles.threadCard}
                    >
                      <div style={styles.threadTop}>
                        <h3 style={styles.threadTitle}>
                          {highlight(thread.title, query)}
                        </h3>
                        {thread.community_id && (
                          <span style={styles.communityBadge}>
                            Community thread
                          </span>
                        )}
                      </div>
                      <p style={styles.threadPreview}>
                        {thread.content.length > 150
                          ? thread.content.slice(0, 150) + '...'
                          : thread.content
                        }
                      </p>
                      <div style={styles.threadMeta}>
                        <span>@{thread.author_name}</span>
                        <span>❤️ {thread.like_count}</span>
                        <span>💬 {thread.comment_count}</span>
                        {thread.tags?.map(tag => (
                          <span key={tag} style={styles.tag}>#{tag}</span>
                        ))}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Communities section */}
            {(activeTab === 'all' || activeTab === 'communities') && communities.length > 0 && (
              <section style={styles.section}>
                {activeTab === 'all' && (
                  <h2 style={styles.sectionTitle}>Communities</h2>
                )}
                <div style={styles.list}>
                  {communities.map(community => (
                    <Link
                      key={community.id}
                      to={`/communities/${community.id}`}
                      style={styles.communityCard}
                    >
                      <div style={styles.communityIcon}>
                        {community.name[0].toUpperCase()}
                      </div>
                      <div style={styles.communityInfo}>
                        <h3 style={styles.communityName}>
                          {highlight(community.name, query)}
                        </h3>
                        {community.description && (
                          <p style={styles.communityDesc}>
                            {community.description}
                          </p>
                        )}
                        <span style={styles.memberCount}>
                          {community.member_count} members
                        </span>
                      </div>
                      {community.is_member && (
                        <span style={styles.joinedBadge}>Joined</span>
                      )}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Users section */}
            {(activeTab === 'all' || activeTab === 'users') && users.length > 0 && (
              <section style={styles.section}>
                {activeTab === 'all' && (
                  <h2 style={styles.sectionTitle}>People</h2>
                )}
                <div style={styles.list}>
                  {users.map(user => (
                    <Link
                      key={user.id}
                      to={`/users/${user.username}`}
                      style={styles.userCard}
                    >
                      <div style={styles.userAvatar}>
                        {user.username[0].toUpperCase()}
                      </div>
                      <div style={styles.userInfo}>
                        <div style={styles.userTop}>
                          <span style={styles.username}>
                            @{highlight(user.username, query)}
                          </span>
                          <RoleBadge role={user.role} />
                        </div>
                        {user.full_name && (
                          <span style={styles.fullName}>{user.full_name}</span>
                        )}
                        {user.profile?.bio && (
                          <p style={styles.userBio}>
                            {user.profile.bio.length > 100
                              ? user.profile.bio.slice(0, 100) + '...'
                              : user.profile.bio
                            }
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}

// Highlights matching text in results
function highlight(text, query) {
  if (!query || !text) return text
  const parts = text.split(new RegExp(`(${query})`, 'gi'))
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase()
      ? <mark key={i} style={{ background: '#fff3cd', borderRadius: '2px', padding: '0 2px' }}>{part}</mark>
      : part
  )
}

const styles = {
  container:      { maxWidth: '760px', margin: '0 auto' },
  searchForm:     { display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' },
  searchInput:    { flex: 1, padding: '0.85rem 1.25rem', borderRadius: '10px', border: '1.5px solid #e0e0e0', fontSize: '1rem', outline: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  searchBtn:      { padding: '0.85rem 1.75rem', borderRadius: '10px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '700', cursor: 'pointer', fontSize: '1rem' },
  hint:           { textAlign: 'center', padding: '3rem' },
  hintText:       { color: '#888', fontSize: '1rem' },
  center:         { textAlign: 'center', padding: '2rem', color: '#888' },
  summary:        { color: '#888', fontSize: '0.9rem', marginBottom: '1rem' },
  tabs:           { display: 'flex', gap: '0.25rem', borderBottom: '2px solid #f0f0f0', marginBottom: '1.5rem' },
  tab:            { padding: '0.6rem 1rem', border: 'none', background: 'transparent', color: '#888', fontWeight: '600', fontSize: '0.88rem', cursor: 'pointer', borderBottom: '2px solid transparent', marginBottom: '-2px', display: 'flex', alignItems: 'center', gap: '0.4rem' },
  activeTab:      { color: '#5c6ac4', borderBottomColor: '#5c6ac4' },
  count:          { background: '#f0f0f0', color: '#888', borderRadius: '20px', padding: '1px 7px', fontSize: '0.75rem', fontWeight: '700' },
  activeCount:    { background: '#e8ecff', color: '#5c6ac4' },
  empty:          { textAlign: 'center', padding: '3rem' },
  emptyIcon:      { fontSize: '3rem', marginBottom: '0.75rem' },
  emptyTitle:     { fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' },
  emptySub:       { color: '#888' },
  section:        { marginBottom: '2rem' },
  sectionTitle:   { fontSize: '1rem', fontWeight: '700', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' },
  list:           { display: 'flex', flexDirection: 'column', gap: '0.6rem' },
  threadCard:     { display: 'block', background: '#fff', borderRadius: '10px', padding: '1rem 1.25rem', border: '1px solid #f0f0f0', textDecoration: 'none', boxShadow: '0 1px 4px rgba(0,0,0,0.04)' },
  threadTop:      { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.4rem' },
  threadTitle:    { fontWeight: '700', color: '#1a1a1a', fontSize: '1rem', margin: 0 },
  communityBadge: { background: '#f0f4ff', color: '#5c6ac4', padding: '1px 8px', borderRadius: '20px', fontSize: '0.75rem', whiteSpace: 'nowrap', flexShrink: 0 },
  threadPreview:  { color: '#666', fontSize: '0.88rem', lineHeight: '1.5', marginBottom: '0.5rem' },
  threadMeta:     { display: 'flex', gap: '0.75rem', fontSize: '0.8rem', color: '#aaa', flexWrap: 'wrap', alignItems: 'center' },
  tag:            { background: '#f0f4ff', color: '#5c6ac4', padding: '1px 7px', borderRadius: '20px', fontSize: '0.75rem' },
  communityCard:  { display: 'flex', alignItems: 'center', gap: '1rem', background: '#fff', borderRadius: '10px', padding: '1rem 1.25rem', border: '1px solid #f0f0f0', textDecoration: 'none', boxShadow: '0 1px 4px rgba(0,0,0,0.04)' },
  communityIcon:  { width: '44px', height: '44px', borderRadius: '10px', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.2rem', flexShrink: 0 },
  communityInfo:  { flex: 1 },
  communityName:  { fontWeight: '700', color: '#1a1a1a', fontSize: '1rem', margin: '0 0 0.2rem' },
  communityDesc:  { color: '#777', fontSize: '0.85rem', margin: '0 0 0.2rem' },
  memberCount:    { color: '#aaa', fontSize: '0.8rem' },
  joinedBadge:    { background: '#f0fff4', color: '#27ae60', padding: '2px 10px', borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600', border: '1px solid #a8e6b8', whiteSpace: 'nowrap' },
  userCard:       { display: 'flex', alignItems: 'flex-start', gap: '0.9rem', background: '#fff', borderRadius: '10px', padding: '1rem 1.25rem', border: '1px solid #f0f0f0', textDecoration: 'none', boxShadow: '0 1px 4px rgba(0,0,0,0.04)' },
  userAvatar:     { width: '44px', height: '44px', borderRadius: '50%', background: '#5c6ac4', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '1.1rem', flexShrink: 0 },
  userInfo:       { flex: 1 },
  userTop:        { display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.2rem' },
  username:       { fontWeight: '700', color: '#1a1a1a', fontSize: '0.95rem' },
  fullName:       { color: '#555', fontSize: '0.85rem', display: 'block', marginBottom: '0.2rem' },
  userBio:        { color: '#888', fontSize: '0.83rem', margin: 0, lineHeight: '1.4' },
}