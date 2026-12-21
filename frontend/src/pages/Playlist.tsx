import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DetailHeader from '../components/DetailHeader';
import Icon from '../components/Icon';
import { PlaylistFormModal } from '../components/PlaylistModals';
import { TrackList } from '../components/TrackRow';
import { ConfirmDialog, EmptyState, ErrorState, SkeletonRows } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';
import { playlistApi } from '../api/services';
import { errorMessage } from '../api/http';
import { useAsync } from '../hooks/useAsync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useRouteId } from '../hooks/useRouteId';
import type { Track } from '../types/api';
import { formatTotal } from '../utils/format';

export default function PlaylistPage() {
  const id = useRouteId();
  const navigate = useNavigate();
  const { user } = useAuth();
  const player = usePlayer();
  const library = useLibrary();
  const toast = useToast();
  const { data, error, reload } = useAsync(() => playlistApi.get(id), [id, user?.id]);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const playlist = data;
  useDocumentTitle(playlist?.name);
  const isOwner = Boolean(playlist?.mine);

  const removeTrack = async (track: Track) => {
    try {
      await playlistApi.removeTrack(id, track.id);
      toast.success('Removed from playlist');
      reload();
      library.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch {
      toast.info('Copy the address from your browser bar to share this playlist.');
    }
  };

  const deletePlaylist = async () => {
    setBusy(true);
    try {
      await playlistApi.remove(id);
      await library.reload();
      toast.success('Playlist deleted');
      navigate('/library', { replace: true });
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  };

  if (!playlist) {
    if (error) return <div className="page"><ErrorState error={error} onRetry={reload} message="We could not open this playlist." /></div>;
    return <div className="page"><SkeletonRows /></div>;
  }

  const tracks = playlist.tracks || [];
  return (
    <div className="page">
      <DetailHeader
        kind={playlist.shared ? 'Shared playlist' : 'Playlist'}
        title={playlist.name}
        iconName="list"
        cover={playlist.coverUrl}
        description={playlist.description}
        meta={`${playlist.ownerName} - ${playlist.trackCount} ${playlist.trackCount === 1 ? 'song' : 'songs'}${playlist.durationSeconds ? `, ${formatTotal(playlist.durationSeconds)}` : ''}`}
        actions={(
          <>
            {tracks.length > 0 && (
              <>
                <button type="button" className="btn btn-primary" onClick={() => player.playQueue(tracks, 0)}><Icon name="play" size={18} /> Play</button>
                <button type="button" className="btn btn-secondary" onClick={() => player.shufflePlay(tracks)}><Icon name="shuffle" size={18} /> Shuffle</button>
              </>
            )}
            {playlist.shared && <button type="button" className="icon-btn" onClick={copyLink} aria-label="Copy share link"><Icon name="link" /></button>}
            {isOwner && <button type="button" className="icon-btn" onClick={() => setEditing(true)} aria-label="Edit playlist"><Icon name="edit" /></button>}
            {isOwner && <button type="button" className="icon-btn" onClick={() => setConfirmDelete(true)} aria-label="Delete playlist"><Icon name="trash" /></button>}
          </>
        )}
      />
      {tracks.length === 0 ? (
        <EmptyState icon="music" title="This playlist is empty">
          {isOwner ? 'Use the ... menu on any song and choose "Add to playlist".' : 'Nothing has been added yet.'}
        </EmptyState>
      ) : (
        <TrackList tracks={tracks} onPlayIndex={(i) => player.playQueue(tracks, i)} onRemove={isOwner ? removeTrack : undefined} />
      )}
      {editing && <PlaylistFormModal playlist={playlist} onClose={() => setEditing(false)} onSaved={reload} />}
      {confirmDelete && (
        <ConfirmDialog
          title="Delete this playlist?"
          message={`"${playlist.name}" will be removed. The songs themselves are not deleted.`}
          busy={busy}
          onConfirm={deletePlaylist}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}
