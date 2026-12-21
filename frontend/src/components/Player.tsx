import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { usePlaybackTime, usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../utils/format';
import Cover from './Cover';
import Icon from './Icon';
import { ArtistLinks, LikeButton } from './TrackRow';

function SeekBar({ compact = false }: { compact?: boolean }) {
  const { time, duration } = usePlaybackTime();
  const { seek, current } = usePlayer();
  const max = duration || current?.durationSeconds || 0;
  const pct = max ? Math.min(100, (time / max) * 100) : 0;
  return (
    <div className={`seek-wrap ${compact ? 'seek-compact' : ''}`}>
      <span className="seek-time">{formatDuration(time)}</span>
      <input
        type="range"
        className="range"
        min="0"
        max={max}
        step="0.1"
        value={Math.min(time, max)}
        onChange={(e) => seek(Number(e.target.value))}
        style={{ '--pct': `${pct}%` } as CSSProperties}
        aria-label="Seek"
        disabled={!max}
      />
      <span className="seek-time">{formatDuration(max)}</span>
    </div>
  );
}

function Controls({ large = false }: { large?: boolean }) {
  const p = usePlayer();
  const disabled = !p.current;
  return (
    <div className={`controls ${large ? 'controls-large' : ''}`}>
      <button type="button" className={`icon-btn ${p.shuffle ? 'is-active' : ''}`} onClick={p.toggleShuffle} aria-pressed={p.shuffle} aria-label="Shuffle" disabled={disabled}>
        <Icon name="shuffle" size={large ? 22 : 18} />
      </button>
      <button type="button" className="icon-btn" onClick={p.previous} aria-label="Previous" disabled={disabled}>
        <Icon name="prev" size={large ? 28 : 22} />
      </button>
      <button type="button" className="play-btn" onClick={p.togglePlay} aria-label={p.playing ? 'Pause' : 'Play'} disabled={disabled}>
        {p.buffering && p.playing ? <span className="spinner spinner-sm" /> : <Icon name={p.playing ? 'pause' : 'play'} size={large ? 30 : 22} />}
      </button>
      <button type="button" className="icon-btn" onClick={p.next} aria-label="Next" disabled={disabled}>
        <Icon name="next" size={large ? 28 : 22} />
      </button>
      <button type="button" className={`icon-btn ${p.repeat !== 'off' ? 'is-active' : ''}`} onClick={p.cycleRepeat} aria-label={`Repeat ${p.repeat}`} disabled={disabled}>
        <Icon name={p.repeat === 'one' ? 'repeat-one' : 'repeat'} size={large ? 22 : 18} />
      </button>
    </div>
  );
}

function VolumeControl() {
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const shown = muted ? 0 : volume;
  return (
    <div className="volume">
      <button type="button" className="icon-btn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
        <Icon name={shown === 0 ? 'mute' : 'volume'} size={20} />
      </button>
      <input
        type="range"
        className="range"
        min="0"
        max="1"
        step="0.01"
        value={shown}
        onChange={(e) => setVolume(Number(e.target.value))}
        style={{ '--pct': `${shown * 100}%` } as CSSProperties}
        aria-label="Volume"
      />
    </div>
  );
}

/** Desktop bar (hidden on small screens via CSS). */
function PlayerBar() {
  const p = usePlayer();
  const t = p.current;
  return (
    <footer className="player" aria-label="Player">
      <div className="player-track">
        {t ? (
          <>
            <Cover src={t.coverUrl} name={t.title} className="player-cover" />
            <div className="player-meta">
              <div className="player-title" title={t.title}>{t.title}</div>
              <div className="player-artist"><ArtistLinks artists={t.artists} /></div>
            </div>
            <LikeButton track={t} />
          </>
        ) : (
          <div className="player-idle">Pick something to play</div>
        )}
      </div>
      <div className="player-center">
        <Controls />
        <SeekBar />
      </div>
      <div className="player-right">
        <button type="button" className={`icon-btn ${p.queueOpen ? 'is-active' : ''}`} onClick={() => p.setQueueOpen(!p.queueOpen)} aria-label="Queue" aria-pressed={p.queueOpen}>
          <Icon name="queue" size={20} />
        </button>
        <VolumeControl />
      </div>
    </footer>
  );
}

/** Mobile mini player; tapping it opens the full-screen sheet. */
function MiniPlayer() {
  const p = usePlayer();
  const { time, duration } = usePlaybackTime();
  const t = p.current;
  if (!t) return null;
  const max = duration || t.durationSeconds || 0;
  return (
    <div className="mini" style={{ '--pct': `${max ? Math.min(100, (time / max) * 100) : 0}%` } as CSSProperties}>
      <button type="button" className="mini-main" onClick={() => p.setExpanded(true)} aria-label="Open now playing">
        <Cover src={t.coverUrl} name={t.title} className="mini-cover" />
        <span className="mini-meta">
          <span className="player-title">{t.title}</span>
          <span className="player-artist">{t.artists?.map((a) => a.name).join(', ')}</span>
        </span>
      </button>
      <LikeButton track={t} />
      <button type="button" className="icon-btn mini-play" onClick={p.togglePlay} aria-label={p.playing ? 'Pause' : 'Play'}>
        <Icon name={p.playing ? 'pause' : 'play'} size={26} />
      </button>
      <div className="mini-progress" aria-hidden="true" />
    </div>
  );
}

function NowPlayingSheet() {
  const p = usePlayer();
  const t = p.current;
  if (!p.expanded || !t) return null;
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Now playing">
      <div className="sheet-top">
        <button type="button" className="icon-btn" onClick={() => p.setExpanded(false)} aria-label="Close now playing"><Icon name="chevron-down" size={26} /></button>
        <span className="sheet-label">Now playing</span>
        <button type="button" className={`icon-btn ${p.queueOpen ? 'is-active' : ''}`} onClick={() => p.setQueueOpen(!p.queueOpen)} aria-label="Queue"><Icon name="queue" size={22} /></button>
      </div>
      <div className="sheet-art"><Cover src={t.coverUrl} name={t.title} /></div>
      <div className="sheet-info">
        <div>
          <div className="sheet-title">{t.title}</div>
          <div className="sheet-artist">
            {t.artists?.map((a, i) => (
              <span key={a.id}>
                <Link to={`/artist/${a.id}`} className="link-subtle" onClick={() => p.setExpanded(false)}>{a.name}</Link>
                {i < t.artists.length - 1 ? ', ' : ''}
              </span>
            ))}
          </div>
        </div>
        <LikeButton track={t} size={26} />
      </div>
      <SeekBar />
      <Controls large />
    </div>
  );
}

