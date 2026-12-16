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
  // Which groups are expanded (collapsed by default)
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Reddit-style: text-only, no icons/emojis — functional groups
  const navigation = [
    // @ts-ignore
    { group: 'wms', label: t('nav.wms'), items: [
      { path: '/stock', label: t('nav.stock') },
      { path: '/stock-movements', label: t('nav.stockMovements') },
      { path: '/low-stock', label: t('nav.lowStock') }
    ]},
    // @ts-ignore
    { group: 'statistics', label: t('nav.statistics'), items: [
      { path: '/stats/overview', label: t('nav.statOverview') },
      { path: '/stats/predictions', label: t('nav.statPredictions') }
    ]},
    // @ts-ignore
    { group: 'purchasing', label: t('nav.purchasing'), items: [
      { path: '/purchases', label: t('nav.purchases') },
      { path: '/orders', label: t('nav.orders') }
    ]},
    // @ts-ignore
    { group: 'smart-home', label: t('nav.smartHome'), items: [
      { path: '/mqtt', label: t('nav.mqtt') },
      { path: '/devices', label: t('nav.devices') }
    ]},
    // @ts-ignore
    { group: 'catalog', label: t('nav.catalog'), items: [
      { path: '/products', label: t('nav.products') },
      { path: '/categories', label: t('nav.categories') },
      { path: '/units', label: t('nav.units') }
    ]},
    // @ts-ignore
    { path: '/settings', label: t('nav.settings'), isSection: true }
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
            {navigation.map(item => {
              if (item.isSection) {
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    style={({ isActive }) => ({
                      ...styles.navLink,
                      ...(isActive ? styles.navLinkActive : {})
                    })}
                  >
                    {item.label}
                  </NavLink>
                )
              }
              // group header + items
              const groupLabel = item.label;
              const groupItems = item.items || [];
              const isExpanded = expandedGroups.includes(item.group || '');
              return (
                <div key={item.group} style={styles.groupContainer}>
                  <div
                    style={styles.groupHeader}
                    onClick={() => setExpandedGroups(prev => {
                      if (prev.includes(item.group || '')) return prev.filter(g => g !== item.group || '');
                      return [...prev, item.group || ''];
                    })}
                  >
                    {groupLabel}
                  </div>
                  <div style={styles.groupContent}>
                    {isExpanded && groupItems.map(sub => (
                      <NavLink
                        key={sub.path}
                        to={sub.path}
                        end={sub.path === sub.path}
                        onClick={() => setMobileMenuOpen(false)}
                        style={({ isActive }) => ({
                          ...styles.navLink,
                          ...(isActive ? styles.navLinkActive : {})
                        })}
                      >
                        {sub.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              )
            })}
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
          .homeerp-sidebar .groupHeader { cursor: pointer; }
        }
        .homeerp-sidebar .groupContainer { margin-bottom: 8px; }
        .homeerp-sidebar .groupHeader {
          padding: 6px 10px;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-dim);
          border-radius: 4px;
          margin-bottom: 4px;
          cursor: pointer;
          background: var(--bg-elev);
          user-select: none;
        }
        .homeerp-sidebar .groupHeader:hover { background: var(--accent-bg); color: var(--accent); }
        .homeerp-sidebar .groupContent {
          max-height: 0;
          overflow: hidden;
          transition: max-height 0.2s ease-out;
        }
        .homeerp-sidebar .groupContent.expanded {
          max-height: 200px;
          overflow-y: auto;
        }
        .homeerp-sidebar .groupContent NavLink { padding: 6px 10px; font-size: 0.85rem; }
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
