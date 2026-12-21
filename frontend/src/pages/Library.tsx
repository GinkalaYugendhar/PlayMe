import { Link } from 'react-router-dom';
import { ArtistCard, PlaylistCard, Section, TrackCard } from '../components/Cards';
import Icon from '../components/Icon';
import { EmptyState } from '../components/ui';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { libraryApi } from '../api/services';
import { useAsync } from '../hooks/useAsync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function Library() {
  useDocumentTitle('Your library');
  const library = useLibrary();
  const player = usePlayer();
  const following = useAsync(() => libraryApi.following(), []);
  const recent = useAsync(() => libraryApi.recent(20), []);
  const recentTracks = recent.data ?? [];
  const followedArtists = following.data ?? [];

  return (
    <div className="page">
      <div className="row-between">
        <h1 className="page-title">Your library</h1>
        <button type="button" className="btn btn-primary" onClick={library.openCreate}><Icon name="plus" size={18} /> New playlist</button>
      </div>
      <div className="grid-cards">
        <Link to="/liked" className="card card-link">
          <div className="card-art"><div className="cover cover-fallback liked-cover"><Icon name="heart" size={40} filled /></div></div>
          <div className="card-title">Liked songs</div>
          <div className="card-sub">Everything you have hearted</div>
        </Link>
        {library.playlists.map((pl) => <PlaylistCard key={pl.id} playlist={pl} />)}
      </div>
      {library.playlists.length === 0 && (
        <EmptyState icon="list" title="No playlists yet" action={<button type="button" className="btn btn-secondary" onClick={library.openCreate}>Create a playlist</button>}>
          Playlists let you group songs for any mood or moment.
        </EmptyState>
      )}
      {recentTracks.length > 0 && (
        <Section title="Recently played">
          {recentTracks.map((t, i) => <TrackCard key={t.id} track={t} onPlay={() => player.playQueue(recentTracks, i)} />)}
        </Section>
      )}
      {followedArtists.length > 0 && (
        <Section title="Artists you follow">
          {followedArtists.map((a) => <ArtistCard key={a.id} artist={a} />)}
        </Section>
      )}
    </div>
  );
}
