import { useState, useEffect } from 'react'
import api from '../api/axiosInstance'

// Global cache so we don't refetch the same users
const profileCache = {}

export function useUserProfiles(userIds = []) {
  const [profiles, setProfiles] = useState({})
  const [loading,  setLoading]  = useState(false)

  useEffect(() => {
    if (!userIds.length) return

    // Filter out IDs we already have cached
    const uncached = userIds.filter(id => id && !profileCache[id])

    if (uncached.length === 0) {
      // All cached — just return from cache
      const result = {}
      userIds.forEach(id => { if (profileCache[id]) result[id] = profileCache[id] })
      setProfiles(result)
      return
    }

    const fetchProfiles = async () => {
      setLoading(true)
      try {
        const { data } = await api.get('/api/users/batch/', {
          params: { ids: uncached.join(',') }
        })

        // Store in cache
        Object.entries(data).forEach(([id, profile]) => {
          profileCache[id] = profile
        })

        // Merge cached + newly fetched
        const result = {}
        userIds.forEach(id => {
          if (profileCache[id]) result[id] = profileCache[id]
        })
        setProfiles(result)
      } catch (err) {
        console.error('Failed to fetch user profiles:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchProfiles()
  }, [userIds.join(',')])

  return { profiles, loading }
}