import { useAuth } from '../context/AuthContext'

/**
 * RoleGuard — renders children only if user has the required role.
 *
 * role="admin"     → only admins see this
 * role="moderator" → moderators AND admins see this
 * role="member"    → everyone logged in sees this
 */
export default function RoleGuard({ role, children, exact = false }) {
  const { user } = useAuth()

  if (!user) return null

  // exact=true means ONLY that role, not admin override
  if (exact) {
    return user.role === role ? children : null
  }

  // Admin sees everything
  if (user.role === 'admin') return children

  // Moderator sees moderator and member content
  if (user.role === 'moderator' && (role === 'moderator' || role === 'member')) {
    return children
  }

  // Member sees member content
  if (user.role === 'member' && role === 'member') return children

  return null
}