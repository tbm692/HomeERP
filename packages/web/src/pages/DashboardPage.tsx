import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useI18n } from '../hooks/useI18n';
import type { Product, Category } from '../types/api';
import { formatNumber } from '../lib/format';

export function DashboardPage() {
  const { t } = useI18n();

  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: () => api.get('/v1/catalog/products?limit=100').then(r => r.data.data),
    staleTime: 30_000
  });
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/v1/catalog/categories?limit=100').then(r => r.data.data),
    staleTime: 30_000
  });
  const { data: units } = useQuery({
    queryKey: ['units'],
    queryFn: () => api.get('/v1/catalog/units?limit=100').then(r => r.data.data),
    staleTime: 30_000
  });
  const { data: stores } = useQuery({
    queryKey: ['stores'],
    queryFn: () => api.get('/v1/catalog/stores?limit=100').then(r => r.data.data),
    staleTime: 30_000
  });
  const { data: stock } = useQuery({
    queryKey: ['stock'],
    queryFn: () => api.get('/v1/stock?limit=100').then(r => r.data.data),
    staleTime: 30_000
  });
  const { data: movements } = useQuery({
    queryKey: ['stock-movements'],
    queryFn: () => api.get('/v1/stock/movements?limit=50').then(r => r.data.data),
    staleTime: 30_000
  });

  const productCount = products?.pagination?.total || 0;
  const categoryCount = categories?.pagination?.total || 0;
  const unitCount = units?.pagination?.total || 0;
  const storeCount = stores?.pagination?.total || 0;
  const lowStockCount = stock?.data?.filter((s: any) => s.quantity <= (s.minStockLevel || 0)).length || 0;
  const recentMovementsCount = movements?.data?.length || 0;

  // Define stat cards
  const statCards = [
    { label: t('dashboard.products'), value: formatNumber(productCount), icon: BoxIcon, color: 'var(--accent)', bg: 'var(--accent-bg)', trend: '+12%', positive: true, link: '/products' },
    { label: t('dashboard.categories'), value: formatNumber(categoryCount), icon: TagIcon, color: 'var(--success)', bg: 'var(--success-bg)', trend: '+5%', positive: true, link: '/categories' },
    { label: t('dashboard.units'), value: formatNumber(unitCount), icon: RulerIcon, color: 'var(--warning-text)', bg: 'var(--warning-bg)', trend: '+2%', positive: true, link: '/units' },
    { label: t('dashboard.stores'), value: formatNumber(storeCount), icon: StoreIcon, color: '#ce93d8', bg: '#3a1d45', trend: '+1%', positive: true, link: '/stores' },
    { label: t('dashboard.lowStock'), value: formatNumber(lowStockCount), icon: AlertIcon, color: 'var(--danger)', bg: 'var(--danger-bg)', trend: lowStockCount > 0 ? 'Check' : 'OK', positive: lowStockCount === 0, link: '/low-stock' },
    { label: t('dashboard.recentMovements'), value: formatNumber(recentMovementsCount), icon: ActivityIcon, color: 'var(--accent)', bg: 'var(--accent-bg)', trend: '+24h', positive: true, link: '/stock-movements' }
  ];

  return (
    <div style={styles.page}>
      <header style={styles.pageHeader}>
        <h1 style={styles.pageTitle}>Dashboard</h1>
        <p style={styles.pageSubtitle}>{t('dashboard.subtitle')}</p>
      </header>

      <div style={styles.statsGrid}>
        {statCards.map((card, index) => (
          <StatCard key={index} {...card} />
        ))}
      </div>

      <div style={styles.sectionGrid}>
        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <h2 style={styles.sectionTitle}>Letzte Produkte</h2>
            <a href="/products" style={styles.sectionLink}>{t('common.viewAll')}</a>
          </div>
          <div style={styles.sectionContent}>
            {products?.data?.length ? (
              <ul style={styles.itemList}>
                {products.data.slice(0, 5).map((p: Product) => (
                  <li key={p.id} style={styles.itemRow}>
                    <div style={styles.itemIcon}>
                      <BoxIcon size={18} color="var(--accent)" />
                    </div>
                    <div style={styles.itemInfo}>
                      <span style={styles.itemName}>{p.name}</span>
                      <span style={styles.itemMeta}>{p.sku || '—'}</span>
                    </div>
                    <span style={styles.itemStock}>
                      {p.minStockLevel > 0 ? `≥${p.minStockLevel}` : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={BoxIcon} title="Keine Produkte" description="Füge dein erstes Produkt hinzu" actionLabel="Produkt erstellen" actionHref="/products" />
            )}
          </div>
        </section>

        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <h2 style={styles.sectionTitle}>Kategorien</h2>
            <a href="/categories" style={styles.sectionLink}>{t('common.viewAll')}</a>
          </div>
          <div style={styles.sectionContent}>
            {categories?.data?.length ? (
              <ul style={styles.itemList}>
                {categories.data.slice(0, 5).map((c: Category) => (
                  <li key={c.id} style={styles.itemRow}>
                    <div style={styles.itemIcon}>
                      <TagIcon size={18} color="#81c784" />
                    </div>
                    <div style={styles.itemInfo}>
                      <span style={styles.itemName}>{c.name}</span>
                      <span style={styles.itemMeta}>{c.slug}</span>
                    </div>
                    <span style={styles.itemCount}>{c.parentId || 0}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={TagIcon} title="Keine Kategorien" description="Organisiere deine Produkte" actionLabel="Kategorie erstellen" actionHref="/categories" />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

interface StatCardData {
  label: string;
  value: string;
  icon: React.FC<{ size?: number; color?: string }>;
  color: string;
  bg: string;
  trend: string;
  positive: boolean;
  link: string;
}

function StatCard({ label, value, icon: Icon, color, bg, trend, positive, link }: StatCardData) {
  return (
    <a href={link} style={styles.statCard}>
      <div style={{ ...styles.statIcon, backgroundColor: bg, color }}>
        <Icon size={28} color={color} />
      </div>
      <div style={styles.statValue}>{value}</div>
      <div style={styles.statLabel}>{label}</div>
      <div style={styles.statTrend}>
        <span style={{ ...styles.trendBadge, color: positive ? 'var(--success)' : 'var(--danger)' }}>
          {positive ? '↑' : '↓'} {trend}
        </span>
      </div>
    </a>
  );
}

interface EmptyStateProps {
  icon: React.FC<{ size?: number; color?: string }>;
  title: string;
  description: string;
  actionLabel: string;
  actionHref: string;
}

function EmptyState({ icon: Icon, title, description, actionLabel, actionHref }: EmptyStateProps) {
  return (
    <div style={styles.emptyState}>
      <Icon size={48} color="var(--text-faint)" />
      <h3 style={styles.emptyTitle}>{title}</h3>
      <p style={styles.emptyDescription}>{description}</p>
      <a href={actionHref} style={styles.emptyAction}>
        <PlusIcon size={14} color="var(--bg)" />
        {actionLabel}
      </a>
    </div>
  );
}

/* ---- SVG Icons ---- */
function BoxIcon({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  );
}

function TagIcon({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

function RulerIcon({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 7h-3" /><path d="M15 7h-4" /><path d="M3 7H1" /><path d="M7 7l2.5 8" /><path d="M17 7l2 8" /><path d="M17 3v4" /><path d="M7 3v4" />
    </svg>
  );
}

function StoreIcon({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <path d="M2 10h20" /><path d="M6 10V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5" /><path d="M18 10v12" /><path d="M6 10v12" />
    </svg>
  );
}

function AlertIcon({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function ActivityIcon({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function PlusIcon({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: '0',
    maxWidth: '1200px',
    margin: '0 auto'
  },
  pageHeader: {
    marginBottom: '24px'
  },
  pageTitle: {
    margin: '0 0 4px',
    fontSize: '1.75rem',
    fontWeight: 600,
    color: 'var(--text)',
    letterSpacing: '-0.01em'
  },
  pageSubtitle: {
    margin: 0,
    fontSize: '0.95rem',
    color: 'var(--text-dim)'
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '16px',
    marginBottom: '24px'
  },
  statCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    padding: '20px 16px',
    backgroundColor: 'var(--bg-elev)',
    borderRadius: '12px',
    boxShadow: '0 1px 3px var(--shadow-sm)',
    border: '1px solid var(--border)',
    textDecoration: 'none',
    transition: 'transform 120ms, box-shadow 120ms'
  },
  statIcon: {
    width: '56px',
    height: '56px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '12px',
    flexShrink: 0
  },
  statValue: {
    fontSize: '1.875rem',
    fontWeight: 700,
    color: 'var(--text)',
    lineHeight: 1.2,
    marginBottom: '4px'
  },
  statLabel: {
    fontSize: '0.85rem',
    color: 'var(--text-dim)',
    marginBottom: '10px'
  },
  statTrend: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px'
  },
  trendBadge: {
    fontSize: '0.7rem',
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: '20px'
  },
  sectionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
    gap: '20px'
  },
  section: {
    backgroundColor: 'var(--bg-elev)',
    borderRadius: '12px',
    boxShadow: '0 1px 3px var(--shadow-sm)',
    border: '1px solid var(--border)',
    overflow: 'hidden'
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    borderBottom: '1px solid var(--border)',
    backgroundColor: 'var(--bg-elev-2)'
  },
  sectionTitle: {
    margin: 0,
    fontSize: '0.95rem',
    fontWeight: 600,
    color: 'var(--text)'
  },
  sectionLink: {
    fontSize: '0.8rem',
    color: 'var(--accent)',
    fontWeight: 500,
    padding: '4px 8px',
    borderRadius: '4px'
  },
  sectionContent: {
    padding: '8px 0'
  },
  itemList: {
    margin: 0,
    padding: 0,
    listStyle: 'none'
  },
  itemRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 16px'
  },
  itemIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '36px',
    height: '36px',
    borderRadius: '8px',
    backgroundColor: 'var(--bg-hover)',
    flexShrink: 0
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  itemName: {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--text)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  },
  itemMeta: {
    fontSize: '0.75rem',
    color: 'var(--text-faint)'
  },
  itemStock: {
    fontSize: '0.8rem',
    fontWeight: 600,
    color: 'var(--accent)',
    backgroundColor: 'var(--accent-bg)',
    padding: '2px 8px',
    borderRadius: '20px',
    whiteSpace: 'nowrap'
  },
  itemCount: {
    fontSize: '0.8rem',
    fontWeight: 500,
    color: 'var(--text-dim)',
    backgroundColor: 'var(--bg-hover)',
    padding: '2px 8px',
    borderRadius: '20px'
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '48px 24px',
    textAlign: 'center',
    color: 'var(--text-faint)'
  },
  emptyTitle: {
    margin: '12px 0 4px',
    fontSize: '0.95rem',
    fontWeight: 500,
    color: 'var(--text)'
  },
  emptyDescription: {
    margin: '0 0 16px',
    fontSize: '0.85rem'
  },
  emptyAction: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 16px',
    backgroundColor: 'var(--accent)',
    color: 'var(--bg)',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 500,
    textDecoration: 'none'
  }
};