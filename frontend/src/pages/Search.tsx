import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlbumCard, ArtistCard, Section } from '../components/Cards';
import Icon from '../components/Icon';
import { TrackList } from '../components/TrackRow';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui';
import { usePlayer } from '../context/PlayerContext';
import { catalogApi } from '../api/services';
import { useAsync } from '../hooks/useAsync';
import { useDebounced } from '../hooks/useDebounced';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Album, Artist, Track } from '../types/api';
import { hueFromString } from '../utils/format';

interface SearchData {
  mode: 'browse' | 'search';
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
}

function BrowseTile({ label, to }: { label: string; to: string }) {
  const hue = hueFromString(label);
  return (
    <Link to={to} className="tile" style={{ background: `linear-gradient(135deg, hsl(${hue} 55% 36%), hsl(${(hue + 40) % 360} 60% 20%))` }}>
      {label}
    </Link>
  );
}

export default function Search() {
  const player = usePlayer();
  const [params, setParams] = useSearchParams();
  const language = params.get('language') || '';
  const genre = params.get('genre') || '';
  const urlQuery = params.get('q') || '';

  const [text, setText] = useState(urlQuery);
  const debounced = useDebounced(text.trim(), 350);
  const browsing = !!(language || genre);
  useDocumentTitle(browsing ? language || genre : 'Search');

  // Typing updates the URL (so results are shareable and survive refresh).
  useEffect(() => {
    if (debounced !== urlQuery && !browsing) setParams(debounced ? { q: debounced } : {}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const meta = useAsync(async () => {
    return catalogApi.facets();
  }, []);

  const results = useAsync<SearchData | null>(async () => {
    if (browsing) {
      const page = await catalogApi.tracks({ language, genre, size: 50, sort: 'popular' });
      return { mode: 'browse' as const, tracks: page.content, albums: [], artists: [] };
    }
    if (debounced.length >= 2) return { mode: 'search' as const, ...(await catalogApi.search(debounced)) };
    return null;
  }, [debounced, language, genre]);

  const data = results.data;
  const nothing = data && !data.tracks.length && !data.albums.length && !data.artists.length;

  return (
    <div className="page">
      <h1 className="page-title">{browsing ? `${language || genre} music` : 'Search'}</h1>

      {!browsing && (
        <div className="search-box">
          <Icon name="search" size={20} />
          <input
            className="search-input"
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Songs, albums or artists"
            aria-label="Search"
            autoFocus
          />
        </div>
      )}
      {browsing && <Link to="/search" className="btn btn-ghost btn-sm back-link"><Icon name="chevron-left" size={16} /> All categories</Link>}

      {results.loading && !data && (browsing || debounced.length >= 2) && <SkeletonRows />}
      {Boolean(results.error) && <ErrorState error={results.error} onRetry={results.reload} />}
      {nothing && <EmptyState icon="search" title="No results">{browsing ? 'Nothing here yet.' : `We found nothing for "${debounced}". Check the spelling or try a different word.`}</EmptyState>}

      {data && !nothing && (
        <>
          {data.tracks.length > 0 && (
            <section className="section">
              <h2>Songs</h2>
              <TrackList tracks={data.tracks} onPlayIndex={(i) => player.playQueue(data.tracks, i)} />
            </section>
          )}
          {data.albums.length > 0 && <Section title="Albums">{data.albums.map((a) => <AlbumCard key={a.id} album={a} />)}</Section>}
          {data.artists.length > 0 && <Section title="Artists">{data.artists.map((a) => <ArtistCard key={a.id} artist={a} />)}</Section>}
        </>
      )}

      {!browsing && !debounced && meta.data && (
        <>
          <section className="section">
            <h2>Browse by language</h2>
            <div className="tiles">{meta.data.languages.map((l) => <BrowseTile key={l} label={l} to={`/search?language=${encodeURIComponent(l)}`} />)}</div>
          </section>
          <section className="section">
            <h2>Browse by genre</h2>
            <div className="tiles">{meta.data.genres.map((g) => <BrowseTile key={g} label={g} to={`/search?genre=${encodeURIComponent(g)}`} />)}</div>
          </section>
        </>
      )}
    </div>
  );
}
