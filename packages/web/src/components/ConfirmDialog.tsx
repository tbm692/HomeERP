import { ReactNode } from 'react';

interface ConfirmDialogProps {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
}

export function ConfirmDialog({ title, message, onConfirm, onCancel, loading, confirmText = 'Bestätigen', cancelText = 'Abbrechen', variant = 'danger' }: ConfirmDialogProps) {
  return (
    <div style={styles.overlay} onClick={onCancel}>
      <div style={styles.modal} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div style={styles.header}>
          <h2 id="dialog-title" style={styles.title}>{title}</h2>
        </div>
        <div style={styles.content}>
          <p style={styles.message}>{message}</p>
        </div>
        <div style={styles.actions}>
          <button onClick={onCancel} disabled={loading} style={styles.cancelButton}>{cancelText}</button>
          <button onClick={onConfirm} disabled={loading} style={{ ...styles.confirmButton, ...(variant === 'danger' ? styles.dangerButton : {}) }}>
            {loading ? '...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', zIndex: 1000 },
  modal: { backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '400px', boxShadow: '0 8px 32px rgba(0,0,0,0.2)', overflow: 'hidden' },
  header: { padding: '20px 24px', borderBottom: '1px solid #eee' },
  title: { margin: 0, fontSize: '1.1rem', fontWeight: 600, color: '#333' },
  content: { padding: '24px' },
  message: { margin: 0, color: '#333', lineHeight: 1.5 },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', padding: '16px 24px', borderTop: '1px solid #eee' },
  cancelButton: { padding: '10px 20px', border: '1px solid #ddd', borderRadius: '8px', backgroundColor: '#fff', color: '#333', cursor: 'pointer', fontSize: '0.9rem' },
  confirmButton: { padding: '10px 20px', border: 'none', borderRadius: '8px', backgroundColor: '#1976d2', color: '#fff', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 },
  dangerButton: { backgroundColor: '#ef5350' }
};