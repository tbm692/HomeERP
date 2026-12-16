import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Unit } from '../types/api';
import { UnitFormModal } from '../components/UnitFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function UnitsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Unit | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['units', page, search],
    queryFn: () => api.get('/v1/catalog/units', { params: { page, limit: 20, search: search || undefined } }).then(r => r.data)
  });

  const createMutation = useMutation({
    mutationFn: (unit: Omit<Unit, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>) => api.post('/v1/catalog/units', unit).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['units'] }); setShowModal(false); }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Unit> }) => api.patch(`/v1/catalog/units/${id}`, data).then(r => r.data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['units'] }); setShowModal(false); setEditingUnit(null); }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/v1/catalog/units/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['units'] }); setDeleteConfirm(null); }
  });

  const handleCreate = () => { setEditingUnit(null); setShowModal(true); };
  const handleEdit = (unit: Unit) => { setEditingUnit(unit); setShowModal(true); };
  const handleDelete = (unit: Unit) => setDeleteConfirm(unit);

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.pageTitle}>Einheiten</h1>
        <button onClick={handleCreate} style={styles.addButton}>+ Neue Einheit</button>
      </div>

      <div style={styles.filters}>
        <input
          type="text"
          placeholder="Suchen (Code, Name, Symbol)..."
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
                  <th>Code</th>
                  <th>Name</th>
                  <th>Symbol</th>
                  <th>Basiseinheit</th>
                  <th>Faktor</th>
                  <th>Basiseinheit?</th>
                  <th>Status</th>
                  <th>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {data?.data?.map((unit: Unit) => (
                  <tr key={unit.id}>
                    <td style={styles.cellCode}>{unit.code}</td>
                    <td style={styles.cellName}>{unit.name}</td>
                    <td>{unit.symbol}</td>
                    <td>{unit.baseUnitId || '-'}</td>
                    <td>{unit.conversionFactor}</td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: unit.isBaseUnit ? '#e8f5e9' : '#f5f5f5' }}>{unit.isBaseUnit ? 'Ja' : 'Nein'}</span></td>
                    <td><span style={{ ...styles.statusBadge, backgroundColor: unit.isActive ? '#e8f5e9' : '#fff3e0' }}>{unit.isActive ? 'Aktiv' : 'Inaktiv'}</span></td>
                    <td>
                      <button onClick={() => handleEdit(unit)} style={styles.actionButton}>Bearbeiten</button>
                      <button onClick={() => handleDelete(unit)} style={{ ...styles.actionButton, ...styles.deleteButton }}>Löschen</button>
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
        <UnitFormModal
          unit={editingUnit}
          units={data?.data || []}
          onClose={() => { setShowModal(false); setEditingUnit(null); }}
          onSubmit={editingUnit ? updateMutation.mutate : createMutation.mutate}
          loading={createMutation.isPending || updateMutation.isPending}
        />
      )}

      {deleteConfirm && (
        <ConfirmDialog
          title="Einheit löschen"
          message={`Möchtest du "${deleteConfirm.name} (${deleteConfirm.symbol})" wirklich löschen?`}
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
  cellCode: { fontFamily: 'monospace', fontWeight: 500, color: '#333' },
  cellName: { fontWeight: 500, color: '#333' },
  statusBadge: { padding: '4px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 500, color: '#333' },
  actionButton: { padding: '6px 12px', border: '1px solid #ddd', borderRadius: '6px', backgroundColor: '#fff', color: '#333', cursor: 'pointer', fontSize: '0.8rem', marginRight: '8px' },
  deleteButton: { borderColor: '#ef5350', color: '#ef5350' },
  pagination: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '24px' },
  pageButton: { padding: '8px 16px', border: '1px solid #ddd', borderRadius: '6px', backgroundColor: '#fff', cursor: 'pointer' },
  pageInfo: { color: '#666', fontSize: '0.9rem' }
};