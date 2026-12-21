import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import type { Album, Artist, Playlist, Track } from '../types/api';
import { artistNames, formatYear } from '../utils/format';
import Cover from './Cover';
import Equalizer from './Equalizer';
import Icon from './Icon';

/** Square card for a track; the cover button plays it in the context of its rail. */
export function TrackCard({ track, onPlay }: { track: Track; onPlay: () => void }) {
  const player = usePlayer();
  const isCurrent = player.current?.id === track.id;
  return (
    <div className="card">
      <button type="button" className="card-art" onClick={onPlay} aria-label={`Play ${track.title}`}>
        <Cover src={track.coverUrl} name={track.title} />
        <span className={`card-play ${isCurrent && player.playing ? 'is-on' : ''}`}>
          {isCurrent && player.playing ? <Equalizer /> : <Icon name="play" size={22} />}
        </span>
      </button>
      <div className="card-title" title={track.title}>{track.title}</div>
      <div className="card-sub">{artistNames(track.artists)}</div>
    </div>
  );
}

export function AlbumCard({ album }: { album: Album }) {
  return (
    <Link to={`/album/${album.id}`} className="card card-link">
      <div className="card-art"><Cover src={album.coverUrl} name={album.name} iconName="disc" /></div>
      <div className="card-title" title={album.name}>{album.name}</div>
      <div className="card-sub">{[formatYear(album.releaseDate), artistNames(album.artists)].filter(Boolean).join(' - ')}</div>
    </Link>
  );
}

export function ArtistCard({ artist }: { artist: Artist }) {
  return (
    <Link to={`/artist/${artist.id}`} className="card card-link card-artist">
      <div className="card-art"><Cover src={artist.imageUrl} name={artist.name} round iconName="user" /></div>
      <div className="card-title" title={artist.name}>{artist.name}</div>
      <div className="card-sub">Artist</div>
    </Link>
  );
}

export function PlaylistCard({ playlist }: { playlist: Playlist }) {
  return (
    <Link to={`/playlist/${playlist.id}`} className="card card-link">
      <div className="card-art"><Cover src={playlist.coverUrl} name={playlist.name} iconName="list" /></div>
      <div className="card-title" title={playlist.name}>{playlist.name}</div>
      <div className="card-sub">{playlist.trackCount} {playlist.trackCount === 1 ? 'song' : 'songs'}</div>
    </Link>
  );
}

/** Titled horizontal rail. Children are cards. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      <div className="rail">{children}</div>
    </section>
  );
}