function QueuePanel() {
  const p = usePlayer();
  if (!p.queueOpen) return null;
  return (
    <aside className="queue" aria-label="Queue">
      <div className="queue-head">
        <h2>Queue</h2>
        <div className="queue-actions">
          {p.queue.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={p.clearQueue}>Clear</button>}
          <button type="button" className="icon-btn" onClick={() => p.setQueueOpen(false)} aria-label="Close queue"><Icon name="x" /></button>
        </div>
      </div>
      {p.queue.length === 0 ? (
        <p className="muted queue-empty">Your queue is empty. Play a song or choose "Add to queue".</p>
      ) : (
        <ol className="queue-list">
          {p.queue.map((track, i) => (
            <li key={`${track.id}-${i}`} className={`queue-item ${i === p.index ? 'is-current' : ''}`}>
              <button type="button" className="queue-play" onClick={() => p.playFromQueue(i)} aria-label={`Play ${track.title}`}>
                <Cover src={track.coverUrl} name={track.title} className="queue-cover" />
                <span className="queue-meta">
                  <span className="track-title">{track.title}</span>
                  <span className="track-sub">{track.artists?.map((a) => a.name).join(', ')}</span>
                </span>
              </button>
              {i !== p.index && (
                <button type="button" className="icon-btn" onClick={() => p.removeFromQueue(i)} aria-label={`Remove ${track.title} from queue`}>
                  <Icon name="x" size={16} />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

export default function Player() {
  return (
    <>
      <PlayerBar />
      <MiniPlayer />
      <NowPlayingSheet />
      <QueuePanel />
    </>
  );
}
