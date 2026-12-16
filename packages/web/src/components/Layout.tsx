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

  const navigation = [
    { path: '/', label: t('nav.dashboard'), icon: '📊' },
    { path: '/products', label: t('nav.products'), icon: '📦' },
    { path: '/categories', label: t('nav.categories'), icon: '🏷️' },
    { path: '/units', label: t('nav.units'), icon: '📏' },
    { path: '/stores', label: t('nav.stores'), icon: '🏪' },
    { path: '/settings', label: t('nav.settings'), icon: '⚙️' }
  ];

  return (
    <div style={styles.container}>
      <style>{`
        @media (max-width: 768px) {
          .homeerp-nav {
            display: ${mobileMenuOpen ? 'flex' : 'none'};
            flex-direction: column;
            position: absolute;
            top: 64px;
            left: 0;
            right: 0;
            background-color: var(--bg-elev);
            padding: 16px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
          }
          .homeerp-mobile-menu-button { display: block; }
        }
      `}</style>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={styles.logo}>HomeERP</h1>
          <nav className="homeerp-nav" style={styles.nav} aria-label={t('nav.toggleMenu')}>
            {navigation.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                style={({ isActive }) => ({
                  ...styles.navLink,
                  ...(isActive ? styles.navLinkActive : {})
                })}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div style={styles.headerRight}>
          <button
            onClick={toggle}
            style={styles.themeButton}
            aria-label={t('nav.toggleTheme')}
            title={t('nav.toggleTheme')}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <div style={styles.userMenu}>
            <span style={styles.userName}>{user?.name}</span>
            <button onClick={handleLogout} style={styles.logoutButton}>
              {t('nav.logout')}
            </button>
          </div>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="homeerp-mobile-menu-button"
            style={styles.mobileMenuButton}
            aria-expanded={mobileMenuOpen}
            aria-label={t('nav.toggleMenu')}
          >
            ☰
          </button>
        </div>
      </header>
      <main style={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'var(--bg)',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 24px',
    height: '64px',
    backgroundColor: 'var(--bg-elev)',
    boxShadow: '0 1px 3px var(--shadow)',
    position: 'sticky',
    top: 0,
    zIndex: 100
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '24px'
  },
  logo: {
    margin: 0,
    fontSize: '1.5rem',
    fontWeight: 600,
    color: 'var(--accent)'
  },
  nav: {
    display: 'flex',
    gap: '8px'
  },
  navLink: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 16px',
    borderRadius: '8px',
    color: 'var(--text-dim)',
    textDecoration: 'none',
    fontSize: '0.9rem',
    fontWeight: 500,
    transition: 'all 0.2s'
  },
  navLinkActive: {
    backgroundColor: 'var(--accent-bg)',
    color: 'var(--accent)'
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px'
  },
  userMenu: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px'
  },
  userName: {
    fontSize: '0.9rem',
    color: 'var(--text)'
  },
  themeButton: {
    padding: '6px 10px',
    background: 'none',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '1rem',
    lineHeight: 1
  },
  logoutButton: {
    padding: '6px 12px',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    backgroundColor: 'var(--bg-elev)',
    color: 'var(--text-dim)',
    cursor: 'pointer',
    fontSize: '0.85rem',
    transition: 'all 0.2s'
  },
  mobileMenuButton: {
    display: 'none',
    padding: '8px',
    background: 'none',
    border: 'none',
    fontSize: '1.5rem',
    cursor: 'pointer'
  },
  main: {
    flex: 1,
    padding: '24px',
    maxWidth: '1400px',
    width: '100%',
    margin: '0 auto',
    boxSizing: 'border-box'
  }
};