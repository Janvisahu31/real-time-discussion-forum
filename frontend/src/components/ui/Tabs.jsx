export default function Tabs({ tabs, active, onChange }) {
  return (
    <div style={styles.wrapper}>
      {tabs.map(tab => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          style={{
            ...styles.tab,
            ...(active === tab.key ? styles.activeTab : {})
          }}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span style={{
              ...styles.count,
              ...(active === tab.key ? styles.activeCount : {})
            }}>
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

const styles = {
  wrapper: {
    display: 'flex',
    gap: '0.25rem',
    borderBottom: '2px solid #f0f0f0',
    marginBottom: '1.5rem',
  },
  tab: {
    padding: '0.65rem 1.1rem',
    border: 'none',
    background: 'transparent',
    color: '#888',
    fontWeight: '600',
    fontSize: '0.9rem',
    cursor: 'pointer',
    borderBottom: '2px solid transparent',
    marginBottom: '-2px',
    borderRadius: '0',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    transition: 'color 0.15s',
  },
  activeTab: {
    color: '#5c6ac4',
    borderBottomColor: '#5c6ac4',
  },
  count: {
    background: '#f0f0f0',
    color: '#888',
    borderRadius: '20px',
    padding: '1px 7px',
    fontSize: '0.75rem',
    fontWeight: '700',
  },
  activeCount: {
    background: '#e8ecff',
    color: '#5c6ac4',
  },
}