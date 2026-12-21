import { useState, type FormEvent } from 'react';
import { playlistApi } from '../api/services';
import { ApiError, errorMessage } from '../api/http';
import { useLibrary } from '../context/LibraryContext';
import { useToast } from '../context/ToastContext';
import type { Playlist, PlaylistRequest } from '../types/api';
import Cover from './Cover';
import Icon from './Icon';
import { Alert, Field, Modal } from './ui';

/** Create or edit a playlist. Pass `playlist` to edit. */
interface PlaylistFormModalProps {
  playlist?: Playlist;
  onClose: () => void;
  onSaved?: (playlist: Playlist) => void;
}

export function PlaylistFormModal({ playlist, onClose, onSaved }: PlaylistFormModalProps) {
  const library = useLibrary();
  const toast = useToast();
  const editing = !!playlist;
  const [name, setName] = useState(playlist?.name || '');
  const [description, setDescription] = useState(playlist?.description || '');
  const [shared, setShared] = useState(!!playlist?.shared);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Give your playlist a name');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload: PlaylistRequest = { name: name.trim(), description: description.trim(), shared };
      const saved = playlist ? await playlistApi.update(playlist.id, payload) : await library.create(payload);
      if (editing) library.reload();
      toast.success(editing ? 'Playlist updated' : 'Playlist created');
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={editing ? 'Edit playlist' : 'New playlist'}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="playlist-form" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        </>
      )}
    >
      <form id="playlist-form" onSubmit={submit} className="stack">
        <Alert>{error}</Alert>
        <Field label="Name" htmlFor="pl-name">
          <input id="pl-name" className="input" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="My road trip mix" />
        </Field>
        <Field label="Description (optional)" htmlFor="pl-desc">
          <textarea id="pl-desc" className="input" rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
          <span>Make this playlist public (anyone with the link can listen)</span>
        </label>
      </form>
    </Modal>
  );
}

/** "Add to playlist" picker opened from any track menu. */
export function PlaylistPickerModal() {
  const library = useLibrary();
  const toast = useToast();
  const track = library.pickerTrack;
  const [busyId, setBusyId] = useState<number | null>(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  if (!track) return null;

  const addTo = async (playlist: Playlist) => {
    setBusyId(playlist.id);
    try {
      await playlistApi.addTrack(playlist.id, track.id);
      toast.success(`Added to ${playlist.name}`);
      library.reload();
      library.closePicker();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'already_in_playlist') toast.info(`Already in ${playlist.name}`);
      else toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const createAndAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const created = await library.create({ name: newName.trim(), description: '', shared: false });
      await playlistApi.addTrack(created.id, track.id);
      toast.success(`Added to ${created.name}`);
      library.reload();
      setNewName('');
      library.closePicker();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal title="Add to playlist" onClose={library.closePicker}>
      <p className="muted picker-track">{track.title}</p>
      <form className="picker-new" onSubmit={createAndAdd}>
        <input className="input" placeholder="New playlist name" value={newName} maxLength={100} onChange={(e) => setNewName(e.target.value)} aria-label="New playlist name" />
        <button type="submit" className="btn btn-secondary" disabled={creating || !newName.trim()}>Create</button>
      </form>
      {library.playlists.length === 0 ? (
        <p className="muted">You have no playlists yet. Create one above.</p>
      ) : (
        <ul className="picker-list">
          {library.playlists.map((pl) => (
            <li key={pl.id}>
              <button type="button" className="picker-item" onClick={() => addTo(pl)} disabled={busyId === pl.id}>
                <Cover src={pl.coverUrl} name={pl.name} iconName="list" className="picker-cover" />
                <span className="picker-meta">
                  <span className="track-title">{pl.name}</span>
                  <span className="track-sub">{pl.trackCount} songs</span>
                </span>
                <Icon name="plus" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
