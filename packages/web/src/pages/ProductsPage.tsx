import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Product } from '../types/api';
import { ProductFormModal } from '../components/ProductFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useI18n } from '../hooks/useI18n';
import { usePreferences } from '../hooks/usePreferences';

export function ProductsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive' | 'archived'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Product | null>(null);
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const prefs = usePreferences();

  const { data, isLoading } = useQuery({
    queryKey: ['products', page, search, status],
    queryFn: () => api.get('/v1/catalog/products', {
      params: { page, limit: prefs.itemsPerPage, search: search || undefined, status: status !== 'all' ? status : undefined }
    }).then(r => r.data)
  });

  const createMutation = useMutation({
    mutationFn: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>) => 
      api.post('/v1/catalog/products', product).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['products'] }); setShowModal(false); }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Product> }) => 
      api.patch(`/v1/catalog/products/${id}`, data).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['products'] }); setShowModal(false); setEditingProduct(null); }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/v1/catalog/products/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['products'] }); setDeleteConfirm(null); }
  });

  const handleCreate = () => { setEditingProduct(null); setShowModal(true); };
  const handleEdit = (product: Product) => { setEditingProduct(product); setShowModal(true); };
  const handleDelete = (product: Product) => setDeleteConfirm(product);

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.pageTitle}>{t('products.title')}</h1>
        <button onClick={handleCreate} style={styles.addButton}>{t('products.new')}</button>
      </div>

      <div style={styles.filters}>
        <input
          type="text"
          placeholder={t('common.search')}
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          style={styles.searchInput}
        />
        <select value={status} onChange={e => { setStatus(e.target.value as any); setPage(1); }} style={styles.select}>
          <option value="all">{t('common.allStatuses')}</option>
          <option value="active">Aktiv</option>
          <option value="inactive">Inaktiv</option>
          <option value="archived">Archiviert</option>
        </select>
      </div>

      {isLoading ? (
        <div style={styles.loading}>{t('common.loading')}</div>
      ) : (
        <>
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>{t('products.name')}</th>
                  <th>{t('products.sku')}</th>
                  <th>{t('products.barcode')}</th>
                  <th>{t('products.category')}</th>
                  <th>{t('products.unit')}</th>
                  <th>{t('products.status')}</th>
                  <th>{t('products.minStock')}</th>
                  <th>{t('products.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {data?.data?.map((product: Product) => (
                  <tr key={product.id}>
                    <td style={styles.cellName}>{product.name}</td>
                    <td>{product.sku || '-'}</td>
                    <td>{product.barcode || '-'}</td>
                    <td>{product.categoryId || '-'}</td>
                    <td>{product.unitId || '-'}</td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: getStatusColor(product.status) }}>{product.status}</span></td>
                    <td>{product.minStockLevel}</td>
                    <td>
                      <button onClick={() => handleEdit(product)} style={styles.actionButton}>{t('products.edit')}</button>
                      <button onClick={() => handleDelete(product)} style={{ ...styles.actionButton, ...styles.deleteButton }}>{t('products.delete')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data && data.pagination.totalPages > 1 && (
            <div style={styles.pagination}>
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1} style={styles.pageButton}>‹</button>
              <span style={styles.pageInfo}>{t('common.page', { page, total: data.pagination.totalPages })}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page === data.pagination.totalPages} style={styles.pageButton}>{'›'}</button>
            </div>
          )}
        </>
      )}

      {showModal && (
        <ProductFormModal
          product={editingProduct}
          onClose={() => { setShowModal(false); setEditingProduct(null); }}
          onSubmit={editingProduct ? updateMutation.mutate : createMutation.mutate}
          loading={createMutation.isPending || updateMutation.isPending}
        />
      )}

      {deleteConfirm && (
        <ConfirmDialog
          title={t('products.deleteTitle')}
          message={`Möchtest du "${deleteConfirm.name}" wirklich löschen?`}
          onConfirm={() => deleteMutation.mutate(deleteConfirm.id)}
          onCancel={() => setDeleteConfirm(null)}
          loading={deleteMutation.isPending}
        />
      )}
    </div>
  );
}

function getStatusColor(status: string) {
  switch (status) {
    case 'active': return 'var(--success-bg)';
    case 'inactive': return 'var(--warning-bg)';
    case 'archived': return 'var(--bg-elev-2)';
    default: return '#e0e0e0';
  }
}

const styles: Record<string, React.CSSProperties> = {
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' },
  pageTitle: { margin: 0, fontSize: '1.75rem', fontWeight: 600, color: 'var(--text)' },
  addButton: { padding: '10px 20px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', border: 'none', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 500, cursor: 'pointer' },
  filters: { display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' },
  searchInput: { flex: 1, minWidth: '200px', padding: '10px 16px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' },
  select: { padding: '10px 16px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem', backgroundColor: 'var(--bg-elev)' },
  loading: { padding: '48px', textAlign: 'center', color: 'var(--text-dim)' },
  tableContainer: { backgroundColor: 'var(--bg-elev)', borderRadius: '12px', boxShadow: '0 1px 3px var(--shadow)', overflow: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
  cellName: { fontWeight: 500, color: 'var(--text)' },
  statusBadge: { padding: '4px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 500, color: 'var(--text)' },
  actionButton: { padding: '6px 12px', border: '1px solid var(--border)', borderRadius: '6px', backgroundColor: 'var(--bg-elev)', color: 'var(--text)', cursor: 'pointer', fontSize: '0.8rem', marginRight: '8px' },
  deleteButton: { borderColor: 'var(--danger)', color: 'var(--danger)' },
  pagination: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '24px' },
  pageButton: { padding: '8px 16px', border: '1px solid var(--border)', borderRadius: '6px', backgroundColor: 'var(--bg-elev)', cursor: 'pointer' },
  pageInfo: { color: 'var(--text-dim)', fontSize: '0.9rem' }
};