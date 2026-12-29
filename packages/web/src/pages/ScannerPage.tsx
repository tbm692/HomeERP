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
function AlertCircleIcon(props: { size?: number; color?: string }) {
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 24 24" fill="none" stroke={props.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

export function ScannerPage() {
  const { t } = useI18n();

  const [scanning, setScanning] = useState(false);
  const [cameraStarted, setCameraStarted] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const [result, setResult] = useState<{ product: any; stock: any; movement: any } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const readerIdRef = useRef<string>(`reader-${Math.random().toString(36).slice(2)}`);
  const qrcodeRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (qrcodeRef.current) {
      qrcodeRef.current.stop().catch(() => {});
      qrcodeRef.current.clear().catch(() => {});
    }
    setCameraStarted(false);
    setScanning(false);
  }, []);

  const scanBarcode = useCallback(async (barcode: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/scanner/scan', { barcode, quantity: '1' });
      setResult(res.data);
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
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/scanner/scan', { barcode: code, quantity: '1' });
      setResult(res.data);
      setManualBarcode('');
    } catch (err: any) {
      setError(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [manualBarcode]);

  const scanAnother = useCallback(() => {
    setResult(null);
    setError(null);
    setManualBarcode('');
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    setResult(null);
    try {
      const Html5QrcodeClass = (window as any).Html5Qrcode || Html5Qrcode;
      if (!Html5QrcodeClass) throw new Error('Scanner-Bibliothek nicht geladen');
      qrcodeRef.current = new Html5QrcodeClass(readerIdRef.current, {
        verbose: false,
        useBarCodeDetectorIfSupported: true,
      });
      await qrcodeRef.current.start(
        { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        { fps: 20, qrbox: { width: 300, height: 300 } },
        (decodedText: string) => {
          stopCamera();
          scanBarcode(decodedText);
        },
        () => {
          // ignore per-scan decode errors
        }
      );
      setCameraStarted(true);
      setScanning(true);
    } catch (err: any) {
      setError(err?.message || 'Kamera konnte nicht gestartet werden. Versuche die manuelle Eingabe.');
    }
  }, [stopCamera, scanBarcode]);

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

      {/* Result */}
      {result && (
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
          {result.product.created && (
            <div style={styles.resultRow}>
              <span style={{ ...styles.resultLabel, color: 'var(--success)' }}>{t('scanner.newProduct')}</span>
            </div>
          )}
          <div style={styles.resultRow}>
            <span style={styles.resultLabel}>Menge</span>
            <span style={styles.resultValue}>+1 {t('scanner.booked')}</span>
          </div>
          <div style={styles.actions}>
            <button type="button" style={styles.secondaryButton} onClick={scanAnother}>
              {t('scanner.scanAnother')}
            </button>
            <a href="/products" style={styles.primaryButton}>{t('common.viewAll')}</a>
          </div>
        </section>
      )}

      {/* Manual entry */}
      {!result && (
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
              {loading ? t('common.saving') : t('scanner.save')}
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
  startButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '14px 24px',
    fontSize: '1rem',
    fontWeight: 600,
    background: 'var(--accent)',
    color: 'var(--bg)',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
    boxShadow: '0 2px 6px var(--shadow-sm)'
  },
  stopButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '14px 24px',
    fontSize: '1rem',
    fontWeight: 600,
    background: 'var(--danger)',
    color: 'var(--bg)',
    border: 'none',
    borderRadius: '10px',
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
  primaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 20px',
    fontWeight: 600,
    background: 'var(--accent)',
    color: 'var(--bg)',
    textDecoration: 'none',
    borderRadius: '8px'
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
