import type { MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { useLike } from '../hooks/useLike';
import type { ArtistRef, Track } from '../types/api';
import { formatDuration } from '../utils/format';
import Cover from './Cover';
import Equalizer from './Equalizer';
import Icon from './Icon';
import Menu from './Menu';

export function LikeButton({ track, size = 20, className = '' }: { track: Track; size?: number; className?: string }) {
  const { liked, busy, toggle } = useLike(track);
  return (
    <button
      type="button"
      className={`icon-btn like-btn ${liked ? 'is-liked' : ''} ${className}`}
      onClick={(e: MouseEvent) => { e.stopPropagation(); toggle(); }}
      disabled={busy}
      aria-pressed={liked}
      aria-label={liked ? 'Remove from liked songs' : 'Add to liked songs'}
    >
      <Icon name="heart" size={size} filled={liked} />
    </button>
  );
}

export function ArtistLinks({ artists }: { artists?: ArtistRef[] | null }) {
  if (!artists?.length) return <span>Unknown artist</span>;
  return (
    <>
      {artists.map((a, i) => (
        <span key={a.id}>
          <Link to={`/artist/${a.id}`} className="link-subtle" onClick={(e) => e.stopPropagation()}>{a.name}</Link>
          {i < artists.length - 1 ? ', ' : ''}
        </span>
      ))}
    </>
  );
}

/** Shared "..." menu for any track: queue actions, playlist, navigation. */
interface TrackMenuProps {
  track: Track;
  onRemove?: (track: Track) => void;
  removeLabel?: string;
}

export function TrackMenu({ track, onRemove, removeLabel = 'Remove from this playlist' }: TrackMenuProps) {
  const player = usePlayer();
  const library = useLibrary();
  const { user } = useAuth();
  const navigate = useNavigate();
  const firstArtist = track.artists?.[0];
  const album = track.album;
  return (
    <Menu
      items={[
        { label: 'Play next', icon: 'queue', onSelect: () => player.playNext(track) },
        { label: 'Add to queue', icon: 'list', onSelect: () => player.addToQueue(track) },
        { label: 'Add to playlist', icon: 'plus', onSelect: () => (user ? library.openPicker(track) : navigate('/login')) },
        album && { label: 'Go to album', icon: 'disc', onSelect: () => navigate(`/album/${album.id}`) },
        firstArtist && { label: 'Go to artist', icon: 'user', onSelect: () => navigate(`/artist/${firstArtist.id}`) },
        onRemove && { label: removeLabel, icon: 'trash', danger: true, onSelect: () => onRemove(track) },
      ]}
      label={`More actions for ${track.title}`}
    />
  );
}

/** One row in a track list. Click (or tap) plays the track within its list. */
interface TrackRowProps {
  track: Track;
  position: number;
  onPlay: () => void;
  showAlbum?: boolean;
  showCover?: boolean;
  onRemove?: (track: Track) => void;
}

export function TrackRow({ track, position, onPlay, showAlbum = true, showCover = true, onRemove }: TrackRowProps) {
  const player = usePlayer();
  const isCurrent = player.current?.id === track.id;
  return (
    <div
      className={`track-row ${isCurrent ? 'is-current' : ''}`}
      onClick={onPlay}
      onKeyDown={(e) => { if (e.key === 'Enter') onPlay(); }}
      role="button"
      tabIndex={0}
      aria-label={`Play ${track.title}`}
    >
      <div className="track-pos">
        {isCurrent && player.playing ? <Equalizer /> : <span className="track-num">{position}</span>}
        <Icon name="play" size={16} className="track-play-hover" />
      </div>
      {showCover && <Cover src={track.coverUrl} name={track.title} className="track-cover" />}
      <div className="track-main">
        <div className="track-title">{track.title}</div>
        <div className="track-sub"><ArtistLinks artists={track.artists} /></div>
      </div>
      {showAlbum && (
        <div className="track-album">
          {track.album ? <Link to={`/album/${track.album.id}`} className="link-subtle" onClick={(e) => e.stopPropagation()}>{track.album.name}</Link> : <span className="muted">Single</span>}
        </div>
      )}
      <LikeButton track={track} size={18} />
      <div className="track-time">{formatDuration(track.durationSeconds)}</div>
      <div onClick={(e) => e.stopPropagation()}><TrackMenu track={track} onRemove={onRemove} /></div>
    </div>
  );
}

interface TrackListProps {
  tracks: Track[];
  onPlayIndex: (index: number) => void;
  showAlbum?: boolean;
  onRemove?: (track: Track) => void;
  startAt?: number;
}

export function TrackList({ tracks, onPlayIndex, showAlbum = true, onRemove, startAt = 1 }: TrackListProps) {
  return (
    <div className="track-list">
      <div className="track-head" aria-hidden="true">
        <span className="track-pos">#</span>
        <span className="track-main">Title</span>
        {showAlbum && <span className="track-album">Album</span>}
        <span className="track-time-head"><Icon name="clock" size={16} /></span>
      </div>
      {tracks.map((t, i) => (
        <TrackRow
          key={`${t.id}-${i}`}
          track={t}
          position={i + startAt}
          showAlbum={showAlbum}
          onPlay={() => onPlayIndex(i)}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}
