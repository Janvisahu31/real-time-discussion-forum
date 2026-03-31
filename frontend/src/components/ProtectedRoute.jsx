import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  // Still checking if user is logged in
  if (loading) {
    return <div style={{ padding: '2rem' }}>Loading...</div>
  }

  // Not logged in — redirect to login page
  if (!user) {
    return <Navigate to="/login" replace />
  }


  return children
}