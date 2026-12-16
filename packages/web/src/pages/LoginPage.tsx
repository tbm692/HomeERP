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
        <h1 style={styles.title}>{t('app.name')}</h1>
        <p style={styles.subtitle}>{t('login.title')}</p>
        
        {error && <div style={styles.error}>{error}</div>}
        
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label htmlFor="email" style={styles.label}>{t('login.email')}</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              style={styles.input}
              required
              autoComplete="email"
              disabled={loading}
            />
          </div>
          
          <div style={styles.field}>
            <label htmlFor="password" style={styles.label}>{t('login.password')}</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={styles.input}
              required
              autoComplete="current-password"
              disabled={loading}
            />
          </div>
          
          <button type="submit" style={styles.button} disabled={loading}>
            {loading ? t('login.submitting') : t('login.submit')}
          </button>
        </form>

        <p style={styles.hint}>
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
    maxWidth: '400px',
    padding: '40px',
    backgroundColor: 'var(--bg-elev)',
    borderRadius: '12px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
  },
  title: {
    margin: '0 0 8px',
    fontSize: '2rem',
    fontWeight: 600,
    color: 'var(--accent)',
    textAlign: 'center'
  },
  subtitle: {
    margin: '0 0 32px',
    color: 'var(--text-dim)',
    textAlign: 'center'
  },
  error: {
    marginBottom: '16px',
    padding: '12px',
    backgroundColor: 'var(--danger-bg)',
    color: 'var(--danger)',
    borderRadius: '8px',
    fontSize: '0.9rem'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  label: {
    fontSize: '0.85rem',
    fontWeight: 500,
    color: 'var(--text)'
  },
  input: {
    padding: '12px',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    fontSize: '1rem',
    transition: 'border-color 0.2s, box-shadow 0.2s'
  },
  button: {
    marginTop: '8px',
    padding: '14px',
    backgroundColor: 'var(--accent)',
    color: 'var(--bg-elev)',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1rem',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background-color 0.2s'
  },
  hint: {
    marginTop: '24px',
    textAlign: 'center',
    fontSize: '0.8rem',
    color: 'var(--text-faint)'
  }
};