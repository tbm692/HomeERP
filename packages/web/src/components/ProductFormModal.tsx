import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Product, Category, Unit } from '../types/api';

interface ProductFormModalProps {
  product: Product | null;
  onClose: () => void;
  onSubmit: (data: any) => void;
  loading: boolean;
}

export function ProductFormModal({ product, onClose, onSubmit, loading }: ProductFormModalProps) {
  const [formData, setFormData] = useState({
    sku: '', barcode: '', name: '', description: '',
    categoryId: '', unitId: '', defaultPurchasePrice: '', defaultSalesPrice: '',
    taxRate: '20.00', minStockLevel: 0, maxStockLevel: '',
    status: 'active' as 'active' | 'inactive' | 'archived', imageUrl: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: categories } = useQuery({ queryKey: ['categories-all'], queryFn: () => api.get('/v1/catalog/categories?limit=1000').then(r => r.data.data) });
  const { data: units } = useQuery({ queryKey: ['units-all'], queryFn: () => api.get('/v1/catalog/units?limit=1000').then(r => r.data.data) });

  useEffect(() => {
    if (product) {
      setFormData({
        sku: product.sku || '', barcode: product.barcode || '', name: product.name, description: product.description || '',
        categoryId: product.categoryId || '', unitId: product.unitId || '',
        defaultPurchasePrice: product.defaultPurchasePrice || '', defaultSalesPrice: product.defaultSalesPrice || '',
        taxRate: product.taxRate, minStockLevel: product.minStockLevel, maxStockLevel: product.maxStockLevel?.toString() || '',
        status: product.status, imageUrl: product.imageUrl || ''
      });
    } else {
      setFormData({
        sku: '', barcode: '', name: '', description: '',
        categoryId: '', unitId: '', defaultPurchasePrice: '', defaultSalesPrice: '',
        taxRate: '20.00', minStockLevel: 0, maxStockLevel: '',
        status: 'active', imageUrl: ''
      });
    }
    setErrors({});
  }, [product]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Name ist erforderlich';
    if (formData.sku && formData.sku.length > 50) newErrors.sku = 'SKU zu lang (max 50)';
    if (formData.barcode && formData.barcode.length > 100) newErrors.barcode = 'Barcode zu lang (max 100)';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    const submitData = {
      sku: formData.sku || undefined,
      barcode: formData.barcode || undefined,
      name: formData.name,
      description: formData.description || undefined,
      categoryId: formData.categoryId || undefined,
      unitId: formData.unitId || undefined,
      defaultPurchasePrice: formData.defaultPurchasePrice || undefined,
      defaultSalesPrice: formData.defaultSalesPrice || undefined,
      taxRate: formData.taxRate,
      minStockLevel: formData.minStockLevel,
      maxStockLevel: formData.maxStockLevel ? parseInt(formData.maxStockLevel) : undefined,
      status: formData.status,
      imageUrl: formData.imageUrl || undefined
    };
    
    if (product) {
      onSubmit({ id: product.id, data: submitData });
    } else {
      onSubmit(submitData);
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={e => e.stopPropagation()}>
        <div style={styles.header}>
          <h2 style={styles.title}>{product ? 'Produkt bearbeiten' : 'Neues Produkt'}</h2>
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
              <label htmlFor="sku" style={styles.label}>SKU</label>
              <input id="sku" type="text" value={formData.sku} onChange={e => handleChange('sku', e.target.value)} style={{ ...styles.input, ...(errors.sku ? styles.inputError : {}) }} />
              {errors.sku && <span style={styles.errorText}>{errors.sku}</span>}
            </div>
            
            <div style={styles.field}>
              <label htmlFor="barcode" style={styles.label}>Barcode</label>
              <input id="barcode" type="text" value={formData.barcode} onChange={e => handleChange('barcode', e.target.value)} style={{ ...styles.input, ...(errors.barcode ? styles.inputError : {}) }} />
              {errors.barcode && <span style={styles.errorText}>{errors.barcode}</span>}
            </div>
            
            <div style={styles.field}>
              <label htmlFor="categoryId" style={styles.label}>Kategorie</label>
              <select id="categoryId" value={formData.categoryId} onChange={e => handleChange('categoryId', e.target.value)} style={styles.select}>
                <option value="">— Keine —</option>
                {categories?.map((c: Category) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            
            <div style={styles.field}>
              <label htmlFor="unitId" style={styles.label}>Einheit</label>
              <select id="unitId" value={formData.unitId} onChange={e => handleChange('unitId', e.target.value)} style={styles.select}>
                <option value="">— Keine —</option>
                {units?.map((u: Unit) => <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>)}
              </select>
            </div>
            
            <div style={styles.field}>
              <label htmlFor="status" style={styles.label}>Status</label>
              <select id="status" value={formData.status} onChange={e => handleChange('status', e.target.value)} style={styles.select}>
                <option value="active">Aktiv</option>
                <option value="inactive">Inaktiv</option>
                <option value="archived">Archiviert</option>
              </select>
            </div>
          </div>

          <div style={styles.grid}>
            <div style={styles.field}>
              <label htmlFor="defaultPurchasePrice" style={styles.label}>Einkaufspreis (€)</label>
              <input id="defaultPurchasePrice" type="number" step="0.01" min="0" value={formData.defaultPurchasePrice} onChange={e => handleChange('defaultPurchasePrice', e.target.value)} style={styles.input} />
            </div>
            
            <div style={styles.field}>
              <label htmlFor="defaultSalesPrice" style={styles.label}>Verkaufspreis (€)</label>
              <input id="defaultSalesPrice" type="number" step="0.01" min="0" value={formData.defaultSalesPrice} onChange={e => handleChange('defaultSalesPrice', e.target.value)} style={styles.input} />
            </div>
            
            <div style={styles.field}>
              <label htmlFor="taxRate" style={styles.label}>Steuersatz (%)</label>
              <input id="taxRate" type="number" step="0.01" min="0" max="100" value={formData.taxRate} onChange={e => handleChange('taxRate', e.target.value)} style={styles.input} />
            </div>
            
            <div style={styles.field}>
              <label htmlFor="minStockLevel" style={styles.label}>Mindestbestand</label>
              <input id="minStockLevel" type="number" min="0" value={formData.minStockLevel} onChange={e => handleChange('minStockLevel', parseInt(e.target.value) || 0)} style={styles.input} />
            </div>
            
            <div style={styles.field}>
              <label htmlFor="maxStockLevel" style={styles.label}>Maximalbestand</label>
              <input id="maxStockLevel" type="number" min="0" value={formData.maxStockLevel} onChange={e => handleChange('maxStockLevel', e.target.value)} style={styles.input} />
            </div>
          </div>

          <div style={styles.field}>
            <label htmlFor="description" style={styles.label}>Beschreibung</label>
            <textarea id="description" value={formData.description} onChange={e => handleChange('description', e.target.value)} style={{ ...styles.input, minHeight: '80px', resize: 'vertical' }} />
          </div>

          <div style={styles.field}>
            <label htmlFor="imageUrl" style={styles.label}>Bild-URL</label>
            <input id="imageUrl" type="url" value={formData.imageUrl} onChange={e => handleChange('imageUrl', e.target.value)} style={styles.input} />
          </div>

          <div style={styles.actions}>
            <button type="button" onClick={onClose} disabled={loading} style={styles.cancelButton}>Abbrechen</button>
            <button type="submit" disabled={loading} style={styles.submitButton}>
              {loading ? 'Speichern...' : (product ? 'Aktualisieren' : 'Erstellen')}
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