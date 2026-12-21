import { useCallback, useEffect, useState } from 'react';
import DetailHeader from '../components/DetailHeader';
import Icon from '../components/Icon';
import { TrackList } from '../components/TrackRow';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui';
import { usePlayer } from '../context/PlayerContext';
import { libraryApi } from '../api/services';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { LikeEventDetail } from '../hooks/useLike';
import type { Track } from '../types/api';

const PAGE_SIZE = 50;

export default function Liked() {
  useDocumentTitle('Liked songs');
  const player = usePlayer();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [last, setLast] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async (pageNumber: number) => {
    setLoading(true);
    setError(null);
    try {
      const result = await libraryApi.favorites({ page: pageNumber, size: PAGE_SIZE });
      setTracks((prev) => (pageNumber === 0 ? result.content : [...prev, ...result.content]));
      setPage(pageNumber);
      setTotal(result.totalElements);
      setLast(result.page + 1 >= result.totalPages);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(0); }, [load]);

  // Un-liking a song (here or in the player) removes it from this list immediately.
  useEffect(() => {
    const onLike = (e: Event) => {
      const detail = (e as CustomEvent<LikeEventDetail>).detail;
      if (!detail.liked) {
        setTracks((list) => list.filter((t) => t.id !== detail.id));
        setTotal((n) => Math.max(0, n - 1));
      }
    };
    window.addEventListener('playme:like', onLike);
    return () => window.removeEventListener('playme:like', onLike);
  }, []);

  return (
    <div className="page">
      <DetailHeader
        kind="Playlist"
        title="Liked songs"
        iconName="heart"
        meta={`${total} ${total === 1 ? 'song' : 'songs'}`}
        actions={tracks.length > 0 && (
          <>
            <button type="button" className="btn btn-primary" onClick={() => player.playQueue(tracks, 0)}><Icon name="play" size={18} /> Play</button>
            <button type="button" className="btn btn-secondary" onClick={() => player.shufflePlay(tracks)}><Icon name="shuffle" size={18} /> Shuffle</button>
          </>
        )}
      />
      {loading && tracks.length === 0 && <SkeletonRows />}
      {Boolean(error) && tracks.length === 0 && <ErrorState error={error} onRetry={() => load(0)} />}
      {!loading && !error && tracks.length === 0 && (
        <EmptyState icon="heart" title="Songs you like will appear here">Tap the heart on any song to save it.</EmptyState>
      )}
      {tracks.length > 0 && <TrackList tracks={tracks} onPlayIndex={(i) => player.playQueue(tracks, i)} />}
      {!last && (
        <div className="center">
          <button type="button" className="btn btn-secondary" onClick={() => load(page + 1)} disabled={loading}>{loading ? 'Loading...' : 'Load more'}</button>
        </div>
      )}
    </div>
  );
}
