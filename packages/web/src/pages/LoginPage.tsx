import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { formatApiError } from '../lib/api';
import { useI18n } from '../hooks/useI18n';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from?.pathname || '/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h1 style={styles.cardTitle}>{t('app.name')}</h1>
          <p style={styles.cardSubtitle}>{t('login.title')}</p>
        </div>
        
        {error && <div style={styles.errorBanner}>{error}</div>}
        
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.formGroup}>
            <label htmlFor="username" style={styles.formLabel}>{t('login.username')}</label>
            <input
              id="username"
              type="text"
              value={email}
              onChange={e => setEmail(e.target.value)}
              style={styles.formInput}
              required
              autoComplete="username"
              disabled={loading}
            />
          </div>
          
          <div style={styles.formGroup}>
            <label htmlFor="password" style={styles.formLabel}>{t('login.password')}</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={styles.formInput}
              required
              autoComplete="current-password"
              disabled={loading}
            />
          </div>
          
          <div style={styles.formActions}>
            <button type="submit" style={styles.btnPrimary} disabled={loading}>
              {loading ? t('login.submitting') : t('login.submit')}
            </button>
          </div>
        </form>

        <p style={styles.formHint}>
          {t('login.hint')}
        </p>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'var(--bg)',
    padding: '24px'
  },
  card: {
    width: '100%',
    maxWidth: '440px',
    padding: '48px',
    backgroundColor: 'var(--bg-elev)',
    borderRadius: '16px',
    boxShadow: 'var(--shadow)',
    border: '1px solid var(--border)',
    textAlign: 'center'
  },
  cardHeader: {
    margin: '0 0 32px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px'
  },
  cardTitle: {
    margin: '0',
    fontSize: '2rem',
    fontWeight: 600,
    color: 'var(--accent)',
  },
  cardSubtitle: {
    margin: '0',
    color: 'var(--text-dim)',
    fontSize: '0.95rem',
  },
  errorBanner: {
    margin: '16px 0 24px',
    padding: '12px 16px',
    backgroundColor: 'var(--danger-bg)',
    color: 'var(--danger)',
    borderRadius: '8px',
    fontSize: '0.9rem',
    border: '1px solid var(--danger)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    width: '100%'
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    width: '100%'
  },
  formLabel: {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--text)',
    textAlign: 'left'
  },
  formInput: {
    padding: '12px 14px',
    backgroundColor: 'var(--input-bg)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    fontSize: '1rem',
    color: 'var(--text)',
    transition: 'border-color 120ms, box-shadow 120ms'
  },
  formActions: {
    display: 'flex',
    gap: '8px',
    justifyContent: 'flex-end',
    marginTop: '8px'
  },
  btnPrimary: {
    padding: '12px 24px',
    backgroundColor: 'var(--accent)',
    color: 'var(--bg)',
    border: 'none',
    borderRadius: '10px',
    fontSize: '1rem',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background-color 120ms'
  },
  btnPrimaryHover: {
    backgroundColor: '#56a3ec'
  },
  formHint: {
    marginTop: '24px',
    textAlign: 'center',
    fontSize: '0.8rem',
    color: 'var(--text-faint)'
  }
};