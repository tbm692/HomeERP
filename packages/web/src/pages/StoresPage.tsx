import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Store } from '../types/api';
import { StoreFormModal } from '../components/StoreFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function StoresPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Store | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['stores', page, search],
    queryFn: () => api.get('/v1/catalog/stores', { params: { page, limit: 20, search: search || undefined } }).then(r => r.data)
  });

  const createMutation = useMutation({
    mutationFn: (store: Omit<Store, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>) => api.post('/v1/catalog/stores', store).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['stores'] }); setShowModal(false); }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Store> }) => api.patch(`/v1/catalog/stores/${id}`, data).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['stores'] }); setShowModal(false); setEditingStore(null); }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/v1/catalog/stores/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['stores'] }); setDeleteConfirm(null); }
  });

  const handleCreate = () => { setEditingStore(null); setShowModal(true); };
  const handleEdit = (store: Store) => { setEditingStore(store); setShowModal(true); };
  const handleDelete = (store: Store) => setDeleteConfirm(store);

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.pageTitle}>Geschäfte</h1>
        <button onClick={handleCreate} style={styles.addButton}>+ Neues Geschäft</button>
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
        <div style={styles.loading}>Lädt...</div>
      ) : (
        <>
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Slug</th>
                  <th>Stadt</th>
                  <th>Land</th>
                  <th>Standard</th>
                  <th>Status</th>
                  <th>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {data?.data?.map((store: Store) => (
                  <tr key={store.id}>
                    <td style={styles.cellName}>{store.name}</td>
                    <td>{store.slug}</td>
                    <td>{store.city || '-'}</td>
                    <td>{store.country}</td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: store.isDefault ? '#e8f5e9' : '#f5f5f5' }}>{store.isDefault ? 'Ja' : 'Nein'}</span></td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: store.isActive ? '#e8f5e9' : '#fff3e0' }}>{store.isActive ? 'Aktiv' : 'Inaktiv'}</span></td>
                    <td>
                      <button onClick={() => handleEdit(store)} style={styles.actionButton}>Bearbeiten</button>
                      <button onClick={() => handleDelete(store)} style={{ ...styles.actionButton, ...styles.deleteButton }} disabled={store.isDefault}>Löschen</button>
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
        <StoreFormModal
          store={editingStore}
          onClose={() => { setShowModal(false); setEditingStore(null); }}
          onSubmit={editingStore ? updateMutation.mutate : createMutation.mutate}
          loading={createMutation.isPending || updateMutation.isPending}
        />
      )}

      {deleteConfirm && (
        <ConfirmDialog
          title="Geschäft löschen"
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
  pageTitle: { margin: 0, fontSize: '1.75rem', fontWeight: 600, color: '#333' },
  addButton: { padding: '10px 20px', backgroundColor: '#1976d2', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '0.9rem', fontWeight: 500, cursor: 'pointer' },
  filters: { display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' },
  searchInput: { flex: 1, minWidth: '200px', padding: '10px 16px', border: '1px solid #ddd', borderRadius: '8px', fontSize: '0.9rem' },
  loading: { padding: '48px', textAlign: 'center', color: '#666' },
  tableContainer: { backgroundColor: '#fff', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflow: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
  cellName: { fontWeight: 500, color: '#333' },
  statusBadge: { padding: '4px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 500, color: '#333' },
  actionButton: { padding: '6px 12px', border: '1px solid #ddd', borderRadius: '6px', backgroundColor: '#fff', color: '#333', cursor: 'pointer', fontSize: '0.8rem', marginRight: '8px' },
  deleteButton: { borderColor: '#ef5350', color: '#ef5350' },
  pagination: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '24px' },
  pageButton: { padding: '8px 16px', border: '1px solid #ddd', borderRadius: '6px', backgroundColor: '#fff', cursor: 'pointer' },
  pageInfo: { color: '#666', fontSize: '0.9rem' }
};