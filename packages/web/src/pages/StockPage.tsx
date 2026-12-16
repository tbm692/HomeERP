import { useI18n } from '../hooks/useI18n';

export function StockPage() {
  const { t } = useI18n();
  return (
    <div style={{ padding: '20px', textAlign: 'center' }}>
      <h1 style={{ margin: '0 0 16px', fontSize: '1.5rem' }}>
        {t('nav.stock')}
      </h1>
      <p style={{ color: 'var(--text-dim)' }}>
        {t('stock')} section — dummy page for navigation testing.
      </p>
    </div>
  );
}