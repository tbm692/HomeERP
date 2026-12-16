import { useState, useEffect } from 'react';
import type { Unit } from '../types/api';

interface UnitFormModalProps {
  unit: Unit | null;
  units: Unit[];
  onClose: () => void;
  onSubmit: (data: any) => void;
  loading: boolean;
}

export function UnitFormModal({ unit, units, onClose, onSubmit, loading }: UnitFormModalProps) {
  const [formData, setFormData] = useState({
    code: '', name: '', symbol: '', description: '', baseUnitId: '', conversionFactor: '1', isBaseUnit: false, isActive: true, sortOrder: 0
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (unit) {
      setFormData({
        code: unit.code, name: unit.name, symbol: unit.symbol, description: unit.description || '',
        baseUnitId: unit.baseUnitId || '', conversionFactor: unit.conversionFactor,
        isBaseUnit: unit.isBaseUnit, isActive: unit.isActive, sortOrder: unit.sortOrder
      });
    } else {
      setFormData({ code: '', name: '', symbol: '', description: '', baseUnitId: '', conversionFactor: '1', isBaseUnit: false, isActive: true, sortOrder: 0 });
    }
    setErrors({});
  }, [unit]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.code.trim()) newErrors.code = 'Code ist erforderlich';
    else if (!/^[A-Z0-9_]+$/.test(formData.code)) newErrors.code = 'Code darf nur Großbuchstaben, Zahlen und Unterstriche enthalten';
    if (!formData.name.trim()) newErrors.name = 'Name ist erforderlich';
    if (!formData.symbol.trim()) newErrors.symbol = 'Symbol ist erforderlich';
    if (!/^\d+(\.\d{1,6})?$/.test(formData.conversionFactor)) newErrors.conversionFactor = 'Ungültiger Umrechnungsfaktor';
    if (formData.baseUnitId === unit?.id) newErrors.baseUnitId = 'Einheit kann nicht ihre eigene Basiseinheit sein';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    const submitData = {
      code: formData.code, name: formData.name, symbol: formData.symbol,
      description: formData.description || undefined,
      baseUnitId: formData.baseUnitId || undefined,
      conversionFactor: formData.conversionFactor,
      isBaseUnit: formData.isBaseUnit,
      isActive: formData.isActive,
      sortOrder: formData.sortOrder
    };
    
    if (unit) onSubmit({ id: unit.id, data: submitData });
    else onSubmit(submitData);
  };

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={e => e.stopPropagation()}>
        <div style={styles.header}>
          <h2 style={styles.title}>{unit ? 'Einheit bearbeiten' : 'Neue Einheit'}</h2>
          <button onClick={onClose} style={styles.closeButton} aria-label="Schließen">×</button>
        </div>
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.grid}>
            <div style={styles.field}>
              <label htmlFor="code" style={styles.label}>Code *</label>
              <input id="code" type="text" value={formData.code} onChange={e => handleChange('code', e.target.value.toUpperCase())} style={{ ...styles.input, ...(errors.code ? styles.inputError : {}) }} required />
              {errors.code && <span style={styles.errorText}>{errors.code}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="name" style={styles.label}>Name *</label>
              <input id="name" type="text" value={formData.name} onChange={e => handleChange('name', e.target.value)} style={{ ...styles.input, ...(errors.name ? styles.inputError : {}) }} required />
              {errors.name && <span style={styles.errorText}>{errors.name}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="symbol" style={styles.label}>Symbol *</label>
              <input id="symbol" type="text" value={formData.symbol} onChange={e => handleChange('symbol', e.target.value)} style={{ ...styles.input, ...(errors.symbol ? styles.inputError : {}) }} required />
              {errors.symbol && <span style={styles.errorText}>{errors.symbol}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="baseUnitId" style={styles.label}>Basiseinheit</label>
              <select id="baseUnitId" value={formData.baseUnitId} onChange={e => handleChange('baseUnitId', e.target.value)} style={styles.select}>
                <option value="">— Keine (Basiseinheit) —</option>
                {units.filter(u => u.id !== unit?.id).map(u => <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>)}
              </select>
            </div>
            <div style={styles.field}>
              <label htmlFor="conversionFactor" style={styles.label}>Umrechnungsfaktor *</label>
              <input id="conversionFactor" type="text" value={formData.conversionFactor} onChange={e => handleChange('conversionFactor', e.target.value)} style={{ ...styles.input, ...(errors.conversionFactor ? styles.inputError : {}) }} required />
              {errors.conversionFactor && <span style={styles.errorText}>{errors.conversionFactor}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="isBaseUnit" style={styles.label}>Basiseinheit</label>
              <select id="isBaseUnit" value={formData.isBaseUnit.toString()} onChange={e => handleChange('isBaseUnit', e.target.value === 'true')} style={styles.select}>
                <option value="false">Nein</option>
                <option value="true">Ja</option>
              </select>
            </div>
            <div style={styles.field}>
              <label htmlFor="isActive" style={styles.label}>Status</label>
              <select id="isActive" value={formData.isActive.toString()} onChange={e => handleChange('isActive', e.target.value === 'true')} style={styles.select}>
                <option value="true">Aktiv</option>
                <option value="false">Inaktiv</option>
              </select>
            </div>
            <div style={styles.field}>
              <label htmlFor="sortOrder" style={styles.label}>Sortierung</label>
              <input id="sortOrder" type="number" value={formData.sortOrder} onChange={e => handleChange('sortOrder', parseInt(e.target.value) || 0)} style={styles.input} />
            </div>
          </div>

          <div style={styles.field}>
            <label htmlFor="description" style={styles.label}>Beschreibung</label>
            <textarea id="description" value={formData.description} onChange={e => handleChange('description', e.target.value)} style={{ ...styles.input, minHeight: '80px', resize: 'vertical' }} />
          </div>

          <div style={styles.actions}>
            <button type="button" onClick={onClose} disabled={loading} style={styles.cancelButton}>Abbrechen</button>
            <button type="submit" disabled={loading} style={styles.submitButton}>
              {loading ? 'Speichern...' : (unit ? 'Aktualisieren' : 'Erstellen')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', zIndex: 1000, overflow: 'auto' },
  modal: { backgroundColor: 'var(--bg-elev)', borderRadius: '12px', width: '100%', maxWidth: '600px', maxHeight: '90vh', overflow: 'auto', boxShadow: '0 8px 32px var(--shadow)' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid var(--border)' },
  title: { margin: 0, fontSize: '1.25rem', fontWeight: 600, color: 'var(--text)' },
  closeButton: { background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-faint)', padding: '0 8px' },
  form: { padding: '24px' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '16px' },
  field: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '0.85rem', fontWeight: 500, color: 'var(--text)' },
  input: { padding: '10px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem', backgroundColor: 'var(--bg-elev)' },
  inputError: { borderColor: 'var(--danger)' },
  select: { padding: '10px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem', backgroundColor: 'var(--bg-elev)' },
  errorText: { fontSize: '0.75rem', color: 'var(--danger)' },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #eee' },
  cancelButton: { padding: '10px 20px', border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.9rem' },
  submitButton: { padding: '10px 20px', border: 'none', borderRadius: '8px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 }
};