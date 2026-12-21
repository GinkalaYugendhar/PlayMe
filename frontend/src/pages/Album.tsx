import { Link } from 'react-router-dom';
import DetailHeader from '../components/DetailHeader';
import Icon from '../components/Icon';
import { TrackList } from '../components/TrackRow';
import { ErrorState, SkeletonRows } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { catalogApi } from '../api/services';
import { useAsync } from '../hooks/useAsync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useRouteId } from '../hooks/useRouteId';
import { formatTotal, formatYear } from '../utils/format';

export default function AlbumPage() {
  const id = useRouteId();
  const { user } = useAuth();
  const player = usePlayer();
  const { data: album, error, reload } = useAsync(() => catalogApi.album(id), [id, user?.id]);
  useDocumentTitle(album?.name);

  if (!album) {
    if (error) return <div className="page"><ErrorState error={error} onRetry={reload} message="We could not open this album." /></div>;
    return <div className="page"><SkeletonRows /></div>;
  }

  const tracks = album.tracks || [];
  const artists = album.artists || [];
  return (
    <div className="page">
      <DetailHeader
        kind="Album"
        title={album.name}
        cover={album.coverUrl}
        iconName="disc"
        meta={(
          <>
            {artists.map((a, i) => <span key={a.id}><Link to={`/artist/${a.id}`} className="link-subtle">{a.name}</Link>{i < artists.length - 1 ? ', ' : ''}</span>)}
            {artists.length > 0 && ' - '}
            {[formatYear(album.releaseDate), album.language, `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}`, album.durationSeconds ? formatTotal(album.durationSeconds) : ''].filter(Boolean).join(' - ')}
          </>
        )}
        actions={tracks.length > 0 && (
          <>
            <button type="button" className="btn btn-primary" onClick={() => player.playQueue(tracks, 0)}><Icon name="play" size={18} /> Play</button>
            <button type="button" className="btn btn-secondary" onClick={() => player.shufflePlay(tracks)}><Icon name="shuffle" size={18} /> Shuffle</button>
          </>
        )}
      />
      <TrackList tracks={tracks} showAlbum={false} onPlayIndex={(i) => player.playQueue(tracks, i)} />
    </div>
  );
}
