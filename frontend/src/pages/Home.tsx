import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlbumCard, ArtistCard, Section, TrackCard } from '../components/Cards';
import { EmptyState, ErrorState, SkeletonRail } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { catalogApi } from '../api/services';
import { useAsync } from '../hooks/useAsync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Track } from '../types/api';
import { greeting } from '../utils/format';

export default function Home() {
  useDocumentTitle('Home');
  const { user, isAdmin } = useAuth();
  const player = usePlayer();
  const [language, setLanguage] = useState('');
  const facets = useAsync(() => catalogApi.facets(), []);
  const { data, loading, error, reload } = useAsync(() => catalogApi.home(language), [language, user?.id]);

  const trackRail = (title: string, tracks?: Track[]) => (tracks?.length ? (
    <Section key={title} title={title}>
      {tracks.map((t, i) => <TrackCard key={t.id} track={t} onPlay={() => player.playQueue(tracks, i)} />)}
    </Section>
  ) : null);

  const firstName = user?.name?.split(' ')[0] || '';
  const isEmpty = data && !data.popular.length && !data.newest.length && !data.albums.length;
  const languages = facets.data?.languages || [];

  return (
    <div className="page">
      <h1 className="page-title">{greeting()}{firstName ? `, ${firstName}` : ''}</h1>

      {languages.length > 1 && (
        <div className="chips" role="group" aria-label="Filter by language">
          <button type="button" className={`chip ${language === '' ? 'is-on' : ''}`} aria-pressed={language === ''} onClick={() => setLanguage('')}>All</button>
          {languages.map((l) => (
            <button key={l} type="button" className={`chip ${language === l ? 'is-on' : ''}`} aria-pressed={language === l} onClick={() => setLanguage(l)}>{l}</button>
          ))}
        </div>
      )}

      {loading && !data && (<><SkeletonRail /><SkeletonRail /></>)}
      {Boolean(error) && !data && <ErrorState error={error} onRetry={reload} message="We could not load the home feed." />}

      {isEmpty && (
        <EmptyState
          title="No music yet"
          action={isAdmin ? <Link to="/admin/tracks" className="btn btn-primary">Upload the first track</Link> : null}
        >
          {isAdmin ? 'Your catalogue is empty. Upload a track to get started.' : 'New music will show up here as soon as it is added.'}
        </EmptyState>
      )}

      {data && !isEmpty && (
        <>
          {trackRail('Recently played', data.recent)}
          {trackRail('Popular now', data.popular)}
          {data.albums.length > 0 && (
            <Section title="New albums">{data.albums.map((a) => <AlbumCard key={a.id} album={a} />)}</Section>
          )}
          {data.artists.length > 0 && (
            <Section title="Popular artists">{data.artists.map((a) => <ArtistCard key={a.id} artist={a} />)}</Section>
          )}
          {trackRail('Fresh tracks', data.newest)}
        </>
      )}
    </div>
  );
}
