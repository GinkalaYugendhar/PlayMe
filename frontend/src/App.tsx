import { useEffect, useRef } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import { PublicOnly, RequireAdmin, RequireAuth, SessionGate } from './components/Guards';
import { useAuth } from './context/AuthContext';
import { usePlayer } from './context/PlayerContext';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import ManageAlbums from './pages/admin/ManageAlbums';
import ManageArtists from './pages/admin/ManageArtists';
import ManageTracks from './pages/admin/ManageTracks';
import ManageUsers from './pages/admin/ManageUsers';
import AlbumPage from './pages/Album';
import ArtistPage from './pages/Artist';
import ForgotPassword from './pages/ForgotPassword';
import Home from './pages/Home';
import Library from './pages/Library';
import Liked from './pages/Liked';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import PlaylistPage from './pages/Playlist';
import Profile from './pages/Profile';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import Search from './pages/Search';

/** Stops playback and empties the queue when the user signs out. */
function PlayerReset() {
  const { user } = useAuth();
  const { clearQueue } = usePlayer();
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (wasSignedIn.current && !user) clearQueue();
    wasSignedIn.current = Boolean(user);
  }, [user, clearQueue]);
  return null;
}

export default function App() {
  return (
    <>
      <PlayerReset />
      <Routes>
        <Route element={<PublicOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* The catalogue and shared playlists are public; the library, profile and admin need an account. */}
        <Route element={<SessionGate />}>
          <Route element={<AppLayout />}>
            <Route index element={<Home />} />
            <Route path="search" element={<Search />} />
            <Route path="playlist/:id" element={<PlaylistPage />} />
            <Route path="album/:id" element={<AlbumPage />} />
            <Route path="artist/:id" element={<ArtistPage />} />
            <Route element={<RequireAuth />}>
              <Route path="library" element={<Library />} />
              <Route path="liked" element={<Liked />} />
              <Route path="profile" element={<Profile />} />
              <Route path="admin" element={<RequireAdmin />}>
                <Route element={<AdminLayout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="tracks" element={<ManageTracks />} />
                  <Route path="albums" element={<ManageAlbums />} />
                  <Route path="artists" element={<ManageArtists />} />
                  <Route path="users" element={<ManageUsers />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
