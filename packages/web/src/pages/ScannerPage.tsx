import { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { api, formatApiError } from '../lib/api';
import { useI18n } from '../hooks/useI18n';

/* ---------- Icons ---------- */
function CameraIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}
function StopIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="6" width="12" height="12" />
    </svg>
  );
}
function BarcodeIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5v16h2V5zM8 5v16h2V5zM13 5v16h2V5zM18 5v16h2V5z" />
    </svg>
  );
}
function CheckIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
function XIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
function PlusIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}
function AlertCircleIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

/* ---------- Types ---------- */
interface Nutrition {
  sugar_per_100g: number | null;
  salt_per_100g: number | null;
  fat_per_100g: number | null;
  saturated_fat_per_100g: number | null;
  carbohydrates_per_100g: number | null;
  proteins_per_100g: number | null;
  energy_kcal_per_100g: number | null;
  fiber_per_100g: number | null;
}
interface LookupResult {
  exists: boolean;
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  quantity: string | null;
  categories: string | null;
  nutrition: Nutrition | null;
  stock_quantity: number;
}
interface CustomField { key: string; value: string }
interface ConfirmResult {
  action: 'purchase' | 'discard';
  product: { id: string; barcode: string; name: string } | null;
  stock: { id: string; productId: string; locationId: string; quantity: string } | null;
  movement: { id: string; type: string; reason: string; quantity: string } | null;
}

