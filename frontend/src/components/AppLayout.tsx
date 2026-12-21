import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import type { Playlist } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { initials } from '../utils/format';
import Cover from './Cover';
import Icon from './Icon';
import Menu from './Menu';
import Player from './Player';
import { PlaylistFormModal, PlaylistPickerModal } from './PlaylistModals';

const navClass = ({ isActive }: { isActive: boolean }) => `nav-link ${isActive ? 'is-active' : ''}`;

function Brand() {
  return (
    <NavLink to="/" className="brand" aria-label="PlayMe home">
      <img src="/logo.png" alt="" width="30" height="30" />
      <span>PlayMe</span>
    </NavLink>
  );
}

function Sidebar() {
  const library = useLibrary();
  const { user, isAdmin } = useAuth();
  return (
    <aside className="sidebar" aria-label="Primary">
      <Brand />
      <nav className="side-nav">
        <NavLink to="/" end className={navClass}><Icon name="home" /> Home</NavLink>
        <NavLink to="/search" className={navClass}><Icon name="search" /> Search</NavLink>
        {user && <NavLink to="/library" className={navClass}><Icon name="library" /> Your library</NavLink>}
        {user && <NavLink to="/liked" className={navClass}><Icon name="heart" /> Liked songs</NavLink>}
        {isAdmin && <NavLink to="/admin" className={navClass}><Icon name="shield" /> Admin</NavLink>}
      </nav>
      {user ? (
      <div className="side-playlists">
        <div className="side-head">
          <span>Playlists</span>
          <button type="button" className="icon-btn" onClick={library.openCreate} aria-label="Create playlist"><Icon name="plus" size={18} /></button>
        </div>
        <div className="side-list">
          {library.playlists.length === 0 && <p className="muted side-empty">Create your first playlist to organise your music.</p>}
          {library.playlists.map((pl) => (
            <NavLink key={pl.id} to={`/playlist/${pl.id}`} className={({ isActive }) => `side-playlist ${isActive ? 'is-active' : ''}`}>
              <Cover src={pl.coverUrl} name={pl.name} iconName="list" className="side-cover" />
              <span className="side-meta">
                <span className="side-name">{pl.name}</span>
                <span className="side-sub">{pl.trackCount} songs</span>
              </span>
            </NavLink>
          ))}
        </div>
      </div>
      ) : (
        <div className="side-playlists">
          <p className="muted side-empty">Sign in to like songs and build playlists.</p>
          <NavLink to="/login" className="btn btn-primary btn-sm">Sign in</NavLink>
        </div>
      )}
    </aside>
  );
}

function Topbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="topbar">
      <div className="topbar-brand"><Brand /></div>
      <div className="topbar-spacer" />
      {user ? (
        <>
          <Menu
            label="Account menu"
            icon="user"
            items={[
              { label: user.name || 'Profile', icon: 'user', onSelect: () => navigate('/profile') },
              isAdmin && { label: 'Admin', icon: 'shield', onSelect: () => navigate('/admin') },
              { label: 'Sign out', icon: 'logout', onSelect: async () => { await logout(); navigate('/login'); } },
            ]}
          />
          <button type="button" className="avatar" onClick={() => navigate('/profile')} aria-label="Your profile">{initials(user.name)}</button>
        </>
      ) : (
        <>
          <NavLink to="/login" className="btn btn-ghost btn-sm">Sign in</NavLink>
          <NavLink to="/register" className="btn btn-primary btn-sm">Sign up</NavLink>
        </>
      )}
    </header>
  );
}

function BottomNav() {
  const { user, isAdmin } = useAuth();
  return (
    <nav className="bottom-nav" aria-label="Primary">
      <NavLink to="/" end className={navClass}><Icon name="home" /><span>Home</span></NavLink>
      <NavLink to="/search" className={navClass}><Icon name="search" /><span>Search</span></NavLink>
      {user && <NavLink to="/library" className={navClass}><Icon name="library" /><span>Library</span></NavLink>}
      {!user && <NavLink to="/login" className={navClass}><Icon name="user" /><span>Sign in</span></NavLink>}
      {user && (
        <NavLink to={isAdmin ? '/admin' : '/profile'} className={navClass}>
          <Icon name={isAdmin ? 'shield' : 'user'} /><span>{isAdmin ? 'Admin' : 'Profile'}</span>
        </NavLink>
      )}
    </nav>
  );
}

export default function AppLayout() {
  const player = usePlayer();
  const library = useLibrary();
  const navigate = useNavigate();
  const location = useLocation();

  // Scroll to top on route change (the scroll container is <main>, not the window).
  useEffect(() => {
    document.getElementById('main')?.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className={`shell ${player.current ? 'has-player' : ''}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar />
      <Topbar />
      <main id="main" className="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Player />
      <BottomNav />
      <PlaylistPickerModal />
      {library.createOpen && (
        <PlaylistFormModal onClose={library.closeCreate} onSaved={(pl: Playlist) => navigate(`/playlist/${pl.id}`)} />
      )}
    </div>
  );
}
