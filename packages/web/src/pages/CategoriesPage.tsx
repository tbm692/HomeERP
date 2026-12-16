import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Category } from '../types/api';
import { CategoryFormModal } from '../components/CategoryFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useI18n } from '../hooks/useI18n';

export function CategoriesPage() {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Category | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['categories', page, search],
    queryFn: () => api.get('/v1/catalog/categories', { params: { page, limit: 20, search: search || undefined } }).then(r => r.data)
  });

  const createMutation = useMutation({
    mutationFn: (cat: Omit<Category, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>) => api.post('/v1/catalog/categories', cat).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['categories'] }); setShowModal(false); }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Category> }) => api.patch(`/v1/catalog/categories/${id}`, data).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['categories'] }); setShowModal(false); setEditingCategory(null); }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/v1/catalog/categories/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['categories'] }); setDeleteConfirm(null); }
  });

  const handleCreate = () => { setEditingCategory(null); setShowModal(true); };
  const handleEdit = (cat: Category) => { setEditingCategory(cat); setShowModal(true); };
  const handleDelete = (cat: Category) => setDeleteConfirm(cat);

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.pageTitle}>Kategorien</h1>
        <button onClick={handleCreate} style={styles.addButton}>+ Neue Kategorie</button>
      </div>

      <div style={styles.filters}>
        <input
          type="text"
          placeholder="Suchen..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          style={styles.searchInput}
        />
      </div>

      {isLoading ? (
        <div style={styles.loading}>{t('common.loading')}</div>
      ) : (
        <>
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Icon</th>
                  <th>Name</th>
                  <th>Slug</th>
                  <th>Eltern</th>
                  <th>Sortierung</th>
                  <th>Status</th>
                  <th>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {data?.data?.map((cat: Category) => (
                  <tr key={cat.id}>
                    <td>{cat.icon || '📦'}</td>
                    <td style={styles.cellName}>{cat.name}</td>
                    <td>{cat.slug}</td>
                    <td>{cat.parentId || '-'}</td>
                    <td>{cat.sortOrder}</td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: cat.isActive ? 'var(--success-bg)' : 'var(--warning-bg)' }}>{cat.isActive ? 'Aktiv' : 'Inaktiv'}</span></td>
                    <td>
                      <button onClick={() => handleEdit(cat)} style={styles.actionButton}>Bearbeiten</button>
                      <button onClick={() => handleDelete(cat)} style={{ ...styles.actionButton, ...styles.deleteButton }}>Löschen</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data && data.pagination.totalPages > 1 && (
            <div style={styles.pagination}>
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1} style={styles.pageButton}>‹</button>
              <span style={styles.pageInfo}>Seite {page} von {data.pagination.totalPages}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page === data.pagination.totalPages} style={styles.pageButton}>›</button>
            </div>
          )}
        </>
      )}

      {showModal && (
        <CategoryFormModal
          category={editingCategory}
          categories={data?.data || []}
          onClose={() => { setShowModal(false); setEditingCategory(null); }}
          onSubmit={editingCategory ? updateMutation.mutate : createMutation.mutate}
          loading={createMutation.isPending || updateMutation.isPending}
        />
      )}

      {deleteConfirm && (
        <ConfirmDialog
          title="Kategorie löschen"
          message={`Möchtest du "${deleteConfirm.name}" wirklich löschen?`}
          onConfirm={() => deleteMutation.mutate(deleteConfirm.id)}
          onCancel={() => setDeleteConfirm(null)}
          loading={deleteMutation.isPending}
        />
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' },
  pageTitle: { margin: 0, fontSize: '1.75rem', fontWeight: 600, color: 'var(--text)' },
  addButton: { padding: '10px 20px', backgroundColor: 'var(--accent)', color: 'var(--bg-elev)', border: 'none', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 500, cursor: 'pointer' },
  filters: { display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' },
  searchInput: { flex: 1, minWidth: '200px', padding: '10px 16px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' },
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