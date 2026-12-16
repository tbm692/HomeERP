import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useI18n } from '../hooks/useI18n';
import { useState } from 'react';

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Reddit-style: text-only, no icons/emojis
  const navigation = [
    { path: '/', label: t('nav.dashboard') },
    { path: '/products', label: t('nav.products') },
    { path: '/categories', label: t('nav.categories') },
    { path: '/units', label: t('nav.units') },
    { path: '/stores', label: t('nav.stores') },
    { path: '/settings', label: t('nav.settings') }
  ];

  return (
    <div style={styles.container}>
      {/* Slim top bar */}
      <header style={styles.topbar}>
        <div style={styles.topbarLeft}>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={styles.menuButton}
            aria-expanded={mobileMenuOpen}
            aria-label={t('nav.toggleMenu')}
          >
            ☰
          </button>
          <span style={styles.logo}>{t('app.name')}</span>
        </div>
        <div style={styles.topbarRight}>
          <button onClick={toggle} style={styles.iconButton} aria-label={t('nav.toggleTheme')} title={t('nav.toggleTheme')}>
            {theme === 'dark' ? '○' : '●'}
          </button>
          <span style={styles.userName}>{user?.name}</span>
          <button onClick={handleLogout} style={styles.textButton}>{t('nav.logout')}</button>
        </div>
      </header>

      <div style={styles.body}>
        {/* Left sidebar, Reddit-style */}
        <aside className={`homeerp-sidebar ${mobileMenuOpen ? 'open' : ''}`} style={styles.sidebar}>
          <nav style={styles.nav} aria-label={t('nav.toggleMenu')}>
            {navigation.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMobileMenuOpen(false)}
                style={({ isActive }) => ({
                  ...styles.navLink,
                  ...(isActive ? styles.navLinkActive : {})
                })}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Main content */}
        <main style={styles.main}>
          <Outlet />
        </main>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .homeerp-sidebar {
            display: none;
            position: fixed;
            top: 48px;
            left: 0;
            bottom: 0;
            width: 220px;
            z-index: 99;
            border-right: 1px solid var(--border);
          }
          .homeerp-sidebar.open { display: block; }
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'var(--bg)',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: '14px'
  },
  topbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: '48px',
    padding: '0 16px',
    backgroundColor: 'var(--bg-elev)',
    borderBottom: '1px solid var(--border)',
    position: 'sticky',
    top: 0,
    zIndex: 100
  },
  topbarLeft: { display: 'flex', alignItems: 'center', gap: '12px' },
  topbarRight: { display: 'flex', alignItems: 'center', gap: '12px' },
  menuButton: {
    display: 'none',
    background: 'none',
    border: 'none',
    color: 'var(--text)',
    fontSize: '1.1rem',
    cursor: 'pointer',
    padding: '4px 8px'
  },
  logo: { fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.02em' },
  iconButton: {
    background: 'none',
    border: '1px solid var(--border)',
    borderRadius: '50%',
    width: '28px',
    height: '28px',
    cursor: 'pointer',
    color: 'var(--text-dim)',
    fontSize: '0.8rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  userName: { fontSize: '0.85rem', color: 'var(--text-dim)' },
  textButton: {
    background: 'none',
    border: 'none',
    color: 'var(--text-dim)',
    cursor: 'pointer',
    fontSize: '0.85rem',
    padding: '4px 8px',
    borderRadius: '4px'
  },
  body: { display: 'flex', flex: 1, maxWidth: '1200px', width: '100%', margin: '0 auto' },
  sidebar: {
    width: '220px',
    flexShrink: 0,
    padding: '16px 8px',
    position: 'sticky',
    top: '48px',
    alignSelf: 'flex-start',
    height: 'calc(100vh - 48px)',
    backgroundColor: 'var(--bg)'
  },
  nav: { display: 'flex', flexDirection: 'column', gap: '2px' },
  navLink: {
    display: 'block',
    padding: '8px 12px',
    borderRadius: '6px',
    color: 'var(--text-dim)',
    textDecoration: 'none',
    fontSize: '0.9rem',
    fontWeight: 500
  },
  navLinkActive: {
    backgroundColor: 'var(--accent-bg)',
    color: 'var(--accent)',
    fontWeight: 600
  },
  main: {
    flex: 1,
    padding: '20px 24px',
    minWidth: 0,
    borderLeft: '1px solid var(--border)'
  }
};
