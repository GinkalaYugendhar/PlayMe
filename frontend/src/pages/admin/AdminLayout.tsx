import { NavLink, Outlet } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const tab = ({ isActive }: { isActive: boolean }) => `tab ${isActive ? 'is-active' : ''}`;

export default function AdminLayout() {
  useDocumentTitle('Admin');
  return (
    <div className="page">
      <h1 className="page-title">Admin</h1>
      <nav className="tabs" aria-label="Admin sections">
        <NavLink to="/admin" end className={tab}>Overview</NavLink>
        <NavLink to="/admin/tracks" className={tab}>Tracks</NavLink>
        <NavLink to="/admin/albums" className={tab}>Albums</NavLink>
        <NavLink to="/admin/artists" className={tab}>Artists</NavLink>
        <NavLink to="/admin/users" className={tab}>Users</NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
