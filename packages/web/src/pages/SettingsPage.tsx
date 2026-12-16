import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { api, formatApiError } from '../lib/api';
import type { ApiKey } from '../types/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function SettingsPage() {
  const { user } = useAuth();
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>(['purchases:read', 'purchases:write', 'stock:read', 'stock:write', 'catalog:read']);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<ApiKey | null>(null);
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

  const changePwMutation = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      api.post(`/v1/admin/users/${user?.id}/change-password`, data).then(r => r.data),
    onSuccess: () => { setPwMessage({ type: 'ok', text: 'Passwort geändert.' }); setPwForm({ current: '', next: '', confirm: '' }); },
    onError: (err: any) => setPwMessage({ type: 'err', text: formatApiError(err) })
  });

  const handleChangePw = () => {
    setPwMessage(null);
    if (pwForm.next !== pwForm.confirm) { setPwMessage({ type: 'err', text: 'ERR_VALIDATION: Neue Passwörter stimmen nicht überein' }); return; }
    if (pwForm.next.length < 8) { setPwMessage({ type: 'err', text: 'ERR_VALIDATION: Neues Passwort muss mindestens 8 Zeichen haben' }); return; }
    changePwMutation.mutate({ currentPassword: pwForm.current, newPassword: pwForm.next });
  };

  const regenerateKeyMutation = useMutation({
    mutationFn: (id: string) => api.post(`/v1/admin/api-keys/${id}/regenerate`).then(r => r.data),
    onSuccess: (data) => { setCreatedKey(data.key); queryClient.invalidateQueries({ queryKey: ['api-keys'] }); }
  });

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
      <h1 style={styles.pageTitle}>Einstellungen</h1>

      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Profil</h2>
        <div style={styles.profileCard}>
          <div style={styles.profileInfo}>
            <div style={styles.profileAvatar}>{user?.name?.charAt(0).toUpperCase()}</div>
            <div>
              <h3 style={styles.profileName}>{user?.name}</h3>
              <p style={styles.profileEmail}>{user?.email}</p>
            </div>
          </div>
          <div style={styles.profileMeta}>
            <div><strong>Zeitzone:</strong> {user?.timezone}</div>
            <div><strong>Sprache:</strong> {user?.locale}</div>
            <div><strong>Admin:</strong> {user?.isAdmin ? 'Ja' : 'Nein'}</div>
            <div><strong>Letzter Login:</strong> {user?.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString('de-AT') : 'Nie'}</div>
          </div>
        </div>
      </section>

      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Passwort ändern</h2>
        {pwMessage && (
          <div style={{ ...styles.warningText, backgroundColor: pwMessage.type === 'ok' ? 'var(--success-bg)' : '#ffebee', color: pwMessage.type === 'ok' ? '#2e7d32' : '#c62828' }}>
            {pwMessage.text}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label style={styles.label}>Aktuelles Passwort</label>
            <input type="password" value={pwForm.current} onChange={e => setPwForm({ ...pwForm, current: e.target.value })} style={styles.input} autoComplete="current-password" />
          </div>
          <div>
            <label style={styles.label}>Neues Passwort</label>
            <input type="password" value={pwForm.next} onChange={e => setPwForm({ ...pwForm, next: e.target.value })} style={styles.input} autoComplete="new-password" />
          </div>
          <div>
            <label style={styles.label}>Neues Passwort bestätigen</label>
            <input type="password" value={pwForm.confirm} onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })} style={styles.input} autoComplete="new-password" />
          </div>
        </div>
        <button onClick={handleChangePw} disabled={changePwMutation.isPending || !pwForm.current || !pwForm.next} style={styles.addButton}>
          {changePwMutation.isPending ? 'Speichere...' : 'Passwort ändern'}
        </button>
      </section>

      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>API-Schlüssel</h2>
        <p style={styles.sectionDescription}>API-Schlüssel für maschinenlesbaren Zugriff (z. B. OpenClaw-Agent). Schlüssel werden nur einmal angezeigt.</p>
        
        <div style={styles.keysHeader}>
          <button onClick={() => setShowKeyModal(true)} style={styles.addButton}>+ Neuer API-Schlüssel</button>
        </div>

        {isLoading ? (
          <div style={styles.loading}>Lädt...</div>
        ) : keys?.length ? (
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Präfix</th>
                  <th>Scopes</th>
                  <th>Letzte Nutzung</th>
                  <th>Status</th>
                  <th>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key: ApiKey) => (
                  <tr key={key.id}>
                    <td style={styles.cellName}>{key.name}</td>
                    <td><code>{key.keyPrefix}••••••••</code></td>
                    <td>
                      <div style={styles.scopes}>
                        {key.scopes.map(s => <span key={s} style={styles.scopeTag}>{s}</span>)}
                      </div>
                    </td>
                    <td>{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString('de-AT') : 'Nie'}</td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: key.isActive ? 'var(--success-bg)' : 'var(--warning-bg)' }}>{key.isActive ? 'Aktiv' : 'Inaktiv'}</span></td>
                    <td>
                      <button onClick={() => regenerateKeyMutation.mutate(key.id)} disabled={regenerateKeyMutation.isPending} style={styles.actionButton}>Neu generieren</button>
                      <button onClick={() => setDeleteConfirm(key)} disabled={deleteKeyMutation.isPending} style={{ ...styles.actionButton, ...styles.deleteButton }}>Löschen</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={styles.empty}>Keine API-Schlüssel vorhanden</p>
        )}
      </section>

      {showKeyModal && (
        <div style={styles.modalOverlay} onClick={() => setShowKeyModal(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>Neuer API-Schlüssel</h2>
              <button onClick={() => setShowKeyModal(false)} style={styles.modalClose}>×</button>
            </div>
            <div style={styles.modalContent}>
              <div style={styles.field}>
                <label style={styles.label}>Name *</label>
                <input type="text" value={newKeyName} onChange={e => setNewKeyName(e.target.value)} style={styles.input} placeholder="z. B. OpenClaw Agent" required />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Scopes</label>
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
                <button onClick={() => setShowKeyModal(false)} style={styles.cancelButton}>Abbrechen</button>
                <button onClick={() => createKeyMutation.mutate({ name: newKeyName, scopes: newKeyScopes })} disabled={createKeyMutation.isPending || !newKeyName.trim()} style={styles.submitButton}>
                  {createKeyMutation.isPending ? 'Erstelle...' : 'Erstellen'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {createdKey && (
        <div style={styles.modalOverlay} onClick={() => setCreatedKey(null)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={styles.modalTitle}>API-Schlüssel erstellt</h2>
            </div>
            <div style={styles.modalContent}>
              <p style={styles.warningText}>⚠️ Diesen Schlüssel kopieren und sicher aufbewahren. Er wird nicht wieder angezeigt.</p>
              <div style={styles.keyDisplay}>
                <code>{createdKey}</code>
                <button onClick={() => navigator.clipboard.writeText(createdKey)} style={styles.copyButton}>Kopieren</button>
              </div>
              <button onClick={() => setCreatedKey(null)} style={styles.submitButton}>Verstanden</button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <ConfirmDialog
          title="API-Schlüssel löschen"
          message={`Möchtest du "${deleteConfirm.name}" wirklich löschen?`}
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
  sectionTitle: { margin: '0 0 8px', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text)' },
  sectionDescription: { margin: '0 0 16px', color: 'var(--text-dim)', fontSize: '0.9rem' },
  profileCard: { display: 'flex', gap: '24px', alignItems: 'center', padding: '16px', backgroundColor: 'var(--bg)', borderRadius: '8px' },
  profileInfo: { display: 'flex', alignItems: 'center', gap: '16px' },
  profileAvatar: { width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', fontWeight: 600 },
  profileName: { margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 600 },
  profileEmail: { margin: 0, color: 'var(--text-dim)' },
  profileMeta: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px', fontSize: '0.9rem', color: 'var(--text)' },
  keysHeader: { display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' },
  addButton: { padding: '10px 20px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', border: 'none', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 500, cursor: 'pointer' },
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
  input: { width: '100%', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem', boxSizing: 'border-box' },
  scopesGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' },
  scopeCheckbox: { display: 'flex', alignItems: 'center', gap: '8px', padding: '8px', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #eee' },
  cancelButton: { padding: '10px 20px', border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.9rem' },
  submitButton: { padding: '10px 20px', border: 'none', borderRadius: '8px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 },
  warningText: { margin: '0 0 16px', padding: '12px', backgroundColor: 'var(--warning-bg)', color: 'var(--warning-text)', borderRadius: '8px', fontSize: '0.9rem' },
  keyDisplay: { display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px', padding: '12px', backgroundColor: 'var(--bg)', borderRadius: '8px' },
  keyDisplayCode: { flex: 1, fontSize: '0.9rem', wordBreak: 'break-all' },
  copyButton: { padding: '8px 16px', border: '1px solid var(--border)', borderRadius: '6px', backgroundColor: 'var(--bg-elev)', cursor: 'pointer', fontSize: '0.85rem' }
};