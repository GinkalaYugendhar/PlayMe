import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { catalogApi } from '../api/services';
import { mediaUrl } from '../api/http';
import type { Track } from '../types/api';
import { artistNames } from '../utils/format';
import { useToast } from './ToastContext';

/*
 * One <audio> element lives here for the whole session so playback survives navigation.
 * State is split in two contexts: the frequently changing playback position is isolated so the
 * rest of the UI does not re-render four times a second.
 */
export type RepeatMode = 'off' | 'all' | 'one';

export interface PlayerContextValue {
  queue: Track[];
  index: number;
  current: Track | null;
  playing: boolean;
  buffering: boolean;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  queueOpen: boolean;
  expanded: boolean;
  /** Replace the queue and start playing at startIndex. */
  playQueue: (tracks: Track[], startIndex?: number) => void;
  playTrack: (track: Track) => void;
  shufflePlay: (tracks: Track[]) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromQueue: (position: number) => void;
  playFromQueue: (position: number) => void;
  clearQueue: () => void;
  setQueueOpen: Dispatch<SetStateAction<boolean>>;
  setExpanded: Dispatch<SetStateAction<boolean>>;
}

export interface PlaybackTime {
  time: number;
  duration: number;
}

interface Latest {
  queue: Track[];
  index: number;
  shuffle: boolean;
  repeat: RepeatMode;
  time: number;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
const TimeContext = createContext<PlaybackTime>({ time: 0, duration: 0 });

const VOLUME_KEY = 'playme.volume';

function loadVolume() {
  const raw = localStorage.getItem(VOLUME_KEY);
  const value = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.8;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [loadKey, setLoadKey] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(loadVolume);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [queueOpen, setQueueOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const latest = useRef<Latest>({ queue, index, shuffle, repeat, time });
  latest.current = { queue, index, shuffle, repeat, time };
  const autoplay = useRef(false);
  const playRecorded = useRef(false);
  const playedInShuffle = useRef<Set<number>>(new Set());
  const history = useRef<number[]>([]);

  const current = index >= 0 ? queue[index] ?? null : null;

  // ---- navigation helpers --------------------------------------------------

  const go = useCallback((nextIndex: number, { remember = true }: { remember?: boolean } = {}) => {
    const { index: from } = latest.current;
    if (remember && from >= 0 && from !== nextIndex) history.current.push(from);
    autoplay.current = true;
    setIndex(nextIndex);
    setLoadKey((k) => k + 1);
  }, []);

  const computeNext = useCallback(() => {
    const { queue: q, index: i, shuffle: sh, repeat: rep } = latest.current;
    if (!q.length) return -1;
    if (sh && q.length > 1) {
      playedInShuffle.current.add(i);
      let pool = q.map((_, n) => n).filter((n) => !playedInShuffle.current.has(n));
      if (!pool.length) {
        if (rep === 'off') return -1;
        playedInShuffle.current = new Set([i]);
        pool = q.map((_, n) => n).filter((n) => n !== i);
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }
    if (i + 1 < q.length) return i + 1;
    return rep === 'all' ? 0 : -1;
  }, []);

  const stopAtEnd = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
    setPlaying(false);
    setTime(0);
  }, []);

  const next = useCallback(() => {
    const n = computeNext();
    if (n === -1) stopAtEnd();
    else go(n);
  }, [computeNext, go, stopAtEnd]);

  const previous = useCallback(() => {
    const a = audioRef.current;
    const { index: i, queue: q, repeat: rep, time: t } = latest.current;
    if (!a || !q.length) return;
    if (t > 3 || i < 0) {
      a.currentTime = 0;
      return;
    }
    const back = history.current.pop();
    if (back !== undefined && back < q.length) go(back, { remember: false });
    else if (i > 0) go(i - 1, { remember: false });
    else if (rep === 'all') go(q.length - 1, { remember: false });
    else a.currentTime = 0;
  }, [go]);

  // ---- public actions -------------------------------------------------------

  /** Replace the queue and start playing at startIndex. */
  const playQueue = useCallback((tracks: Track[], startIndex = 0) => {
    if (!tracks?.length) return;
    history.current = [];
    playedInShuffle.current = new Set();
    setQueue(tracks);
    autoplay.current = true;
    setIndex(Math.min(Math.max(startIndex, 0), tracks.length - 1));
    setLoadKey((k) => k + 1);
  }, []);

  const playTrack = useCallback((track: Track) => playQueue([track], 0), [playQueue]);

  const shufflePlay = useCallback((tracks: Track[]) => {
    if (!tracks?.length) return;
    setShuffle(true);
    playQueue(tracks, Math.floor(Math.random() * tracks.length));
  }, [playQueue]);

  const togglePlay = useCallback(() => {
    const a = audioRef.current;
    if (!a || !latest.current.queue.length) return;
    if (a.paused) {
      const p = a.play();
      if (p?.catch) p.catch(() => setPlaying(false));
    } else {
      a.pause();
    }
  }, []);

  const seek = useCallback((seconds: number) => {
    const a = audioRef.current;
    if (a && Number.isFinite(seconds)) {
      a.currentTime = seconds;
      setTime(seconds);
    }
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.min(1, Math.max(0, v));
    setVolumeState(clamped);
    setMuted(false);
    localStorage.setItem(VOLUME_KEY, String(clamped));
  }, []);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const toggleShuffle = useCallback(() => {
    playedInShuffle.current = new Set();
    setShuffle((s) => !s);
  }, []);

  const cycleRepeat = useCallback(() => setRepeat((r): RepeatMode => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')), []);

  const addToQueue = useCallback((track: Track) => {
    if (!latest.current.queue.length) {
      playQueue([track], 0);
      return;
    }
    setQueue((q) => [...q, track]);
    toast.success('Added to queue');
  }, [playQueue, toast]);

  const playNext = useCallback((track: Track) => {
    const { queue: q, index: i } = latest.current;
    if (!q.length) {
      playQueue([track], 0);
      return;
    }
    setQueue((list) => [...list.slice(0, i + 1), track, ...list.slice(i + 1)]);
    toast.success('Playing next');
  }, [playQueue, toast]);

  const removeFromQueue = useCallback((position: number) => {
    const { index: i } = latest.current;
    if (position === i) return; // the playing item stays; skip it instead
    setQueue((list) => list.filter((_, n) => n !== position));
    if (position < i) setIndex(i - 1);
  }, []);

  const playFromQueue = useCallback((position: number) => go(position), [go]);

  const clearQueue = useCallback(() => {
    setQueue([]);
    setIndex(-1);
    setPlaying(false);
    setQueueOpen(false);
    setExpanded(false);
    history.current = [];
  }, []);

  // ---- audio element wiring -------------------------------------------------

  // Load the new source whenever the user navigates to a track.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!current) {
      a.pause();
      a.removeAttribute('src');
      a.load();
      setTime(0);
      setDuration(0);
      return;
    }
    playRecorded.current = false;
    setTime(0);
    setDuration(current.durationSeconds || 0);
    a.src = mediaUrl(current.audioUrl) ?? '';
    if (autoplay.current) {
      const p = a.play();
      if (p?.catch) p.catch(() => setPlaying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, loadKey]);

  useEffect(() => {
    const a = audioRef.current;
    if (a) a.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const onEnded = useCallback(() => {
    const a = audioRef.current;
    if (latest.current.repeat === 'one' && a) {
      a.currentTime = 0;
      const p = a.play();
      if (p?.catch) p.catch(() => setPlaying(false));
      return;
    }
    next();
  }, [next]);

  const onTimeUpdate = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    setTime(a.currentTime);
    // Count a play only after 10 seconds of real listening, once per load.
    if (!playRecorded.current && a.currentTime >= 10) {
      playRecorded.current = true;
      const track = latest.current.queue[latest.current.index];
      if (track) catalogApi.play(track.id).catch(() => {});
    }
  }, []);

  const onError = useCallback(() => {
    const a = audioRef.current;
    if (!a?.getAttribute('src')) return;
    setPlaying(false);
    setBuffering(false);
    toast.error('This track could not be played.');
  }, [toast]);

  // ---- OS media controls (lock screen, headset buttons) ------------------------

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!current) {
      navigator.mediaSession.metadata = null;
      return;
    }
    const cover = current.coverUrl ? new URL(mediaUrl(current.coverUrl) ?? '', window.location.origin).href : undefined;
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: current.title,
      artist: artistNames(current.artists),
      album: current.album?.name || '',
      artwork: cover ? [{ src: cover, sizes: '512x512', type: 'image/png' }] : [],
    });
  }, [current]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return undefined;
    const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* unsupported action */ }
    };
    set('play', togglePlay);
    set('pause', togglePlay);
    set('previoustrack', previous);
    set('nexttrack', next);
    set('seekto', (d) => d.seekTime != null && seek(d.seekTime));
    return () => (['play', 'pause', 'previoustrack', 'nexttrack', 'seekto'] as const).forEach((a) => set(a, null));
  }, [togglePlay, previous, next, seek]);

  // Space toggles playback unless the user is typing or focused on an interactive control.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag) || el?.isContentEditable) return;
      if (!latest.current.queue.length) return;
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay]);

  // ---- context values ---------------------------------------------------------

  const timeValue = useMemo(() => ({ time, duration }), [time, duration]);

  const value = useMemo<PlayerContextValue>(() => ({
    queue, index, current, playing, buffering, volume, muted, shuffle, repeat, queueOpen, expanded,
    playQueue, playTrack, shufflePlay, togglePlay, next, previous, seek, setVolume, toggleMute,
    toggleShuffle, cycleRepeat, addToQueue, playNext, removeFromQueue, playFromQueue, clearQueue,
    setQueueOpen, setExpanded,
  }), [queue, index, current, playing, buffering, volume, muted, shuffle, repeat, queueOpen, expanded,
    playQueue, playTrack, shufflePlay, togglePlay, next, previous, seek, setVolume, toggleMute,
    toggleShuffle, cycleRepeat, addToQueue, playNext, removeFromQueue, playFromQueue, clearQueue]);

  return (
    <PlayerContext.Provider value={value}>
      <TimeContext.Provider value={timeValue}>
        {children}
        <audio
          ref={audioRef}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={onEnded}
          onTimeUpdate={onTimeUpdate}
          onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
          onWaiting={() => setBuffering(true)}
          onCanPlay={() => setBuffering(false)}
          onPlaying={() => setBuffering(false)}
          onError={onError}
        />
      </TimeContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside <PlayerProvider>');
  return ctx;
}

export function usePlaybackTime(): PlaybackTime {
  return useContext(TimeContext);
}
