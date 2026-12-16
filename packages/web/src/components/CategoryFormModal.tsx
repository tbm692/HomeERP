import { useState, useEffect } from 'react';
import type { Category } from '../types/api';

interface CategoryFormModalProps {
  category: Category | null;
  categories: Category[];
  onClose: () => void;
  onSubmit: (data: any) => void;
  loading: boolean;
}

export function CategoryFormModal({ category, categories, onClose, onSubmit, loading }: CategoryFormModalProps) {
  const [formData, setFormData] = useState({
    parentId: '', name: '', slug: '', description: '', icon: '', color: 'var(--accent)', sortOrder: 0, isActive: true
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (category) {
      setFormData({
        parentId: category.parentId || '', name: category.name, slug: category.slug,
        description: category.description || '', icon: category.icon || '', color: category.color || '#1976d2',
        sortOrder: category.sortOrder, isActive: category.isActive
      });
    } else {
      setFormData({ parentId: '', name: '', slug: '', description: '', icon: '', color: 'var(--accent)', sortOrder: 0, isActive: true });
    }
    setErrors({});
  }, [category]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Name ist erforderlich';
    if (!formData.slug.trim()) newErrors.slug = 'Slug ist erforderlich';
    else if (!/^[a-z0-9-]+$/.test(formData.slug)) newErrors.slug = 'Slug darf nur Kleinbuchstaben, Zahlen und Bindestriche enthalten';
    if (formData.color && !/^#[0-9a-fA-F]{6}$/.test(formData.color)) newErrors.color = 'Ungültiges Farbformat (#RRGGBB)';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    const submitData = {
      parentId: formData.parentId || undefined,
      name: formData.name,
      slug: formData.slug,
      description: formData.description || undefined,
      icon: formData.icon || undefined,
      color: formData.color,
      sortOrder: formData.sortOrder,
      isActive: formData.isActive
    };
    
    if (category) onSubmit({ id: category.id, data: submitData });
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
          <h2 style={styles.title}>{category ? 'Kategorie bearbeiten' : 'Neue Kategorie'}</h2>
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
              <label htmlFor="parentId" style={styles.label}>Elternkategorie</label>
              <select id="parentId" value={formData.parentId} onChange={e => handleChange('parentId', e.target.value)} style={styles.select}>
                <option value="">— Keine (Hauptkategorie) —</option>
                {categories.filter(c => c.id !== category?.id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div style={styles.field}>
              <label htmlFor="icon" style={styles.label}>Icon (Emoji)</label>
              <input id="icon" type="text" maxLength={4} value={formData.icon} onChange={e => handleChange('icon', e.target.value)} style={styles.input} placeholder="icon" />
            </div>
            <div style={styles.field}>
              <label htmlFor="color" style={styles.label}>Farbe</label>
              <input id="color" type="color" value={formData.color} onChange={e => handleChange('color', e.target.value)} style={styles.colorInput} />
              {errors.color && <span style={styles.errorText}>{errors.color}</span>}
            </div>
            <div style={styles.field}>
              <label htmlFor="sortOrder" style={styles.label}>Sortierung</label>
              <input id="sortOrder" type="number" value={formData.sortOrder} onChange={e => handleChange('sortOrder', parseInt(e.target.value) || 0)} style={styles.input} />
            </div>
            <div style={styles.field}>
              <label htmlFor="isActive" style={styles.label}>Status</label>
              <select id="isActive" value={formData.isActive.toString()} onChange={e => handleChange('isActive', e.target.value === 'true')} style={styles.select}>
                <option value="true">Aktiv</option>
                <option value="false">Inaktiv</option>
              </select>
            </div>
          </div>

          <div style={styles.field}>
            <label htmlFor="description" style={styles.label}>Beschreibung</label>
            <textarea id="description" value={formData.description} onChange={e => handleChange('description', e.target.value)} style={{ ...styles.input, minHeight: '80px', resize: 'vertical' }} />
          </div>

          <div style={styles.actions}>
            <button type="button" onClick={onClose} disabled={loading} style={styles.cancelButton}>Abbrechen</button>
            <button type="submit" disabled={loading} style={styles.submitButton}>
              {loading ? 'Speichern...' : (category ? 'Aktualisieren' : 'Erstellen')}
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
  colorInput: { width: '60px', height: '40px', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', padding: '2px' },
  errorText: { fontSize: '0.75rem', color: 'var(--danger)' },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #eee' },
  cancelButton: { padding: '10px 20px', border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.9rem' },
  submitButton: { padding: '10px 20px', border: 'none', borderRadius: '8px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 }
};