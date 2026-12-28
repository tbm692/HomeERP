import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useI18n } from '../hooks/useI18n';
import { useState } from 'react';

/* ---------- Icon components ---------- */
function HomeIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}
function StockIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 7h10v10H7z" />
      <path d="M7 10v4M10 7h4" />
    </svg>
  );
}
function ActivityIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}
function ScannerIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}
function AlertIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}
function ChartIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}
function AreaChartIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}
function TrendingUpIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  );
}
function ShoppingCartIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </svg>
  );
}
function ClipboardListIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 7h8a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
      <path d="M9 3h6a1 1 0 0 1 1 1v6" />
      <path d="M8 13h6" />
      <path d="M8 17h6" />
    </svg>
  );
}
function FileTextIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}
function WifiIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.55a11 11 0 0 1 14.08 0" />
      <path d="M1.42 9a16 16 0 0 1 21.16 0" />
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
      <line x1="12" y1="15" x2="12" y2="13" />
    </svg>
  );
}
function SignalIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12v2" />
      <path d="M19 8v8" />
      <path d="M17 4v12" />
    </svg>
  );
}
function DeviceIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="12" rx="2" ry="2" />
      <line x1="12" y1="17" x2="12" y2="17" />
    </svg>
  );
}
function FolderIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 20v-6a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v16a4 4 0 0 0 4 4h14a4 4 0 0 0 4-4v-6z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  );
}
function PackageIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16.5 6v12" />
      <path d="M3 6h18" />
      <polyline points="8 2 12 6 16 2" />
      <polyline points="12 6 8 10 16 10" />
    </svg>
  );
}
function TagIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}
function RulerIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 7h-3" />
      <path d="M15 7h-4" />
      <path d="M3 7H1" />
      <path d="M7 7l2.5 8" />
      <path d="M17 7l2 8" />
      <path d="M17 3v4" />
      <path d="M7 3v4" />
    </svg>
  );
}
function StoreIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <path d="M2 10h20" />
      <path d="M6 10V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5" />
      <path d="M18 10v12" />
      <path d="M6 10v12" />
    </svg>
  );
}
function SettingsIcon(props: { size?: number }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83l.06.06a2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0l-.06-.06a2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1h-2a2 2 0 0 1-2-2v-.09A2 2 0 0 1 4 9a2 2 0 0 1 2-2h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0l.06.06a2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0l.06.06a2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1h2a2 2 0 0 1 2 2v.09a2 2 0 0 1 2 2h.09a2 2 0 0 1 2-2h.09a1.65 1.65 0 0 0 1.51-1v.09a1.65 1.65 0 0 0-1 1.51z" />
    </svg>
  );
}

/* ---------- Navigation model ---------- */
type NavIcon = React.FC<{ size?: number }>;
type NavItem = { path: string; label: string; icon: NavIcon };
type NavGroup = { kind: 'group'; group: string; label: string; icon: NavIcon; items: NavItem[] };
type NavSection = { kind: 'section'; path: string; label: string; icon: NavIcon };

type NavEntry = NavGroup | NavSection;

