import { useI18n } from '../hooks/useI18n';

export function PurchasesPage() {
  const { t } = useI18n();
  return (
    <div style={{ padding: '20px', textAlign: 'center' }}>
      <h1 style={{ margin: '0 0 16px', fontSize: '1.5rem' }}>
        {t('nav.purchases')}
      </h1>
      <p style={{ color: 'var(--text-dim)' }}>
        {t('nav.purchases')} section — dummy page for navigation testing.
      </p>
    </div>
  );
}