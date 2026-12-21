import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { libraryApi } from '../api/services';
import { errorMessage } from '../api/http';
import type { Track } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/**
 * Like state for one track. Every component showing the same track stays in sync through a
 * window event, so liking in the player updates the list row (and vice versa).
 * Anonymous visitors are sent to the sign-in page instead.
 */
export interface LikeEventDetail {
  id: number;
  liked: boolean;
  count: number;
}

export function useLike(track?: Pick<Track, 'id' | 'liked' | 'likes'> | null) {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, setState] = useState({ liked: !!track?.liked, count: track?.likes || 0 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setState({ liked: !!track?.liked, count: track?.likes || 0 });
  }, [track?.id, track?.liked, track?.likes]);

  useEffect(() => {
    const onLike = (e: Event) => {
      const detail = (e as CustomEvent<LikeEventDetail>).detail;
      if (detail.id === track?.id) setState({ liked: detail.liked, count: detail.count });
    };
    window.addEventListener('playme:like', onLike);
    return () => window.removeEventListener('playme:like', onLike);
  }, [track?.id]);

  const toggle = async () => {
    if (!track || busy) return;
    if (!user) {
      navigate('/login');
      return;
    }
    setBusy(true);
    const liked = !state.liked;
    try {
      if (liked) await libraryApi.like(track.id);
      else await libraryApi.unlike(track.id);
      window.dispatchEvent(new CustomEvent<LikeEventDetail>('playme:like', {
        detail: { id: track.id, liked, count: Math.max(0, state.count + (liked ? 1 : -1)) },
      }));
    } catch (e) {
      toast.error(errorMessage(e, 'Could not update your liked songs.'));
    } finally {
      setBusy(false);
    }
  };

  return { liked: state.liked, count: state.count, busy, toggle };
}
