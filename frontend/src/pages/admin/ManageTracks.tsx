import { useState, type FormEvent } from 'react';
import Cover from '../../components/Cover';
import Icon from '../../components/Icon';
import { ImageInput, Pagination, Toolbar } from '../../components/AdminKit';
import { Alert, ConfirmDialog, EmptyState, ErrorState, Field, Modal, SkeletonRows } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { adminApi, catalogApi } from '../../api/services';
import { errorMessage, fieldErrors } from '../../api/http';
import { useAsync } from '../../hooks/useAsync';
import { useDebounced } from '../../hooks/useDebounced';
import { usePaged } from '../../hooks/usePaged';
import type { Album, AlbumRef, ArtistRef, Track, TrackRequest } from '../../types/api';
import { artistNames, formatCount, formatDuration } from '../../utils/format';
import { AlbumForm } from './ManageAlbums';

const FORM_ID = 'track-form';

type FormErrors = Record<string, string | undefined>;

interface TrackFormProps {
  /** Pass a track to edit it; omit to upload a new one. */
  track?: Track | null;
  onClose: () => void;
  onSaved: () => void;
}

function TrackForm({ track, onClose, onSaved }: TrackFormProps) {
  const toast = useToast();
  const editing = !!track;

  const meta = useAsync(async () => {
    const [facets, albums] = await Promise.all([catalogApi.facets(), catalogApi.albums({ size: 100 })]);
    return { languages: facets.languages, genres: facets.genres, albums: albums.content };
  }, []);
  const [extraAlbums, setExtraAlbums] = useState<Album[]>([]);
  const [newAlbumOpen, setNewAlbumOpen] = useState(false);

  const [title, setTitle] = useState(track?.title || '');
  const [language, setLanguage] = useState(track?.language || '');
  const [genre, setGenre] = useState(track?.genre || '');
  const [albumId, setAlbumId] = useState(track?.album ? String(track.album.id) : '');
  const [selected, setSelected] = useState<ArtistRef[]>(track?.artists || []);
  const [audio, setAudio] = useState<File | null>(null);
  const [duration, setDuration] = useState(track?.durationSeconds || 0);
  const [cover, setCover] = useState<File | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const [artistText, setArtistText] = useState('');
  const artistQuery = useDebounced(artistText.trim(), 300);
  const artistResults = useAsync(() => catalogApi.artists({ q: artistQuery, size: 20 }), [artistQuery]);

  // Read the duration straight from the chosen file; the server stores what we send.
  const pickAudio = (file: File | null) => {
    setAudio(file);
    setErrors((er) => ({ ...er, audio: undefined }));
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      setDuration(Math.max(1, Math.round(probe.duration)));
      URL.revokeObjectURL(url);
    };
    probe.onerror = () => {
      setDuration(0);
      setErrors((er) => ({ ...er, audio: 'This file could not be read as audio' }));
      URL.revokeObjectURL(url);
    };
    probe.src = url;
  };

  const toggleArtist = (artist: ArtistRef) => setSelected((list) => (
    list.some((a) => a.id === artist.id) ? list.filter((a) => a.id !== artist.id) : [...list, { id: artist.id, name: artist.name }]
  ));

  const albums: AlbumRef[] = [...(meta.data?.albums || []), ...extraAlbums];
  const trackAlbum = track?.album;
  if (trackAlbum && !albums.some((a) => a.id === trackAlbum.id)) {
    albums.push({ id: trackAlbum.id, name: trackAlbum.name });
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!title.trim()) er.title = 'Title is required';
    if (!language.trim()) er.language = 'Language is required';
    if (!selected.length) er.artistIds = 'Choose at least one artist';
    if (!editing && !audio) er.audio = 'Choose an audio file';
    if (!duration) er.audio = er.audio || 'Could not determine the track length. Pick the file again.';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    setError('');
    setProgress(0);
    try {
      const data: TrackRequest = {
        title: title.trim(),
        durationSeconds: duration,
        genre: genre.trim(),
        language: language.trim(),
        albumId: albumId ? Number(albumId) : null,
        artistIds: selected.map((a) => a.id),
      };
      const onProgress = (fraction: number) => setProgress(Math.round(fraction * 100));
      if (track) await adminApi.updateTrack(track.id, data, audio, cover, onProgress);
      else await adminApi.createTrack(data, audio, cover, onProgress);
      toast.success(editing ? 'Track updated' : 'Track uploaded');
      onSaved();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };


  return (
    <>
      <Modal
        wide
        title={editing ? 'Edit track' : 'Upload track'}
        onClose={busy ? () => {} : onClose}
        footer={(
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" form={FORM_ID} className="btn btn-primary" disabled={busy}>
              {busy ? (progress !== null ? `Uploading ${progress}%` : 'Saving...') : (editing ? 'Save changes' : 'Upload')}
            </button>
          </>
        )}
      >
        <form id={FORM_ID} className="stack" onSubmit={submit} noValidate>
          <Alert>{error}</Alert>
          {busy && progress !== null && <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress}%` }} /></div>}

          <Field label="Title" htmlFor="tr-title" error={errors.title}>
            <input id="tr-title" className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          <div className="grid-2">
            <Field label="Language" htmlFor="tr-lang" error={errors.language}>
              <input id="tr-lang" className="input" list="tr-langs" value={language} maxLength={50} onChange={(e) => setLanguage(e.target.value)} />
              <datalist id="tr-langs">{(meta.data?.languages || []).map((l) => <option key={l} value={l} />)}</datalist>
            </Field>
            <Field label="Genre" htmlFor="tr-genre" error={errors.genre}>
              <input id="tr-genre" className="input" list="tr-genres" value={genre} maxLength={60} onChange={(e) => setGenre(e.target.value)} />
              <datalist id="tr-genres">{(meta.data?.genres || []).map((g) => <option key={g} value={g} />)}</datalist>
            </Field>
          </div>

          <div className="grid-2">
            <Field label="Album" htmlFor="tr-album" hint="Leave empty for a single.">
              <select id="tr-album" className="input" value={albumId} onChange={(e) => setAlbumId(e.target.value)}>
                <option value="">No album (single)</option>
                {albums.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <button type="button" className="link-btn align-left" onClick={() => setNewAlbumOpen(true)}>Create a new album</button>
            </Field>
          </div>

          <Field label="Artists" htmlFor="tr-artist-search" error={errors.artistIds}>
            {selected.length > 0 && (
              <div className="chips">
                {selected.map((a) => (
                  <button key={a.id} type="button" className="chip is-on" onClick={() => toggleArtist(a)} aria-label={`Remove ${a.name}`}>
                    {a.name} <Icon name="x" size={14} />
                  </button>
                ))}
              </div>
            )}
            <input id="tr-artist-search" className="input" placeholder="Search artists to add" value={artistText} onChange={(e) => setArtistText(e.target.value)} />
            <div className="chips chips-scroll">
              {(artistResults.data?.content || []).filter((a) => !selected.some((s) => s.id === a.id)).map((a) => (
                <button key={a.id} type="button" className="chip" onClick={() => toggleArtist(a)}><Icon name="plus" size={14} /> {a.name}</button>
              ))}
              {artistResults.data && artistResults.data.content.length === 0 && <span className="muted small">No artists match. Add the artist under Admin, Artists first.</span>}
            </div>
          </Field>

          <Field label={editing ? 'Replace audio file (optional)' : 'Audio file'} htmlFor="tr-audio" error={errors.audio} hint={duration ? `Length: ${formatDuration(duration)}. MP3, WAV, OGG, M4A or AAC up to 25 MB.` : 'MP3, WAV, OGG, M4A or AAC up to 25 MB.'}>
            <input id="tr-audio" type="file" accept=".mp3,.wav,.ogg,.m4a,.aac,audio/*" onChange={(e) => pickAudio(e.target.files?.[0] || null)} />
          </Field>

          <ImageInput id="tr-cover" label="Cover art (optional, defaults to the album cover)" current={track?.coverUrl} name={title} onChange={setCover} />
        </form>
      </Modal>
      {newAlbumOpen && (
        <AlbumForm
          onClose={() => setNewAlbumOpen(false)}
          onSaved={(album) => { setExtraAlbums((list) => [...list, album]); setAlbumId(String(album.id)); }}
        />
      )}
    </>
  );
}

export default function ManageTracks() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Track | null | undefined>(undefined);
  const [removing, setRemoving] = useState<Track | null>(null);
  const [busy, setBusy] = useState(false);
  const list = usePaged<Track>((p) => catalogApi.tracks({ ...p, sort: 'newest' }), { search });

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await adminApi.deleteTrack(removing.id);
      toast.success('Track deleted');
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
      <Toolbar value={search} onChange={setSearch} placeholder="Search tracks, albums or artists">
        <button type="button" className="btn btn-primary" onClick={() => setEditing(null)}><Icon name="upload" size={18} /> Upload track</button>
      </Toolbar>
      {list.loading && !page && <SkeletonRows />}
      {Boolean(list.error) && !page && <ErrorState error={list.error} onRetry={list.reload} />}
      {page && page.content.length === 0 && <EmptyState icon="music" title="No tracks found">{search ? 'Try a different search.' : 'Upload your first track.'}</EmptyState>}
      {page && page.content.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Track</th><th className="hide-sm">Album</th><th className="hide-sm">Language</th><th className="hide-sm">Genre</th><th>Length</th><th className="hide-sm">Plays</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {page.content.map((t) => (
                <tr key={t.id}>
                  <td><div className="cell-media"><Cover src={t.coverUrl} name={t.title} className="cell-cover" /><div><strong>{t.title}</strong><div className="muted small">{artistNames(t.artists)}</div></div></div></td>
                  <td className="hide-sm">{t.album?.name || <span className="muted">Single</span>}</td>
                  <td className="hide-sm">{t.language}</td>
                  <td className="hide-sm">{t.genre}</td>
                  <td>{formatDuration(t.durationSeconds)}</td>
                  <td className="hide-sm">{formatCount(t.plays)}</td>
                  <td className="cell-actions">
                    <button type="button" className="icon-btn" onClick={() => setEditing(t)} aria-label={`Edit ${t.title}`}><Icon name="edit" size={18} /></button>
                    <button type="button" className="icon-btn" onClick={() => setRemoving(t)} aria-label={`Delete ${t.title}`}><Icon name="trash" size={18} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page && <Pagination page={list.page} totalPages={page.totalPages} total={page.totalElements} onPage={list.setPage} />}
      {editing !== undefined && <TrackForm track={editing} onClose={() => setEditing(undefined)} onSaved={list.reload} />}
      {removing && (
        <ConfirmDialog title={`Delete "${removing.title}"?`} message="The track and its files are removed, along with it from every playlist and liked list." busy={busy} onConfirm={remove} onClose={() => setRemoving(null)} />
      )}
    </div>
  );
}
