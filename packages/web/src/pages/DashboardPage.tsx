import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useI18n } from '../hooks/useI18n';
import type { Product, Category } from '../types/api';

export function DashboardPage() {
  const { t } = useI18n();
  const { data: products } = useQuery({ queryKey: ['products'], queryFn: () => api.get('/v1/catalog/products?limit=5').then(r => r.data.data) });
  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: () => api.get('/v1/catalog/categories?limit=5').then(r => r.data.data) });
  const { data: units } = useQuery({ queryKey: ['units'], queryFn: () => api.get('/v1/catalog/units?limit=5').then(r => r.data.data) });
  const { data: stores } = useQuery({ queryKey: ['stores'], queryFn: () => api.get('/v1/catalog/stores?limit=5').then(r => r.data.data) });

  const stats = [
    { label: 'Produkte', value: products?.pagination?.total || 0, icon: '📦', color: 'var(--accent)' },
    { label: t('dashboard.categories'), value: categories?.pagination?.total || 0, icon: '🏷️', color: '#4caf50' },
    { label: t('dashboard.units'), value: units?.pagination?.total || 0, icon: '📏', color: '#ff9800' },
    { label: t('dashboard.stores'), value: stores?.pagination?.total || 0, icon: '🏪', color: '#9c27b0' }
  ];

  return (
    <div>
      <h1 style={styles.pageTitle}>Dashboard</h1>
      
      <div style={styles.statsGrid}>
        {stats.map(stat => (
          <div key={stat.label} style={styles.statCard}>
            <div style={{ ...styles.statIcon, backgroundColor: stat.color }}>{stat.icon}</div>
            <div style={styles.statValue}>{stat.value}</div>
            <div style={styles.statLabel}>{stat.label}</div>
          </div>
        ))}
      </div>

      <div style={styles.sectionGrid}>
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Letzte Produkte</h2>
          {products?.data?.length ? (
            <ul style={styles.list}>
              {products.data.map((p: Product) => (
                <li key={p.id} style={styles.listItem}>
                  <span style={styles.listItemName}>{p.name}</span>
                  <span style={styles.listItemMeta}>{p.sku || 'Keine SKU'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p style={styles.empty}>Keine Produkte vorhanden</p>
          )}
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Kategorien</h2>
          {categories?.data?.length ? (
            <ul style={styles.list}>
              {categories.data.map((c: Category) => (
                <li key={c.id} style={styles.listItem}>
                  <span style={styles.listItemName}>{c.icon || '📦'} {c.name}</span>
                  <span style={styles.listItemMeta}>{c.slug}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p style={styles.empty}>Keine Kategorien vorhanden</p>
          )}
        </section>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  pageTitle: { margin: '0 0 24px', fontSize: '1.75rem', fontWeight: 600, color: 'var(--text)' },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
    marginBottom: '24px'
  },
  statCard: {
    padding: '24px',
    backgroundColor: 'var(--bg-elev)',
    borderRadius: '12px',
    boxShadow: '0 1px 3px var(--shadow)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center'
  },
  statIcon: {
    width: '56px',
    height: '56px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.5rem',
    marginBottom: '12px'
  },
  statValue: { fontSize: '2rem', fontWeight: 700, color: 'var(--text)' },
  statLabel: { fontSize: '0.9rem', color: 'var(--text-dim)', marginTop: '4px' },
  sectionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '24px'
  },
  section: {
    backgroundColor: 'var(--bg-elev)',
    borderRadius: '12px',
    boxShadow: '0 1px 3px var(--shadow)',
    padding: '24px'
  },
  sectionTitle: { margin: '0 0 16px', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text)' },
  list: { margin: 0, padding: 0, listStyle: 'none' },
  listItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 0',
    borderBottom: '1px solid #f0f0f0'
  },
  listItemName: { fontWeight: 500, color: 'var(--text)' },
  listItemMeta: { fontSize: '0.85rem', color: 'var(--text-faint)' },
  empty: { margin: 0, color: 'var(--text-faint)', textAlign: 'center', padding: '24px 0' }
};