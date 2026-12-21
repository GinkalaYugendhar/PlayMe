import { useState, type FormEvent } from 'react';
import Cover from '../../components/Cover';
import Icon from '../../components/Icon';
import { ImageInput, Pagination, Toolbar } from '../../components/AdminKit';
import { Alert, ConfirmDialog, EmptyState, ErrorState, Field, Modal, SkeletonRows } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { adminApi, catalogApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/http';
import { useAsync } from '../../hooks/useAsync';
import { usePaged } from '../../hooks/usePaged';
import type { Album, AlbumRequest } from '../../types/api';
import { artistNames, formatDate } from '../../utils/format';

interface AlbumFormProps {
  /** Pass an album to edit it; omit to create one. */
  album?: Album | null;
  onClose: () => void;
  onSaved: (saved: Album) => void;
}

export function AlbumForm({ album, onClose, onSaved }: AlbumFormProps) {
  const toast = useToast();
  const facets = useAsync(() => catalogApi.facets(), []);
  const [name, setName] = useState(album?.name || '');
  const [releaseDate, setReleaseDate] = useState(album?.releaseDate || new Date().toISOString().slice(0, 10));
  const [language, setLanguage] = useState(album?.language || '');
  const [cover, setCover] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!name.trim()) er.name = 'Name is required';
    if (!releaseDate) er.releaseDate = 'Choose a release date';
    if (!language.trim()) er.language = 'Language is required';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    setError('');
    try {
      const data: AlbumRequest = { name: name.trim(), releaseDate, language: language.trim() };
      const saved = album ? await adminApi.updateAlbum(album.id, data, cover) : await adminApi.createAlbum(data, cover);
      toast.success(album ? 'Album updated' : 'Album created');
      onSaved(saved);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={album ? 'Edit album' : 'Create album'}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="album-form" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        </>
      )}
    >
      <form id="album-form" className="stack" onSubmit={submit} noValidate>
        <Alert>{error}</Alert>
        <Field label="Album name" htmlFor="al-name" error={errors.name}>
          <input id="al-name" className="input" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid-2">
          <Field label="Release date" htmlFor="al-date" error={errors.releaseDate}>
            <input id="al-date" type="date" className="input" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} />
          </Field>
          <Field label="Language" htmlFor="al-lang" error={errors.language}>
            <input id="al-lang" className="input" list="al-langs" value={language} maxLength={40} onChange={(e) => setLanguage(e.target.value)} />
            <datalist id="al-langs">{(facets.data?.languages || []).map((l) => <option key={l} value={l} />)}</datalist>
          </Field>
        </div>
        <ImageInput id="al-cover" label="Cover art" current={album?.coverUrl} name={name} onChange={setCover} />
      </form>
    </Modal>
  );
}

export default function ManageAlbums() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Album | null | undefined>(undefined);
  const [removing, setRemoving] = useState<Album | null>(null);
  const [busy, setBusy] = useState(false);
  const list = usePaged<Album>((p) => catalogApi.albums(p), { search });

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await adminApi.deleteAlbum(removing.id);
      toast.success('Album deleted');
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
      <Toolbar value={search} onChange={setSearch} placeholder="Search albums">
        <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><Icon name="plus" size={18} /> Create album</button>
      </Toolbar>
      {list.loading && !page && <SkeletonRows />}
      {Boolean(list.error) && !page && <ErrorState error={list.error} onRetry={list.reload} />}
      {page && page.content.length === 0 && <EmptyState icon="disc" title="No albums found">{search ? 'Try a different search.' : 'Create an album to group related tracks.'}</EmptyState>}
      {page && page.content.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Album</th><th className="hide-sm">Language</th><th className="hide-sm">Released</th><th>Songs</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {page.content.map((a) => (
                <tr key={a.id}>
                  <td><div className="cell-media"><Cover src={a.coverUrl} name={a.name} iconName="disc" className="cell-cover" /><div><strong>{a.name}</strong><div className="muted small">{artistNames(a.artists)}</div></div></div></td>
                  <td className="hide-sm">{a.language}</td>
                  <td className="hide-sm">{formatDate(a.releaseDate)}</td>
                  <td>{a.trackCount}</td>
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
      {editing !== undefined && <AlbumForm album={editing} onClose={() => setEditing(undefined)} onSaved={list.reload} />}
      {removing && (
        <ConfirmDialog title={`Delete ${removing.name}?`} message="The album is removed, but its songs are kept as singles." busy={busy} onConfirm={remove} onClose={() => setRemoving(null)} />
      )}
    </div>
  );
}
