import { useState } from 'react';
import { Pagination, Toolbar } from '../../components/AdminKit';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../api/services';
import { errorMessage } from '../../api/http';
import { usePaged } from '../../hooks/usePaged';
import type { User } from '../../types/api';
import { formatDate, initials } from '../../utils/format';

export default function ManageUsers() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const list = usePaged<User>((p) => adminApi.users(p), { search });

  const toggle = async (u: User) => {
    setBusyId(u.id);
    try {
      await adminApi.setUserEnabled(u.id, !u.enabled);
      toast.success(u.enabled ? `${u.name} has been disabled` : `${u.name} has been re-enabled`);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const page = list.data;
  return (
    <div className="stack">
      <Toolbar value={search} onChange={setSearch} placeholder="Search by name, email or mobile" />
      {list.loading && !page && <SkeletonRows />}
      {Boolean(list.error) && !page && <ErrorState error={list.error} onRetry={list.reload} />}
      {page && page.content.length === 0 && <EmptyState icon="users" title="No users found">Try a different search.</EmptyState>}
      {page && page.content.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>User</th><th className="hide-sm">Mobile</th><th>Role</th><th>Status</th><th className="hide-sm">Joined</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {page.content.map((u) => (
                <tr key={u.id}>
                  <td><div className="cell-media"><span className="avatar">{initials(u.name)}</span><div><strong>{u.name}</strong><div className="muted small">{u.email}</div></div></div></td>
                  <td className="hide-sm">{u.mobile || <span className="muted">-</span>}</td>
                  <td>{u.role === 'ADMIN' ? 'Admin' : 'Listener'}</td>
                  <td><span className={`badge ${u.enabled ? 'badge-ok' : 'badge-off'}`}>{u.enabled ? 'Active' : 'Disabled'}</span></td>
                  <td className="hide-sm">{formatDate(u.createdAt)}</td>
                  <td className="cell-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggle(u)} disabled={busyId === u.id || u.id === me?.id}>
                      {u.enabled ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page && <Pagination page={list.page} totalPages={page.totalPages} total={page.totalElements} onPage={list.setPage} />}
    </div>
  );
}