/* ---------- Page ---------- */
export function ScannerPage() {
  const { t } = useI18n();

  const [scanning, setScanning] = useState(false);
  const [cameraStarted, setCameraStarted] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [discarded, setDiscarded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const readerIdRef = useRef<string>(`reader-${Math.random().toString(36).slice(2)}`);
  const qrcodeRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (qrcodeRef.current && cameraStarted) {
      qrcodeRef.current.stop().catch(() => {});
      qrcodeRef.current.clear().catch(() => {});
    }
    setCameraStarted(false);
    setScanning(false);
  }, [cameraStarted]);

  const resetView = useCallback(() => {
    setLookup(null);
    setResult(null);
    setDiscarded(null);
    setCustomFields([]);
    setError(null);
  }, []);

  const handleBarcode = useCallback(async (barcode: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<LookupResult>('/scanner/lookup', { barcode });
      setLookup(res.data);
      setResult(null);
      setCustomFields(res.data.customFields
        ? Object.entries(res.data.customFields).map(([k, v]) => ({ key: k, value: v }))
        : []);
      setDiscarded(null);
      setCustomFields([]);
    } catch (err: any) {
      setManualBarcode(barcode);
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const saveManual = useCallback(async () => {
    const code = manualBarcode.trim();
    if (!code) return;
    await handleBarcode(code);
  }, [manualBarcode, handleBarcode]);

  const updateCustomField = useCallback((index: number, patch: Partial<CustomField>) => {
    setCustomFields((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }, []);

  const confirmPurchase = useCallback(async () => {
    if (!lookup) return;
    setConfirming(true);
    setError(null);
    try {
      const cf: Record<string, string> = {};
      for (const f of customFields) {
        const k = f.key.trim();
        if (k) cf[k] = f.value.trim();
      }
      const res = await api.post<ConfirmResult>('/scanner/confirm', {
        barcode: lookup.barcode,
        action: 'purchase',
        quantity: '1',
        customFields: cf
      });
      setResult(res.data);
      setLookup(null);
    } catch (err: any) {
      setError(formatApiError(err));
    } finally {
      setConfirming(false);
    }
  }, [lookup, customFields]);

  const discardPurchase = useCallback(async () => {
    if (!lookup) return;
    setConfirming(true);
    setError(null);
    try {
      await api.post('/scanner/confirm', {
        barcode: lookup.barcode,
        action: 'discard'
      });
      setDiscarded(lookup.barcode);
      setLookup(null);
      setCustomFields([]);
    } catch (err: any) {
      setError(formatApiError(err));
    } finally {
      setConfirming(false);
    }
  }, [lookup]);

  const startCamera = useCallback(async () => {
    setError(null);
    resetView();
    try {
      const Html5QrcodeClass = (window as any).Html5Qrcode || Html5Qrcode;
      if (!Html5QrcodeClass) throw new Error('Scanner-Bibliothek nicht geladen');
      qrcodeRef.current = new Html5QrcodeClass(readerIdRef.current, {
        verbose: false,
        useBarCodeDetectorIfSupported: true,
      });
      // Start camera with higher resolution first (better scanning distance).
      // If that fails on some devices, fall back to minimal constraints.
      try {
        await qrcodeRef.current.start(
          { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          { fps: 20, qrbox: { width: 300, height: 300 } },
          (decodedText: string) => {
            stopCamera();
            handleBarcode(decodedText);
          },
          () => {
            // ignore per-scan decode errors
          }
        );
      } catch {
        await qrcodeRef.current.start(
          { facingMode: 'environment' },
          { fps: 20, qrbox: { width: 300, height: 300 } },
          (decodedText: string) => {
            stopCamera();
            handleBarcode(decodedText);
          },
          () => {
            // ignore per-scan decode errors
          }
        );
      }
      setCameraStarted(true);
      setScanning(true);
    } catch (err: any) {
      const msg = err?.message ? String(err.message) : '';
      setError(msg || 'Kamera konnte nicht gestartet werden. Versuche die manuelle Eingabe.');
    }
  }, [stopCamera, handleBarcode, resetView]);

  const fmt = (v: number | null, unit = 'g') =>
    v === null || v === undefined ? '—' : `${Number(v).toFixed(v % 1 === 0 ? 0 : 1)}${unit ? ' ' + unit : ''}`;

  return (
    <div style={styles.page}>
      <header style={styles.pageHeader}>
        <h1 style={styles.pageTitle}>
          <BarcodeIcon size={20} color="var(--accent)" /> {t('scanner.title')}
        </h1>
        <p style={styles.pageSubtitle}>{t('scanner.subtitle')}</p>
      </header>

      {/* Camera section */}
      <section style={styles.cameraSection}>
        <div id={readerIdRef.current} style={styles.cameraContainer} />
        <div style={styles.cameraControls}>
          {scanning ? (
            <button type="button" style={styles.stopButton} onClick={stopCamera}>
              <StopIcon size={20} /> {t('scanner.stop')}
            </button>
          ) : (
            <button type="button" style={styles.startButton} onClick={startCamera}>
              <CameraIcon size={20} /> {t('scanner.start')}
            </button>
          )}
        </div>
        <p style={styles.cameraHint}>{scanning ? t('scanner.scanning') : t('scanner.cameraHint')}</p>
      </section>

      {/* Loading */}
      {loading && <p style={styles.loadingText}>{t('common.loading')}</p>}

      {/* Lookup: product details before confirming */}
      {lookup && (
        <section style={styles.lookupSection} data-testid="scanner-lookup">
          <div style={styles.resultHeader}>
            <BarcodeIcon size={22} color="var(--accent)" />
            <h2 style={styles.resultTitle}>{t('scanner.productDetails')}</h2>
          </div>

          <div style={styles.productHead}>
            {lookup.imageUrl && <img src={lookup.imageUrl} alt={lookup.name} style={styles.productImage} />}
            <div style={styles.productHeadInfo}>
              <div style={styles.productName}>{lookup.name}</div>
              {lookup.brand && <div style={styles.productBrand}>{lookup.brand}</div>}
              <div style={{ ...styles.productBrand, fontFamily: 'monospace' }}>{lookup.barcode}</div>
              {lookup.quantity && <div style={styles.productBrand}>{lookup.quantity}</div>}
            </div>
          </div>

          <div style={styles.badgeRow}>
            <span style={lookup.exists ? styles.badgeGreen : styles.badgeBlue}>
              {lookup.exists ? t('scanner.inDb') : t('scanner.notInDb')}
            </span>
            {lookup.exists && (
              <span style={styles.badgeNeutral}>
                {t('scanner.alreadyAtHome')}: {lookup.stock_quantity}
              </span>
            )}
          </div>

          {/* Nutrition table */}
          <h3 style={styles.sectionTitle}>{t('scanner.nutrition')}</h3>
          {lookup.nutrition ? (
            <div style={styles.nutritionTable} data-testid="nutrition-table">
              <div style={styles.nutritionRow}>
                <span>{t('scanner.sugar')}</span>
                <span style={styles.nutritionWarn}>{fmt(lookup.nutrition.sugar_per_100g)}</span>
              </div>
              <div style={styles.nutritionRow}>
                <span>{t('scanner.salt')}</span>
                <span>{fmt(lookup.nutrition.salt_per_100g)}</span>
              </div>
              <div style={styles.nutritionRow}>
                <span>{t('scanner.fat')}</span>
                <span>{fmt(lookup.nutrition.fat_per_100g)}</span>
              </div>
              <div style={styles.nutritionRow}>
                <span>{t('scanner.saturatedFat')}</span>
                <span>{fmt(lookup.nutrition.saturated_fat_per_100g)}</span>
              </div>
              <div style={styles.nutritionRow}>
                <span>{t('scanner.carbohydrates')}</span>
                <span>{fmt(lookup.nutrition.carbohydrates_per_100g)}</span>
              </div>
              <div style={styles.nutritionRow}>
                <span>{t('scanner.proteins')}</span>
                <span>{fmt(lookup.nutrition.proteins_per_100g)}</span>
              </div>
              <div style={styles.nutritionRow}>
                <span>{t('scanner.fiber')}</span>
                <span>{fmt(lookup.nutrition.fiber_per_100g)}</span>
              </div>
              <div style={styles.nutritionRow}>
                <span>{t('scanner.energyKcal')}</span>
                <span>{fmt(lookup.nutrition.energy_kcal_per_100g, '')}</span>
              </div>
            </div>
          ) : (
            <p style={styles.noNutrition}>{t('scanner.noNutrition')}</p>
          )}

          {/* Custom fields */}
          <h3 style={styles.sectionTitle}>{t('scanner.addCustomField')}</h3>
          {customFields.map((f, i) => (
            <div key={i} style={styles.customFieldRow}>
              <input
                type="text"
                value={f.key}
                onChange={(e) => updateCustomField(i, { key: e.target.value })}
                placeholder={t('scanner.fieldName')}
                style={{ ...styles.input, flex: 1 }}
              />
              <input
                type="text"
                value={f.value}
                onChange={(e) => updateCustomField(i, { value: e.target.value })}
                placeholder={t('scanner.fieldValue')}
                style={{ ...styles.input, flex: 1 }}
              />
              <button
                type="button"
                style={styles.removeFieldButton}
                onClick={() => setCustomFields((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label="Remove field"
              >
                <XIcon size={16} />
              </button>
            </div>
          ))}
          <button
            type="button"
            style={styles.addFieldButton}
            onClick={() => setCustomFields((prev) => [...prev, { key: '', value: '' }])}
          >
            <PlusIcon size={16} /> {t('scanner.addCustomField')}
          </button>

          {/* Confirm / Discard */}
          <div style={styles.confirmRow}>
            <button
              type="button"
              style={styles.primaryButton}
              onClick={confirmPurchase}
              disabled={confirming}
              data-testid="confirm-purchase"
            >
              <CheckIcon size={18} /> {t('scanner.confirmPurchase')}
            </button>
            <button
              type="button"
              style={styles.discardButton}
              onClick={discardPurchase}
              disabled={confirming}
              data-testid="discard-purchase"
            >
              <XIcon size={18} /> {t('scanner.discardPurchase')}
            </button>
          </div>
        </section>
      )}

      {/* Booking result after confirm purchase */}
      {result && result.action === 'purchase' && result.product && (
        <section style={styles.resultSection}>
          <div style={styles.resultHeader}>
            <CheckIcon size={24} color="var(--success)" />
            <h2 style={styles.resultTitle}>{t('scanner.result')}</h2>
          </div>
          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>Produkt</span>
            <span style={styles.resultValue}>{result.product.name}</span>
          </div>
          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>Barcode</span>
            <span style={{ ...styles.resultValue, fontFamily: 'monospace', fontSize: '0.85rem' }}>{result.product.barcode}</span>
          </div>
          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>Menge</span>
            <span style={styles.resultValue}>
              +{result.movement?.quantity ?? '1'} {t('scanner.purchasedMsg')} (Stock: {result.stock?.quantity})
            </span>
          </div>
          <div style={styles.actions}>
            <button type="button" style={styles.secondaryButton} onClick={resetView}>
              {t('scanner.scanAnother')}
            </button>
            <a href="/products" style={styles.primaryButton}>{t('common.viewAll')}</a>
          </div>
        </section>
      )}

      {/* Discarded note */}
      {discarded && (
        <section style={styles.discardedSection} data-testid="discarded-note">
          <XIcon size={20} color="var(--danger)" />
          <span>{t('scanner.discarded')}</span>
        </section>
      )}

      {/* Manual entry */}
      {!lookup && !result && (
        <section style={styles.manualSection}>
          <h3 style={styles.manualTitle}>{t('scanner.manual')}</h3>
          <div style={styles.manualGrid}>
            <div style={styles.field}>
              <label style={styles.label}>{t('scanner.barcodeLabel')}</label>
              <input
                type="text"
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                placeholder="z. B. 4001234567890"
                style={styles.input}
                autoComplete="off"
              />
            </div>
            <button type="button" style={styles.manualButton} onClick={saveManual} disabled={loading || !manualBarcode.trim()}>
              {loading ? '…' : t('scanner.save')}
            </button>
          </div>
        </section>
      )}

      {error && (
        <div style={styles.errorBox}>
          <AlertCircleIcon size={18} color="var(--danger)" />
          <span style={styles.errorText}>{error}</span>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    maxWidth: '640px',
    margin: '0 auto',
    padding: '0 16px 48px'
  },
  pageHeader: {
    marginBottom: '24px'
  },
  pageTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    margin: '0 0 6px',
    fontSize: '1.5rem',
    fontWeight: 700,
    color: 'var(--text)'
  },
  pageSubtitle: {
    margin: 0,
    fontSize: '0.95rem',
    color: 'var(--text-dim)'
  },
  cameraSection: {
    background: 'var(--bg-elev)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    padding: '16px',
    marginBottom: '20px',
    textAlign: 'center'
  },
  cameraContainer: {
    width: '100%',
    maxWidth: '480px',
    height: 'auto',
    margin: '0 auto 12px',
    borderRadius: '8px',
    overflow: 'hidden',
    background: '#000'
  },
  cameraControls: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'center',
    marginBottom: '8px'
  },
  cameraHint: {
    margin: 0,
    fontSize: '0.85rem',
    color: 'var(--text-dim)'
  },
  loadingText: {
    textAlign: 'center',
    color: 'var(--text-dim)',
    margin: '12px 0'
  },
  lookupSection: {
    background: 'var(--bg-elev)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    padding: '20px',
    marginBottom: '20px'
  },
  productHead: {
    display: 'flex',
    gap: '14px',
    alignItems: 'flex-start',
    marginBottom: '14px'
  },
  productImage: {
    width: '72px',
    height: '72px',
    objectFit: 'contain',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    background: 'var(--bg)'
  },
  productHeadInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  productName: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: 'var(--text)'
  },
  productBrand: {
    fontSize: '0.85rem',
    color: 'var(--text-dim)'
  },
  badgeRow: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    marginBottom: '16px'
  },
  badgeGreen: {
    fontSize: '0.75rem',
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: '999px',
    background: 'var(--success-bg, rgba(40,167,69,0.15))',
    color: 'var(--success)'
  },
  badgeBlue: {
    fontSize: '0.75rem',
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: '999px',
    background: 'rgba(25,118,210,0.15)',
    color: 'var(--accent)'
  },
  badgeNeutral: {
    fontSize: '0.75rem',
    fontWeight: 600,
    padding: '4px 10px',
    borderRadius: '999px',
    background: 'var(--bg-hover)',
    color: 'var(--text-dim)'
  },
  sectionTitle: {
    margin: '16px 0 8px',
    fontSize: '0.9rem',
    fontWeight: 700,
    color: 'var(--text)'
  },
  nutritionTable: {
    border: '1px solid var(--border)',
    borderRadius: '8px',
    overflow: 'hidden'
  },
  nutritionRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '8px 12px',
    fontSize: '0.9rem',
    color: 'var(--text)',
    borderBottom: '1px solid var(--border)'
  },
  nutritionWarn: {
    fontWeight: 700
  },
  noNutrition: {
    fontSize: '0.85rem',
    color: 'var(--text-dim)',
    margin: 0
  },
  customFieldRow: {
    display: 'flex',
    gap: '8px',
    marginBottom: '8px',
    alignItems: 'center'
  },
  addFieldButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 12px',
    fontSize: '0.85rem',
    fontWeight: 600,
    background: 'var(--bg-hover)',
    color: 'var(--text)',
    border: '1px dashed var(--border)',
    borderRadius: '8px',
    cursor: 'pointer',
    marginBottom: '16px'
  },
  removeFieldButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    background: 'transparent',
    color: 'var(--danger)',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer'
  },
  confirmRow: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap'
  },
  primaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 20px',
    fontWeight: 600,
    background: 'var(--accent)',
    color: 'var(--bg)',
    textDecoration: 'none',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  discardButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 20px',
    fontWeight: 600,
    background: 'transparent',
    color: 'var(--danger)',
    border: '1px solid var(--danger)',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  resultSection: {
    background: 'var(--bg-elev)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    padding: '20px',
    marginBottom: '20px'
  },
  resultHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '16px'
  },
  resultTitle: {
    margin: 0,
    fontSize: '1.25rem',
    fontWeight: 700,
    color: 'var(--text)'
  },
  resultRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '16px',
    padding: '8px 0',
    borderBottom: '1px solid var(--border)',
    fontSize: '0.95rem'
  },
  resultLabel: {
    color: 'var(--text-dim)',
    fontSize: '0.85rem'
  },
  resultValue: {
    color: 'var(--text)',
    fontWeight: 600
  },
  discardedSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '14px 16px',
    background: 'var(--danger-bg)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    color: 'var(--danger)',
    fontSize: '0.9rem',
    marginBottom: '20px'
  },
  manualSection: {
    marginBottom: '24px'
  },
  manualTitle: {
    margin: '0 0 12px',
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--text)'
  },
  manualGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    gap: '10px',
    alignItems: 'end'
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  label: {
    fontSize: '0.85rem',
    fontWeight: 500,
    color: 'var(--text-dim)'
  },
  input: {
    padding: '10px 12px',
    fontSize: '0.95rem',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    background: 'var(--bg)',
    color: 'var(--text)'
  },
  manualButton: {
    padding: '10px 20px',
    fontSize: '0.95rem',
    fontWeight: 600,
    background: 'var(--accent)',
    color: 'var(--bg)',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    background: 'var(--danger-bg)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    color: 'var(--danger)',
    fontSize: '0.9rem',
    marginTop: '16px'
  },
  actions: {
    display: 'flex',
    gap: '10px'
  },
  secondaryButton: {
    padding: '12px 20px',
    fontWeight: 600,
    background: 'var(--bg-hover)',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    cursor: 'pointer'
  }
};
