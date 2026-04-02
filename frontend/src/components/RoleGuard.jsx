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

  // Admin can see everything
  if (user.role === 'admin') return children

  // Check specific role
  if (user.role !== role) return null

  return children
}