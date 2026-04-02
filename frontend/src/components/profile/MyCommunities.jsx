export default function MyCommunities() {
  return (
    <div style={styles.empty}>
      <div style={styles.icon}>🏘️</div>
      <h3 style={styles.title}>No communities yet</h3>
      <p style={styles.sub}>Communities you join or create will appear here.</p>
      <button style={styles.btn}>Browse communities</button>
    </div>
  )
}

const styles = {
  empty: { textAlign: 'center', padding: '3rem 1rem' },
  icon:  { fontSize: '3rem', marginBottom: '1rem' },
  title: { fontSize: '1.2rem', fontWeight: '700', marginBottom: '0.5rem' },
  sub:   { color: '#888', marginBottom: '1.5rem' },
  btn:   { padding: '0.65rem 1.5rem', borderRadius: '8px', border: 'none', background: '#5c6ac4', color: '#fff', fontWeight: '600', cursor: 'pointer' },
}