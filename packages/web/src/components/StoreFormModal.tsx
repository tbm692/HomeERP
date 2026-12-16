import { useState, useEffect } from 'react';
import type { Store } from '../types/api';

interface StoreFormModalProps {
  store: Store | null;
  onClose: () => void;
  onSubmit: (data: any) => void;
  loading: boolean;
}

export function StoreFormModal({ store, onClose, onSubmit, loading }: StoreFormModalProps) {
  const [formData, setFormData] = useState({
    name: '', slug: '', description: '', address: '', city: '', postalCode: '',
    country: 'AT', phone: '', email: '', website: '', logoUrl: '', loyaltyProgram: '',
    isDefault: false
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (store) {
      setFormData({
        name: store.name, slug: store.slug, description: store.description || '',
        address: store.address || '', city: store.city || '', postalCode: store.postalCode || '',
        country: store.country, phone: store.phone || '', email: store.email || '',
        website: store.website || '', logoUrl: store.logoUrl || '', loyaltyProgram: store.loyaltyProgram || '',
        isDefault: store.isDefault
      });
    } else {
      setFormData({ name: '', slug: '', description: '', address: '', city: '', postalCode: '', country: 'AT', phone: '', email: '', website: '', logoUrl: '', loyaltyProgram: '', isDefault: false });
    }
    setErrors({});
  }, [store]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Name ist erforderlich';
    if (!formData.slug.trim()) newErrors.slug = 'Slug ist erforderlich';
    else if (!/^[a-z0-9-]+$/.test(formData.slug)) newErrors.slug = 'Slug darf nur Kleinbuchstaben, Zahlen und Bindestriche enthalten';
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Ungültige E-Mail-Adresse';
    if (formData.website && !/^https?:\/\//.test(formData.website)) newErrors.website = 'Ungültige URL (muss mit http:// oder https:// beginnen)';
    if (formData.logoUrl && !/^https?:\/\//.test(formData.logoUrl)) newErrors.logoUrl = 'Ungültige URL';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    const submitData = {
      name: formData.name, slug: formData.slug,
      description: formData.description || undefined,
      address: formData.address || undefined,
      city: formData.city || undefined,
      postalCode: formData.postalCode || undefined,
      country: formData.country,
      phone: formData.phone || undefined,
      email: formData.email || undefined,
      website: formData.website || undefined,
      logoUrl: formData.logoUrl || undefined,
      loyaltyProgram: formData.loyaltyProgram || undefined,
      isDefault: formData.isDefault
    };
    
    if (store) onSubmit({ id: store.id, data: submitData });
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
          <h2 style={styles.title}>{store ? 'Geschäft bearbeiten' : 'Neues Geschäft'}</h2>
          <button onClick={onClose} style={styles.closeButton} aria-label="Schließen">×</button>
        </div>
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.grid}>
            <div style={styles.field}>
              <label htmlFor="name" style={styles.label}>Name *</label>
              <input id="name" type="text" value={formData.name} onChange={e => handleChange('name', e.target.value)} style={{ ...styles.input, ...(errors.name ? styles.inputError : {}) }} required />
              {errors.name && <span style={styles.errorText}>{errors.name}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="slug" style={styles.label}>Slug *</label>
              <input id="slug" type="text" value={formData.slug} onChange={e => handleChange('slug', e.target.value)} style={{ ...styles.input, ...(errors.slug ? styles.inputError : {}) }} required />
              {errors.slug && <span style={styles.errorText}>{errors.slug}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="city" style={styles.label}>Stadt</label>
              <input id="city" type="text" value={formData.city} onChange={e => handleChange('city', e.target.value)} style={styles.input} />
            </div>
            <div style={styles.field}>
              <label htmlFor="postalCode" style={styles.label}>PLZ</label>
              <input id="postalCode" type="text" value={formData.postalCode} onChange={e => handleChange('postalCode', e.target.value)} style={styles.input} />
            </div>
            <div style={styles.field}>
              <label htmlFor="country" style={styles.label}>Land (ISO-2)</label>
              <input id="country" type="text" maxLength={2} value={formData.country.toUpperCase()} onChange={e => handleChange('country', e.target.value.toUpperCase())} style={styles.input} />
            </div>
            <div style={styles.field}>
              <label htmlFor="isDefault" style={styles.label}>Standard-Geschäft</label>
              <select id="isDefault" value={formData.isDefault.toString()} onChange={e => handleChange('isDefault', e.target.value === 'true')} style={styles.select}>
                <option value="false">Nein</option>
                <option value="true">Ja</option>
              </select>
            </div>
          </div>

          <div style={styles.field}>
            <label htmlFor="address" style={styles.label}>Adresse</label>
            <textarea id="address" value={formData.address} onChange={e => handleChange('address', e.target.value)} style={{ ...styles.input, minHeight: '80px', resize: 'vertical' }} />
          </div>

          <div style={styles.grid}>
            <div style={styles.field}>
              <label htmlFor="phone" style={styles.label}>Telefon</label>
              <input id="phone" type="tel" value={formData.phone} onChange={e => handleChange('phone', e.target.value)} style={styles.input} />
            </div>
            <div style={styles.field}>
              <label htmlFor="email" style={styles.label}>E-Mail</label>
              <input id="email" type="email" value={formData.email} onChange={e => handleChange('email', e.target.value)} style={{ ...styles.input, ...(errors.email ? styles.inputError : {}) }} />
              {errors.email && <span style={styles.errorText}>{errors.email}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="website" style={styles.label}>Website</label>
              <input id="website" type="url" value={formData.website} onChange={e => handleChange('website', e.target.value)} style={{ ...styles.input, ...(errors.website ? styles.inputError : {}) }} />
              {errors.website && <span style={styles.errorText}>{errors.website}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="logoUrl" style={styles.label}>Logo URL</label>
              <input id="logoUrl" type="url" value={formData.logoUrl} onChange={e => handleChange('logoUrl', e.target.value)} style={{ ...styles.input, ...(errors.logoUrl ? styles.inputError : {}) }} />
              {errors.logoUrl && <span style={styles.errorText}>{errors.logoUrl}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="loyaltyProgram" style={styles.label}>Treueprogramm</label>
              <input id="loyaltyProgram" type="text" value={formData.loyaltyProgram} onChange={e => handleChange('loyaltyProgram', e.target.value)} style={styles.input} />
            </div>
          </div>

          <div style={styles.field}>
            <label htmlFor="description" style={styles.label}>Beschreibung</label>
            <textarea id="description" value={formData.description} onChange={e => handleChange('description', e.target.value)} style={{ ...styles.input, minHeight: '80px', resize: 'vertical' }} />
          </div>

          <div style={styles.actions}>
            <button type="button" onClick={onClose} disabled={loading} style={styles.cancelButton}>Abbrechen</button>
            <button type="submit" disabled={loading} style={styles.submitButton}>
              {loading ? 'Speichern...' : (store ? 'Aktualisieren' : 'Erstellen')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', zIndex: 1000, overflow: 'auto' },
  modal: { backgroundColor: 'var(--bg-elev)', borderRadius: '12px', width: '100%', maxWidth: '700px', maxHeight: '90vh', overflow: 'auto', boxShadow: '0 8px 32px var(--shadow)' },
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