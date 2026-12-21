import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { playlistApi } from '../api/services';
import type { Playlist, PlaylistRequest, Track } from '../types/api';
import { useAuth } from './AuthContext';

/** The signed-in user's playlists, shared by the sidebar, library page and "add to playlist" picker. */
export interface LibraryContextValue {
  playlists: Playlist[];
  reload: () => Promise<void>;
  create: (payload: PlaylistRequest) => Promise<Playlist>;
  pickerTrack: Track | null;
  openPicker: (track: Track | null) => void;
  closePicker: () => void;
  createOpen: boolean;
  openCreate: () => void;
  closeCreate: () => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const reload = useCallback(async () => {
    if (!userId) {
      setPlaylists([]);
      return;
    }
    try {
      setPlaylists(await playlistApi.list());
    } catch {
      /* the sidebar simply stays empty */
    }
  }, [userId]);

  useEffect(() => { reload(); }, [reload]);

  const create = useCallback(async (payload: PlaylistRequest) => {
    const created = await playlistApi.create(payload);
    setPlaylists((list) => [created, ...list]);
    return created;
  }, []);

  const value = useMemo<LibraryContextValue>(() => ({
    playlists, reload, create, pickerTrack, openPicker: setPickerTrack, closePicker: () => setPickerTrack(null),
    createOpen, openCreate: () => setCreateOpen(true), closeCreate: () => setCreateOpen(false),
  }), [playlists, reload, create, pickerTrack, createOpen]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>');
  return ctx;
}