/* ---------- Layout ---------- */
export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isGroupExpanded = (group: string) =>
    expandedGroups[group] === undefined ? true : expandedGroups[group];

  const navigation: NavEntry[] = [
    { kind: 'section', path: '/', label: t('nav.dashboard'), icon: HomeIcon },
    {
      kind: 'group', group: 'wms', label: t('nav.wms'), icon: StockIcon,
      items: [
        { path: '/scanner', label: t('nav.scanBarcode'), icon: ScannerIcon },
        { path: '/stock', label: t('nav.stock'), icon: StockIcon },
        { path: '/stock-movements', label: t('nav.stockMovements'), icon: ActivityIcon },
        { path: '/low-stock', label: t('nav.lowStock'), icon: AlertIcon }
      ]
    },
    {
      kind: 'group', group: 'statistics', label: t('nav.statistics'), icon: ChartIcon,
      items: [
        { path: '/stats/overview', label: t('nav.statOverview'), icon: AreaChartIcon },
        { path: '/stats/predictions', label: t('nav.statPredictions'), icon: TrendingUpIcon }
      ]
    },
    {
      kind: 'group', group: 'purchasing', label: t('nav.purchasing'), icon: ShoppingCartIcon,
      items: [
        { path: '/purchases', label: t('nav.purchases'), icon: ClipboardListIcon },
        { path: '/orders', label: t('nav.orders'), icon: FileTextIcon }
      ]
    },
    {
      kind: 'group', group: 'smart-home', label: t('nav.smartHome'), icon: WifiIcon,
      items: [
        { path: '/mqtt', label: t('nav.mqtt'), icon: SignalIcon },
        { path: '/devices', label: t('nav.devices'), icon: DeviceIcon }
      ]
    },
    {
      kind: 'group', group: 'catalog', label: t('nav.catalog'), icon: FolderIcon,
      items: [
        { path: '/products', label: t('nav.products'), icon: PackageIcon },
        { path: '/categories', label: t('nav.categories'), icon: TagIcon },
        { path: '/units', label: t('nav.units'), icon: RulerIcon },
        { path: '/stores', label: t('nav.stores'), icon: StoreIcon }
      ]
    },
    { kind: 'section', path: '/settings', label: t('nav.settings'), icon: SettingsIcon }
  ];

  return (
    <div className="homeerp-layout">
      <header className="homeerp-topbar">
        <div className="homeerp-topbar-left">
          <button
            type="button"
            className="homeerp-menu-btn"
            onClick={() => setMobileMenuOpen(prev => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={t('nav.toggleMenu')}
            title={t('nav.toggleMenu')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <span className="homeerp-logo">{t('app.name')}</span>
        </div>
        <div className="homeerp-topbar-right">
          <button type="button" className="homeerp-icon-btn" onClick={toggle} aria-label={t('nav.toggleTheme')} title={t('nav.toggleTheme')}>
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <span className="homeerp-user-name">{user?.name}</span>
          <button type="button" className="homeerp-logout-btn" onClick={handleLogout}>
            {t('nav.logout')}
          </button>
        </div>
      </header>

      <div className="homeerp-body">
        <aside className={`homeerp-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <nav className="homeerp-nav" aria-label={t('nav.toggleMenu')}>
            {navigation.map(entry => {
              if (entry.kind === 'section') {
                return (
                  <NavLink
                    key={entry.path}
                    to={entry.path}
                    end={entry.path === '/'}
                    className={({ isActive }) => `homeerp-nav-item ${isActive ? 'homeerp-nav-item-active' : ''}`}
                  >
                    <span className="homeerp-nav-icon"><entry.icon size={16} /></span>
                    <span>{entry.label}</span>
                  </NavLink>
                );
              }
              // kind === 'group'
              const expanded = isGroupExpanded(entry.group);
              return (
                <div key={entry.group} className="homeerp-group">
                  <button
                    type="button"
                    className="homeerp-group-header"
                    onClick={() => setExpandedGroups(prev => ({ ...prev, [entry.group]: !isGroupExpanded(entry.group) }))}
                    aria-expanded={expanded}
                  >
                    <span className="homeerp-group-label">
                      <span className="homeerp-nav-icon"><entry.icon size={14} /></span>
                      {entry.label}
                    </span>
                    <span className="homeerp-group-chevron">{expanded ? '▾' : '▸'}</span>
                  </button>
                  {expanded && (
                    <div className="homeerp-group-body">
                      {entry.items.map(item => (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          end={item.path === '/'}
                          className={({ isActive }) => `homeerp-nav-item ${isActive ? 'homeerp-nav-item-active' : ''}`}
                        >
                          <span className="homeerp-nav-icon"><item.icon size={14} /></span>
                          <span>{item.label}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        <main className="homeerp-main">
          <Outlet />
        </main>
      </div>

      {mobileMenuOpen && (
        <div className="homeerp-mobile-overlay" onClick={() => setMobileMenuOpen(false)} />
      )}

      <style>{`
        .homeerp-layout { display: flex; flex-direction: column; min-height: 100vh; background: var(--bg); color: var(--text); }
        .homeerp-topbar { display: flex; justify-content: space-between; align-items: center; height: 52px; padding: 0 16px; background: var(--bg-elev); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 100; }
        .homeerp-topbar-left { display: flex; align-items: center; gap: 12px; }
        .homeerp-topbar-right { display: flex; align-items: center; gap: 12px; }
        .homeerp-menu-btn { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; background: none; border: none; color: var(--text); cursor: pointer; border-radius: 6px; }
        .homeerp-menu-btn:hover { background: var(--bg-hover); }
        .homeerp-logo { font-size: 1.1rem; font-weight: 700; }
        .homeerp-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; background: none; border: 1px solid var(--border); border-radius: 50%; color: var(--text-dim); cursor: pointer; font-size: 0.8rem; }
        .homeerp-icon-btn:hover { color: var(--accent); border-color: var(--accent); }
        .homeerp-user-name { font-size: 0.85rem; color: var(--text-dim); }
        .homeerp-logout-btn { background: none; border: none; color: var(--text-dim); cursor: pointer; font-size: 0.85rem; padding: 6px 10px; border-radius: 6px; }
        .homeerp-logout-btn:hover { color: var(--accent); background: var(--bg-hover); }
        .homeerp-body { display: flex; flex: 1; }
        .homeerp-sidebar { width: 230px; flex-shrink: 0; border-right: 1px solid var(--border); background: var(--bg-elev); padding: 8px 0; overflow-y: auto; transition: margin-left 200ms ease; }
        .homeerp-nav { display: flex; flex-direction: column; gap: 2px; padding: 0 8px; }
        .homeerp-nav-item { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 6px; color: var(--text-dim); text-decoration: none; font-size: 0.82rem; transition: background 120ms, color 120ms; }
        .homeerp-nav-item:hover { background: var(--bg-hover); color: var(--text); }
        .homeerp-nav-item-active { background: var(--accent-bg); color: var(--accent); font-weight: 500; }
        .homeerp-nav-icon { width: 16px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--text-dim); }
        .homeerp-nav-item-active .homeerp-nav-icon { color: var(--accent); }
        .homeerp-group { margin-bottom: 4px; }
        .homeerp-group-header { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 7px 10px; border: none; background: none; color: var(--text-dim); font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; border-radius: 6px; cursor: pointer; }
        .homeerp-group-header:hover { background: var(--bg-hover); color: var(--text); }
        .homeerp-group-label { display: flex; align-items: center; gap: 8px; }
        .homeerp-group-chevron { font-size: 0.65rem; margin-left: 4px; opacity: 0.7; }
        .homeerp-group-body { display: flex; flex-direction: column; gap: 1px; padding-left: 10px; }
        .homeerp-main { flex: 1; padding: 24px; min-width: 0; }
        .homeerp-mobile-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 90; }
        @media (max-width: 768px) {
          .homeerp-sidebar { position: fixed; top: 52px; left: 0; bottom: 0; z-index: 95; width: 230px; background: var(--bg-elev); transform: translateX(-100%); transition: transform 250ms ease; }
          .homeerp-sidebar.mobile-open { transform: translateX(0); box-shadow: var(--shadow); }
          .homeerp-main { padding: 16px; }
        }
      `}</style>
    </div>
  );
}

export default Layout;
