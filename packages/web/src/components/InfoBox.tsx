type InfoBoxProps = {
  title: string;
  text: string;
  kind?: 'info' | 'success' | 'warning' | 'danger';
};

export function InfoBox({ title, text, kind = 'info' }: InfoBoxProps) {
  const kindStyles = {
    info: {
      backgroundColor: 'var(--bg-elev)',
      border: '1px solid var(--border)',
      padding: '12px 14px',
      margin: '12px 0',
    },
    success: {
      backgroundColor: 'var(--success-bg)',
      border: '1px solid var(--success-bg)',
      padding: '12px 14px',
      margin: '12px 0',
    },
    warning: {
      backgroundColor: 'var(--warning-bg)',
      border: '1px solid var(--warning-bg)',
      padding: '12px 14px',
      margin: '12px 0',
    },
    danger: {
      backgroundColor: 'var(--danger-bg)',
      border: '1px solid var(--danger-bg)',
      padding: '12px 14px',
      margin: '12px 0',
    },
  }[kind] || {
    backgroundColor: 'var(--bg-elev)',
    border: '1px solid var(--border)',
    padding: '12px 14px',
    margin: '12px 0',
  };

  return (
    <div style={kindStyles}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        marginBottom: '8px',
      }}>
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {kind === 'info' && <path d="M12 22s8-5 8-11a8 8 0 0 0-8-11 8 8 0 0 0-8 11 8 8 0 0 0 8 11z" />}
          {kind === 'success' && <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14.5.5 0 0 1 .96 1.33A13.98 13.98 0 0 1 22 4.25a10 10 0 1 1-3.94 7.84 1.5.5 0 0 1-.25.12 7 7 0 0 0-2.45 2.61A7.029 7.029 0 0 0 9 16.18a1.5.5 0 0 1-.25.12 13.98 13.98 0 0 1-3.94-7.84 10 10 0 1 1-3.94-7.84.5.5 0 0 1 .96-1.33 10 10 0 1 1-5.93 9.15z" />}
          {kind === 'warning' && <path d="M12 2s2 9.9 2 10.99A10 10 0 1 0 12 22s8-5.98 8-10.99A10.025 10.025 0 0 0 12 2z" />}
          {kind === 'danger' && <path d="M12 2L15 22h-6l3.5-6.5L12 2zM12 4L9.63 9.06a5 5 0 1 1 7.74-6.88" />}
        </svg>
        <span>{title}</span>
      </div>
      <div style={{ color: 'var(--text-dim)', fontSize: '0.85rem', lineHeight: 1.5 }}>{text}</div>
    </div>
  );
}