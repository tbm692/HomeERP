import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useI18n } from '../hooks/useI18n';
import { useState } from 'react';
import { InfoBox } from '../components/InfoBox';

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Which groups are expanded (collapsed by default)
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const [showConnectModal, setShowConnectModal] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Professional sidebar with small icons + collapsible groups
  const navigation = [
    // @ts-ignore
    { group: 'wms', label: t('nav.wms'), icon: 'M8 12h.01M12 12h.01M16 12h.01M2 4h20v2H2V4zm0 8h20v2H2V12zm0 8h20v2H2v-2zm-5-18l3.07 7H5.93L2 10zM8 20h8l2-7H7L8 3z', items: [
      { path: '/stock', label: t('nav.stock') },
      { path: '/stock-movements', label: t('nav.stockMovements') },
      { path: '/low-stock', label: t('nav.lowStock') }
    ]},
    // @ts-ignore
    { group: 'statistics', label: t('nav.statistics'), icon: 'M12 3v2m0 8v2m0 8v2m-6-6h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2z', items: [
      { path: '/stats/overview', label: t('nav.statOverview') },
      { path: '/stats/predictions', label: t('nav.statPredictions') }
    ]},
    // @ts-ignore
    { group: 'purchasing', label: t('nav.purchasing'), icon: 'M13.875 11h2.25m0 4h-2.25M8.85 6l2.85 6M2.15 6l-2.85 6M8.85 18l2.85-6M2.15 18l-2.85-6', items: [
      { path: '/purchases', label: t('nav.purchases') },
      { path: '/orders', label: t('nav.orders') }
    ]},
    // @ts-ignore
    { group: 'smart-home', label: t('nav.smartHome'), icon: 'M9.172 5.172a4 4 0 0 1 5.656 0L12 6.293l7 7a2 2 0 0 1-2.828 2.828L12 9.293l-5 5a2 2 0 0 1-2.828-2.828L4.707 15H3v-2h1.707z', items: [
      { path: '/mqtt', label: t('nav.mqtt') },
      { path: '/devices', label: t('nav.devices') }
    ]},
    // @ts-ignore
    { group: 'catalog', label: t('nav.catalog'), icon: 'M12 3vM7.5 3 15 3v6.586m0 0A5.97 5.97 0 0 1 12 22a5.97 5.97 0 0 1-3.136-1.837M12 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', items: [
      { path: '/products', label: t('nav.products') },
      { path: '/categories', label: t('nav.categories') },
      { path: '/units', label: t('nav.units') }
    ]},
    // @ts-ignore
    { group: 'connections', label: t('nav.connections'), icon: 'M5 12h14', items: [
      { path: '/mqtt', label: t('nav.mqtt') },
      { path: '/devices', label: t('nav.devices') }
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
            <span>{t('nav.menu')}</span>
          </button>
          <span style={styles.logo}>{t('app.name')}</span>
        </div>
        <div style={styles.topbarRight}>
          <button onClick={toggle} style={styles.iconButton} aria-label={t('nav.toggleTheme')} title={t('nav.toggleTheme')}>
            {theme === 'dark' ? '○' : '●'}
          </button>
          <span style={styles.userName}>{user?.name}</span>
          <button onClick={() => setShowConnectModal(true)} style={styles.textButton}>
            {t('nav.connect')}
          </button>
          <button onClick={handleLogout} style={styles.textButton}>{t('nav.logout')}</button>
        </div>
      </header>

      <div style={styles.body}>
        {/* Left sidebar, professional Reddit-style */}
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
              const groupIcon = item.icon || '';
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
                    {groupIcon ? (
                      <svg
                        width={16}
                        height={16}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        style={{ marginRight: '6px', flexShrink: 0 }}
                      >
                        <path d={groupIcon} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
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

      {/* Connect modal */}
      {showConnectModal && (
        <div style={styles.connectModalOverlay} onClick={() => setShowConnectModal(false)}>
          <div style={styles.connectModal} onClick={e => e.stopPropagation()}>
            <div style={styles.connectModalHeader}>
              <h2 style={styles.connectModalTitle}>{t('settings.connections')}</h2>
              <button onClick={() => setShowConnectModal(false)} style={styles.connectModalClose}>×</button>
            </div>
            <div style={styles.connectModalContent}>
              <InfoBox
                title={t('settings.alexaTutorialTitle')}
                text={t('settings.alexaTutorialText')}
                kind="info"
              />
              <div style={{ margin: '16px 0', color: 'var(--text-dim)' }}>
                <p>{t('settings.mqttBroker')}</p>
                <input type="text" value="mqtt://localhost:1883" onChange={() => {}} style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' }} readOnly />
              </div>
              <div style={{ margin: '16px 0', color: 'var(--text-dim)' }}>
                <p>{t('settings.mqttTopic')}</p>
                <input type="text" value="homeerp/shopping/#" onChange={() => {}} style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' }} readOnly />
              </div>
              <div style={{ margin: '16px 0' }}>
                <label style={{ display: 'block', marginBottom: '8px' }}>{t('settings.alexaEnabled')}</label>
                <label style={styles.switch}>
                  <input type="checkbox" readOnly />
                  <span style={{ backgroundColor: 'var(--border)' }}>
                    <span style={{ transform: 'translateX(2px)' }} />
                  </span>
                </label>
              </div>
              <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                <button onClick={() => setShowConnectModal(false)} style={{ padding: '8px 16px', border: '1px solid var(--border)', borderRadius: '6px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer' }}>Cancel</button>
                <button style={{ padding: '8px 16px', border: 'none', borderRadius: '6px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', cursor: 'pointer', fontWeight: 500 }}>{t('settings.save')}</button>
              </div>
            </div>
          </div>
        </div>
      )}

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
          padding: 8px 10px;
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--text-dim);
          border-radius: 6px;
          margin-bottom: 2px;
          cursor: pointer;
          background: var(--bg-elev);
          display: flex;
          align-items: center;
          gap: 6px;
          user-select: none;
          transition: background 0.15s, color 0.15s;
        }
        .homeerp-sidebar .groupHeader:hover {
          background: var(--accent-bg);
          color: var(--accent);
        }
        .homeerp-sidebar .groupHeader svg {
          color: var(--text-dim);
          flexShrink: 0;
        }
        .homeerp-sidebar .groupHeader:hover svg {
          color: var(--accent);
        }
        .homeerp-sidebar .groupContent {
          max-height: 0;
          overflow: hidden;
          transition: max-height 0.25s cubic-bezier(0.4, 0, 0.2, 1),
                     padding 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .homeerp-sidebar .groupContent.expanded {
          max-height: 250px;
          padding-top: 8px;
          padding-bottom: 8px;
        }
        .homeerp-sidebar .groupContent NavLink {
          padding: 6px 10px;
          font-size: 0.82rem;
          border-radius: 4px;
          color: var(--text);
          text-decoration: none;
          display: block;
          transition: background 0.12s, color 0.12s;
        }
        .homeerp-sidebar .groupContent NavLink:hover {
          background: var(--bg-elev);
          color: var(--accent);
        }
        .homeerp-sidebar .groupContent NavLink.active {
          background: var(--accent-bg);
          color: var(--accent);
          fontWeight: 550;
        }
        .homeerp-sidebar .groupContent NavLink:focus-visible {
          outline: 1px solid var(--accent);
          outline-offset: 2px;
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
  topbarLeft: { display: 'flex', alignItems: 'center', gap: '8px' },
  topbarRight: { display: 'flex', alignItems: 'center', gap: '8px' },
  menuButton: {
    display: 'flex',
    background: 'none',
    border: 'none',
    color: 'var(--text)',
    fontSize: '1rem',
    cursor: 'pointer',
    padding: '4px 8px',
    alignItems: 'center',
    gap: '4px'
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
    padding: '14px 6px',
    position: 'sticky',
    top: '48px',
    alignSelf: 'flex-start',
    height: 'calc(100vh - 48px)',
    backgroundColor: 'var(--bg)',
    fontSize: '0.78rem'
  },
  nav: { display: 'flex', flexDirection: 'column', gap: '1px' },
  navLink: {
    display: 'block',
    padding: '10px 16px',
    borderRadius: '8px',
    color: 'var(--text-dim)',
    textDecoration: 'none',
    fontSize: '1rem',
    fontWeight: 500,
    textAlign: 'left',
    cursor: 'pointer'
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
  },
  // Connect modal styles
  connectModalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000
  },
  connectModal: {
    backgroundColor: 'var(--bg-elev)',
    borderRadius: '12px',
    width: '90%',
    maxWidth: '400px',
    boxShadow: '0 8px 32px var(--shadow)',
    overflow: 'hidden',
    animation: 'modalIn 0.3s ease-out'
  },
  connectModalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 24px',
    borderBottom: '1px solid var(--border)',
  },
  connectModalTitle: {
    margin: 0,
    fontSize: '1.25rem',
    fontWeight: 600,
    color: 'var(--text)'
  },
  connectModalClose: {
    background: 'none',
    border: 'none',
    fontSize: '1.5rem',
    cursor: 'pointer',
    color: 'var(--text-faint)',
    padding: '0 8px'
  },
  connectModalContent: {
    padding: '24px',
    textAlign: 'left'
  }
};
