import { useAuth } from '../context/AuthContext'

/**
 * RoleGuard — only renders children if user has required role
 *
 * Usage:
 * <RoleGuard role="admin">
 *   <AdminOnlyButton />
 * </RoleGuard>
 */
export default function RoleGuard({ role, children }) {
  const { user } = useAuth()
  if (!user) return null
  if (user.role === 'admin') return children        // admin sees everything
  if (role === 'moderator' && user.role === 'moderator') return children
  if (user.role !== role) return null
  return children
}