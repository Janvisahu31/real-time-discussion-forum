export default function RoleBadge({ role }) {
  const styles = {
    admin:     { background: '#fde8e8', color: '#c0392b', border: '1px solid #f5c6c6' },
    moderator: { background: '#fef3e2', color: '#e67e22', border: '1px solid #fde0a0' },
    member:    { background: '#e8f4fd', color: '#2980b9', border: '1px solid #c0dff5' },
  }

  return (
    <span style={{
      ...styles[role] || styles.member,
      padding: '2px 10px',
      borderRadius: '20px',
      fontSize: '0.78rem',
      fontWeight: '600',
      textTransform: 'capitalize',
      display: 'inline-block',
    }}>
      {role}
    </span>
  )
}