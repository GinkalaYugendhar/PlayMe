import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlbumCard, Section } from '../components/Cards';
import DetailHeader from '../components/DetailHeader';
import Icon from '../components/Icon';
import { TrackList } from '../components/TrackRow';
import { ErrorState, SkeletonRows } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';
import { catalogApi, libraryApi } from '../api/services';
import { errorMessage } from '../api/http';
import { useAsync } from '../hooks/useAsync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useRouteId } from '../hooks/useRouteId';
import { formatCount } from '../utils/format';

export default function ArtistPage() {
  const id = useRouteId();
  const { user } = useAuth();
  const player = usePlayer();
  const toast = useToast();
  const navigate = useNavigate();
  const [showAll, setShowAll] = useState(false);
  const [follow, setFollow] = useState({ following: false, followers: 0, busy: false });
  const { data: artist, error, reload } = useAsync(() => catalogApi.artist(id), [id, user?.id]);
  useDocumentTitle(artist?.name);

  useEffect(() => {
    if (artist) setFollow({ following: !!artist.following, followers: artist.followers || 0, busy: false });
  }, [artist]);

  const toggleFollow = async () => {
    if (!artist) return;
    if (!user) {
      navigate('/login');
      return;
    }
    const next = !follow.following;
    setFollow((f) => ({ ...f, busy: true }));
    try {
      if (next) await libraryApi.follow(artist.id);
      else await libraryApi.unfollow(artist.id);
      setFollow({ following: next, followers: Math.max(0, follow.followers + (next ? 1 : -1)), busy: false });
    } catch (e) {
      setFollow((f) => ({ ...f, busy: false }));
      toast.error(errorMessage(e));
    }
  };

  if (!artist) {
    if (error) return <div className="page"><ErrorState error={error} onRetry={reload} message="We could not open this artist." /></div>;
    return <div className="page"><SkeletonRows /></div>;
  }

  const tracks = artist.popularTracks || [];
  const albums = artist.albums || [];
  const visible = showAll ? tracks : tracks.slice(0, 5);
  const meta = [
    `${formatCount(follow.followers)} ${follow.followers === 1 ? 'follower' : 'followers'}`,
    `${artist.trackCount ?? 0} ${artist.trackCount === 1 ? 'song' : 'songs'}`,
  ].join(' - ');

  return (
    <div className="page">
      <DetailHeader
        kind="Artist"
        title={artist.name}
        cover={artist.imageUrl}
        iconName="user"
        round
        description={artist.bio}
        meta={meta}
        actions={(
          <>
            {tracks.length > 0 && (
              <>
                <button type="button" className="btn btn-primary" onClick={() => player.playQueue(tracks, 0)}><Icon name="play" size={18} /> Play</button>
                <button type="button" className="btn btn-secondary" onClick={() => player.shufflePlay(tracks)}><Icon name="shuffle" size={18} /> Shuffle</button>
              </>
            )}
            <button type="button" className="btn btn-secondary" onClick={toggleFollow} disabled={follow.busy} aria-pressed={follow.following}>
              {follow.following ? 'Following' : 'Follow'}
            </button>
          </>
        )}
      />
      {tracks.length > 0 && (
        <section className="section">
          <h2>Popular</h2>
          <TrackList tracks={visible} onPlayIndex={(i) => player.playQueue(tracks, i)} />
          {tracks.length > 5 && (
            <button type="button" className="btn btn-ghost" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Show less' : `Show all ${tracks.length} songs`}</button>
          )}
        </section>
      )}
      {albums.length > 0 && <Section title="Albums">{albums.map((a) => <AlbumCard key={a.id} album={a} />)}</Section>}
    </div>
  );
}
