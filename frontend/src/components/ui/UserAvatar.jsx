/**
 * UserAvatar — shows avatar image or initial fallback.
 * Fetches from auth service via useUserProfiles hook.
 *
 * Usage:
 * <UserAvatar userId={thread.author_id} username={thread.author_name} size={32} />
 */
export default function UserAvatar({ avatar, username, size = 32 }) {
  const initial = username?.[0]?.toUpperCase() || '?'

  const containerStyle = {
    width       : size,
    height      : size,
    borderRadius: '50%',
    flexShrink  : 0,
    overflow    : 'hidden',
    background  : '#5c6ac4',
    display     : 'flex',
    alignItems  : 'center',
    justifyContent: 'center',
    color       : '#fff',
    fontWeight  : '700',
    fontSize    : size * 0.4,
  }

  if (avatar) {
    return (
      <div style={containerStyle}>
        <img
          src={avatar}
          alt={username}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          onError={e => {
            // If image fails to load show initial instead
            e.target.style.display = 'none'
            e.target.parentNode.innerHTML = initial
          }}
        />
      </div>
    )
  }

  return <div style={containerStyle}>{initial}</div>
}