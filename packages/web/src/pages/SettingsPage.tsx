import { useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../hooks/useI18n';
import { usePreferences, formatDate } from '../hooks/usePreferences';
import { api, formatApiError } from '../lib/api';
import type { ApiKey } from '../types/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function SettingsPage() {
  const { user } = useAuth();
  const { t, locale, setLocale, locales, addLocale } = useI18n();
  const prefs = usePreferences();
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>(['purchases:read', 'purchases:write', 'stock:read', 'stock:write', 'catalog:read']);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<ApiKey | null>(null);
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [localeMessage, setLocaleMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: keys, isLoading } = useQuery({ queryKey: ['api-keys'], queryFn: () => api.get('/v1/admin/api-keys').then(r => r.data.data) });

  const createKeyMutation = useMutation({
    mutationFn: (data: { name: string; scopes: string[] }) => api.post('/v1/admin/api-keys', data).then(r => r.data),
    onSuccess: (data) => { setCreatedKey(data.key); queryClient.invalidateQueries({ queryKey: ['api-keys'] }); setShowKeyModal(false); setNewKeyName(''); }
  });

  const deleteKeyMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/v1/admin/api-keys/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['api-keys'] }); setDeleteConfirm(null); }
  });

  const regenerateKeyMutation = useMutation({
    mutationFn: (id: string) => api.post(`/v1/admin/api-keys/${id}/regenerate`).then(r => r.data),
    onSuccess: (data) => { setCreatedKey(data.key); queryClient.invalidateQueries({ queryKey: ['api-keys'] }); }
  });

  const changePwMutation = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      api.post(`/v1/admin/users/${user?.id}/change-password`, data).then(r => r.data),
    onSuccess: () => { setPwMessage({ type: 'ok', text: t('settings.passwordChanged') }); setPwForm({ current: '', next: '', confirm: '' }); },
    onError: (err: any) => setPwMessage({ type: 'err', text: formatApiError(err) })
  });

  const handleChangePw = () => {
    setPwMessage(null);
    if (pwForm.next !== pwForm.confirm) { setPwMessage({ type: 'err', text: `ERR_VALIDATION: ${t('settings.passwordMismatch')}` }); return; }
    if (pwForm.next.length < 8) { setPwMessage({ type: 'err', text: `ERR_VALIDATION: ${t('settings.passwordTooShort')}` }); return; }
    changePwMutation.mutate({ currentPassword: pwForm.current, newPassword: pwForm.next });
  };

  const handleLocaleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string);
        // Accept either a flat messages object or { code, name, messages }
        let code: string, name: string, messages: Record<string, unknown>;
        if (data.code && data.messages) {
          code = String(data.code); name = String(data.name || data.code); messages = data.messages;
        } else {
          code = file.name.replace(/\.json$/i, '').toLowerCase().slice(0, 10);
          name = file.name.replace(/\.json$/i, '');
          messages = data;
        }
        const count = Object.keys(messages).length;
        addLocale(code, name, messages);
        setLocaleMessage({ type: 'ok', text: t('settings.localeLoaded', { name, count }) });
      } catch (err: any) {
        setLocaleMessage({ type: 'err', text: t('settings.localeError', { error: err.message }) });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const availableScopes = [
    'purchases:read', 'purchases:write',
    'stock:read', 'stock:write',
    'catalog:read', 'catalog:write',
    'admin:read', 'admin:write'
  ];

  const toggleScope = (scope: string) => {
    setNewKeyScopes(prev => prev.includes(scope) ? prev.filter(s => s !== scope) : [...prev, scope]);
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.pageTitle}>{t('settings.title')}</h1>

      {/* Appearance */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>{t('settings.appearance')}</h2>
        <div style={styles.prefRow}>
          <div>
            <div style={styles.prefLabel}>{t('settings.theme')}</div>
          </div>
          <div style={styles.segmented}>
            <button onClick={() => prefs.set('theme', 'dark')} style={prefs.theme === 'dark' ? styles.segActive : styles.seg}>{t('settings.themeDark')}</button>
            <button onClick={() => prefs.set('theme', 'light')} style={prefs.theme === 'light' ? styles.segActive : styles.seg}>{t('settings.themeLight')}</button>
          </div>
        </div>
        <div style={styles.prefRow}>
          <div>
            <div style={styles.prefLabel}>{t('settings.language')}</div>
            <div style={styles.prefHint}>{t('settings.languageHint')}</div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select value={locale} onChange={e => setLocale(e.target.value)} style={styles.select}>
              {locales.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
            <button onClick={() => fileInput.current?.click()} style={styles.smallButton}>{t('settings.uploadLocale')}</button>
            <input ref={fileInput} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleLocaleUpload} />
          </div>
        </div>
        {localeMessage && (
          <div style={{ ...styles.notice, backgroundColor: localeMessage.type === 'ok' ? 'var(--success-bg)' : 'var(--danger-bg)', color: localeMessage.type === 'ok' ? 'var(--success-text)' : 'var(--danger)' }}>
            {localeMessage.text}
          </div>
        )}
      </section>

      {/* Preferences — every switch */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>{t('settings.preferences')}</h2>

        <div style={styles.prefRow}>
          <div>
            <div style={styles.prefLabel}>{t('settings.itemsPerPage')}</div>
          </div>
          <select value={prefs.itemsPerPage} onChange={e => prefs.set('itemsPerPage', Number(e.target.value))} style={styles.select}>
            {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>

        <div style={styles.prefRow}>
          <div>
            <div style={styles.prefLabel}>{t('settings.dateFormat')}</div>
          </div>
          <select value={prefs.dateFormat} onChange={e => prefs.set('dateFormat', e.target.value as any)} style={styles.select}>
            <option value="de">Deutsch (31.12.2026)</option>
            <option value="iso">ISO (2026-12-31)</option>
            <option value="us">US (12/31/2026)</option>
          </select>
        </div>

        {[
          { key: 'compactMode', label: t('settings.compactMode'), hint: t('settings.compactModeHint') },
          { key: 'showAvatars', label: t('settings.showAvatars'), hint: '' },
          { key: 'confirmDeletes', label: t('settings.confirmDeletes'), hint: '' }
        ].map(({ key, label, hint }) => (
          <div style={styles.prefRow} key={key}>
            <div>
              <div style={styles.prefLabel}>{label}</div>
              {hint && <div style={styles.prefHint}>{hint}</div>}
            </div>
            <label style={styles.switch}>
              <input
                type="checkbox"
                checked={prefs[key as 'compactMode' | 'showAvatars' | 'confirmDeletes']}
                onChange={e => prefs.set(key as any, e.target.checked)}
              />
              <span style={{ ...styles.slider, backgroundColor: prefs[key as 'compactMode'] ? 'var(--accent)' : 'var(--border)' }}>
                <span style={{ ...styles.knob, transform: prefs[key as 'compactMode'] ? 'translateX(18px)' : 'translateX(2px)' }} />
              </span>
            </label>
          </div>
        ))}

        <div style={{ marginTop: '16px' }}>
          <button onClick={prefs.reset} style={styles.smallButton}>Reset all preferences</button>
        </div>
      </section>

      {/* Profile */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>{t('settings.profile')}</h2>
        <div style={styles.profileCard}>
          {prefs.showAvatars && <div style={styles.profileAvatar}>{user?.name?.charAt(0).toUpperCase()}</div>}
          <div>
            <h3 style={styles.profileName}>{user?.name}</h3>
            <p style={styles.profileEmail}>{user?.email}</p>
            <div style={styles.profileMeta}>
              <div><strong>{t('settings.timezone')}:</strong> {user?.timezone}</div>
              <div><strong>{t('settings.languageLabel')}:</strong> {user?.locale}</div>
              <div><strong>{t('settings.admin')}:</strong> {user?.isAdmin ? t('settings.yes') : t('settings.no')}</div>
              <div><strong>{t('settings.lastLogin')}:</strong> {formatDate(user?.lastLoginAt, prefs.dateFormat)}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Password */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>{t('settings.changePassword')}</h2>
        {pwMessage && (
          <div style={{ ...styles.notice, backgroundColor: pwMessage.type === 'ok' ? 'var(--success-bg)' : 'var(--danger-bg)', color: pwMessage.type === 'ok' ? 'var(--success-text)' : 'var(--danger)' }}>
            {pwMessage.text}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label style={styles.label}>{t('settings.currentPassword')}</label>
            <input type="password" value={pwForm.current} onChange={e => setPwForm({ ...pwForm, current: e.target.value })} style={styles.input} autoComplete="current-password" />
          </div>
          <div>
            <label style={styles.label}>{t('settings.newPassword')}</label>
            <input type="password" value={pwForm.next} onChange={e => setPwForm({ ...pwForm, next: e.target.value })} style={styles.input} autoComplete="new-password" />
          </div>
          <div>
            <label style={styles.label}>{t('settings.confirmPassword')}</label>
            <input type="password" value={pwForm.confirm} onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })} style={styles.input} autoComplete="new-password" />
          </div>
        </div>
        <button onClick={handleChangePw} disabled={changePwMutation.isPending || !pwForm.current || !pwForm.next} style={styles.addButton}>
          {changePwMutation.isPending ? t('settings.saving') : t('settings.savePassword')}
        </button>
      </section>

      {/* API keys */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>{t('settings.apiKeys')}</h2>
        <p style={styles.sectionDescription}>{t('settings.apiKeysHint')}</p>
        <div style={styles.keysHeader}>
          <button onClick={() => setShowKeyModal(true)} style={styles.addButton}>{t('settings.newApiKey')}</button>
        </div>
        {isLoading ? (
          <div style={styles.loading}>{t('common.loading')}</div>
        ) : keys?.length ? (
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>{t('settings.name')}</th>
                  <th>{t('settings.prefix')}</th>
                  <th>{t('settings.scopes')}</th>
                  <th>{t('settings.lastUsed')}</th>
                  <th>{t('settings.status')}</th>
                  <th>{t('settings.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key: ApiKey) => (
                  <tr key={key.id}>
                    <td style={styles.cellName}>{key.name}</td>
                    <td><code>{key.keyPrefix}••••••••</code></td>
                    <td><div style={styles.scopes}>{key.scopes.map(s => <span key={s} style={styles.scopeTag}>{s}</span>)}</div></td>
                    <td>{key.lastUsedAt ? formatDate(key.lastUsedAt, prefs.dateFormat) : t('settings.never')}</td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: key.isActive ? 'var(--success-bg)' : 'var(--warning-bg)' }}>{key.isActive ? t('settings.active') : t('settings.inactive')}</span></td>
                    <td>
                      <button onClick={() => regenerateKeyMutation.mutate(key.id)} disabled={regenerateKeyMutation.isPending} style={styles.actionButton}>{t('settings.regenerate')}</button>
                      <button onClick={() => prefs.confirmDeletes ? setDeleteConfirm(key) : deleteKeyMutation.mutate(key.id)} disabled={deleteKeyMutation.isPending} style={{ ...styles.actionButton, ...styles.deleteButton }}>{t('settings.delete')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={styles.empty}>{t('settings.noApiKeys')}</p>
        )}
      </section>

      {/* New key modal */}
      {showKeyModal && (
        <div style={styles.modalOverlay} onClick={() => setShowKeyModal(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>{t('settings.newApiKey')}</h2>
              <button onClick={() => setShowKeyModal(false)} style={styles.modalClose}>×</button>
            </div>
            <div style={styles.modalContent}>
              <div style={styles.field}>
                <label style={styles.label}>{t('settings.name')} *</label>
                <input type="text" value={newKeyName} onChange={e => setNewKeyName(e.target.value)} style={styles.input} placeholder="e.g. OpenClaw Agent" required />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>{t('settings.scopes')}</label>
                <div style={styles.scopesGrid}>
                  {availableScopes.map(scope => (
                    <label key={scope} style={styles.scopeCheckbox}>
                      <input type="checkbox" checked={newKeyScopes.includes(scope)} onChange={() => toggleScope(scope)} />
                      <span>{scope}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div style={styles.modalActions}>
                <button onClick={() => setShowKeyModal(false)} style={styles.cancelButton}>{t('settings.cancel')}</button>
                <button onClick={() => createKeyMutation.mutate({ name: newKeyName, scopes: newKeyScopes })} disabled={createKeyMutation.isPending || !newKeyName.trim()} style={styles.submitButton}>
                  {createKeyMutation.isPending ? t('settings.creating') : t('settings.create')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Created key modal */}
      {createdKey && (
        <div style={styles.modalOverlay} onClick={() => setCreatedKey(null)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}><h2 style={styles.modalTitle}>{t('settings.keyCreated')}</h2></div>
            <div style={styles.modalContent}>
              <p style={styles.warningText}>⚠️ {t('settings.keyWarning')}</p>
              <div style={styles.keyDisplay}>
                <code style={{ flex: 1, wordBreak: 'break-all' }}>{createdKey}</code>
                <button onClick={() => navigator.clipboard.writeText(createdKey)} style={styles.smallButton}>{t('settings.copy')}</button>
              </div>
              <button onClick={() => setCreatedKey(null)} style={styles.submitButton}>{t('settings.understood')}</button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <ConfirmDialog
          title={t('settings.deleteKeyTitle')}
          message={t('settings.deleteKeyMessage', { name: deleteConfirm.name })}
          onConfirm={() => deleteKeyMutation.mutate(deleteConfirm.id)}
          onCancel={() => setDeleteConfirm(null)}
          loading={deleteKeyMutation.isPending}
        />
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { maxWidth: '800px' },
  pageTitle: { margin: '0 0 24px', fontSize: '1.75rem', fontWeight: 600, color: 'var(--text)' },
  section: { backgroundColor: 'var(--bg-elev)', borderRadius: '12px', boxShadow: '0 1px 3px var(--shadow)', padding: '24px', marginBottom: '24px' },
  sectionTitle: { margin: '0 0 16px', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text)' },
  sectionDescription: { margin: '0 0 16px', color: 'var(--text-dim)', fontSize: '0.9rem' },
  prefRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--border)', gap: '16px' },
  prefLabel: { fontSize: '0.95rem', fontWeight: 500, color: 'var(--text)' },
  prefHint: { fontSize: '0.8rem', color: 'var(--text-faint)', marginTop: '2px' },
  select: { padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem', backgroundColor: 'var(--input-bg)', color: 'var(--text)' },
  segmented: { display: 'flex', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' },
  seg: { padding: '8px 16px', border: 'none', backgroundColor: 'transparent', color: 'var(--text-dim)', cursor: 'pointer', fontSize: '0.9rem' },
  segActive: { padding: '8px 16px', border: 'none', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 },
  switch: { position: 'relative', display: 'inline-block', width: '40px', height: '22px', flexShrink: 0 },
  slider: { position: 'absolute', inset: 0, borderRadius: '22px', transition: 'background-color 0.2s' },
  knob: { position: 'absolute', top: '2px', width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#fff', transition: 'transform 0.2s' },
  notice: { marginTop: '12px', padding: '10px 14px', borderRadius: '8px', fontSize: '0.85rem' },
  profileCard: { display: 'flex', gap: '24px', alignItems: 'center', padding: '16px', backgroundColor: 'var(--bg-elev-2)', borderRadius: '8px' },
  profileAvatar: { width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', fontWeight: 600 },
  profileName: { margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text)' },
  profileEmail: { margin: '0 0 8px', color: 'var(--text-dim)' },
  profileMeta: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '4px', fontSize: '0.85rem', color: 'var(--text-dim)' },
  keysHeader: { display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' },
  addButton: { padding: '10px 20px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', border: 'none', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 500, cursor: 'pointer' },
  smallButton: { padding: '8px 14px', border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem', whiteSpace: 'nowrap' },
  loading: { padding: '48px', textAlign: 'center', color: 'var(--text-dim)' },
  empty: { margin: 0, color: 'var(--text-faint)', textAlign: 'center', padding: '24px 0' },
  tableContainer: { overflow: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
  cellName: { fontWeight: 500, color: 'var(--text)' },
  scopes: { display: 'flex', flexWrap: 'wrap', gap: '4px' },
  scopeTag: { padding: '2px 8px', backgroundColor: 'var(--accent-bg)', color: 'var(--accent)', borderRadius: '4px', fontSize: '0.7rem' },
  statusBadge: { padding: '4px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 500, color: 'var(--text)' },
  actionButton: { padding: '6px 12px', border: '1px solid var(--border)', borderRadius: '6px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.8rem', marginRight: '8px' },
  deleteButton: { borderColor: 'var(--danger)', color: 'var(--danger)' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', zIndex: 1000 },
  modal: { backgroundColor: 'var(--bg-elev)', borderRadius: '12px', width: '100%', maxWidth: '500px', boxShadow: '0 8px 32px var(--shadow)', overflow: 'hidden' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid var(--border)' },
  modalTitle: { margin: 0, fontSize: '1.25rem', fontWeight: 600, color: 'var(--text)' },
  modalClose: { background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-faint)', padding: '0 8px' },
  modalContent: { padding: '24px' },
  field: { marginBottom: '16px' },
  label: { display: 'block', fontSize: '0.85rem', fontWeight: 500, color: 'var(--text)', marginBottom: '6px' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem', boxSizing: 'border-box', backgroundColor: 'var(--input-bg)', color: 'var(--text)' },
  scopesGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' },
  scopeCheckbox: { display: 'flex', alignItems: 'center', gap: '8px', padding: '8px', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text)' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--border)' },
  cancelButton: { padding: '10px 20px', border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.9rem' },
  submitButton: { padding: '10px 20px', border: 'none', borderRadius: '8px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 },
  warningText: { margin: '0 0 16px', padding: '12px', backgroundColor: 'var(--warning-bg)', color: 'var(--warning-text)', borderRadius: '8px', fontSize: '0.9rem' },
  keyDisplay: { display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px', padding: '12px', backgroundColor: 'var(--bg-elev-2)', borderRadius: '8px' }
};
