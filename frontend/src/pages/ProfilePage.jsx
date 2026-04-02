import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import Layout from '../components/Layout'
import Tabs from '../components/ui/Tabs'
import ProfileIdentity  from '../components/profile/ProfileIdentity'
import ProfileEditForm  from '../components/profile/ProfileEditForm'
import MyCommunities    from '../components/profile/MyCommunities'
import MyThreads        from '../components/profile/MyThreads'
import AdminPanel       from '../components/profile/AdminPanel'
import api from '../api/axiosInstance'

export default function ProfilePage() {
  const { user }                  = useAuth()
  const [profile,  setProfile]    = useState(null)
  const [loading,  setLoading]    = useState(true)
  const [activeTab, setActiveTab] = useState('profile')

  useEffect(() => { fetchProfile() }, [])

  const fetchProfile = async () => {
    try {
      const { data } = await api.get('/api/users/profile/')
      setProfile(data)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <Layout><div style={styles.center}>Loading...</div></Layout>

  // Build tabs based on role
  const tabs = [
    { key: 'profile',     label: 'My profile'   },
    { key: 'edit',        label: 'Edit profile' },
    { key: 'communities', label: 'Communities'  },
    { key: 'threads',     label: 'My threads'   },
  ]

  // Admin gets extra tab
  if (user?.role === 'admin') {
    tabs.push({ key: 'admin', label: 'Admin panel' })
  }

  return (
    <Layout>
      <div style={styles.container}>

        {/* Page header */}
        <div style={styles.pageHeader}>
          <h1 style={styles.pageTitle}>My profile</h1>
        </div>

        {/* Tabs */}
        <div style={styles.card}>
          <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} />

          {/* Tab content */}
          <div style={styles.tabContent}>
            {activeTab === 'profile'     && <ProfileIdentity profile={profile} />}
            {activeTab === 'edit'        && <ProfileEditForm profile={profile} onSaved={fetchProfile} />}
            {activeTab === 'communities' && <MyCommunities />}
            {activeTab === 'threads'     && <MyThreads />}
            {activeTab === 'admin'       && user?.role === 'admin' && <AdminPanel />}
          </div>
        </div>
      </div>
    </Layout>
  )
}

const styles = {
  container:  { maxWidth: '800px', margin: '0 auto' },
  center:     { padding: '3rem', textAlign: 'center' },
  pageHeader: { marginBottom: '1.5rem' },
  pageTitle:  { fontSize: '1.75rem', fontWeight: '700' },
  card: {
    background: '#fff',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
  },
  tabContent: { paddingTop: '0.5rem' },
}