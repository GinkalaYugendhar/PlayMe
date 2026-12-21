import { useState, type FormEvent } from 'react';
import Cover from '../../components/Cover';
import Icon from '../../components/Icon';
import { ImageInput, Pagination, Toolbar } from '../../components/AdminKit';
import { Alert, ConfirmDialog, EmptyState, ErrorState, Field, Modal, SkeletonRows } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { adminApi, catalogApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/http';
import { usePaged } from '../../hooks/usePaged';
import type { Artist, ArtistRequest } from '../../types/api';

interface ArtistFormProps {
  /** Pass an artist to edit it; omit to create one. */
  artist?: Artist | null;
  onClose: () => void;
  onSaved: () => void;
}

function ArtistForm({ artist, onClose, onSaved }: ArtistFormProps) {
  const toast = useToast();
  const [name, setName] = useState(artist?.name || '');
  const [bio, setBio] = useState(artist?.bio || '');
  const [image, setImage] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErrors({ name: 'Name is required' });
    setBusy(true);
    setError('');
    setErrors({});
    try {
      const data: ArtistRequest = { name: name.trim(), bio: bio.trim() };
      if (artist) await adminApi.updateArtist(artist.id, data, image);
      else await adminApi.createArtist(data, image);
      toast.success(artist ? 'Artist updated' : 'Artist added');
      onSaved();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      title={artist ? 'Edit artist' : 'Add artist'}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="artist-form" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        </>
      )}
    >
      <form id="artist-form" className="stack" onSubmit={submit} noValidate>
        <Alert>{error}</Alert>
        <Field label="Name" htmlFor="ar-name" error={errors.name}>
          <input id="ar-name" className="input" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Bio (optional)" htmlFor="ar-bio" error={errors.bio}>
          <textarea id="ar-bio" className="input" rows={4} maxLength={2000} value={bio} onChange={(e) => setBio(e.target.value)} />
        </Field>
        <ImageInput id="ar-img" label="Photo" current={artist?.imageUrl} name={name} round onChange={setImage} />
      </form>
    </Modal>
  );
}

export default function ManageArtists() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Artist | null | undefined>(undefined); // undefined=closed, null=new, object=edit
  const [removing, setRemoving] = useState<Artist | null>(null);
  const [busy, setBusy] = useState(false);
  const list = usePaged<Artist>((p) => catalogApi.artists(p), { search });

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await adminApi.deleteArtist(removing.id);
      toast.success('Artist deleted');
      setRemoving(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
      setRemoving(null);
    } finally {
      setBusy(false);
    }
  };

  const page = list.data;
  return (
    <div className="stack">
      <Toolbar value={search} onChange={setSearch} placeholder="Search artists">
        <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><Icon name="plus" size={18} /> Add artist</button>
      </Toolbar>
      {list.loading && !page && <SkeletonRows />}
      {Boolean(list.error) && !page && <ErrorState error={list.error} onRetry={list.reload} />}
      {page && page.content.length === 0 && <EmptyState icon="user" title="No artists found">{search ? 'Try a different search.' : 'Add your first artist to get started.'}</EmptyState>}
      {page && page.content.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Artist</th><th className="hide-sm">Songs</th><th className="hide-sm">Bio</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {page.content.map((a) => (
                <tr key={a.id}>
                  <td><div className="cell-media"><Cover src={a.imageUrl} name={a.name} round iconName="user" className="cell-cover" /><strong>{a.name}</strong></div></td>
                  <td className="hide-sm">{a.trackCount}</td>
                  <td className="hide-sm cell-clip">{a.bio || <span className="muted">-</span>}</td>
                  <td className="cell-actions">
                    <button type="button" className="icon-btn" onClick={() => setEditing(a)} aria-label={`Edit ${a.name}`}><Icon name="edit" size={18} /></button>
                    <button type="button" className="icon-btn" onClick={() => setRemoving(a)} aria-label={`Delete ${a.name}`}><Icon name="trash" size={18} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page && <Pagination page={list.page} totalPages={page.totalPages} total={page.totalElements} onPage={list.setPage} />}
      {editing !== undefined && <ArtistForm artist={editing} onClose={() => setEditing(undefined)} onSaved={list.reload} />}
      {removing && (
        <ConfirmDialog title={`Delete ${removing.name}?`} message="This also removes the artist from listeners' favourites. Artists that still have tracks cannot be deleted." busy={busy} onConfirm={remove} onClose={() => setRemoving(null)} />
      )}
    </div>
  );
}
