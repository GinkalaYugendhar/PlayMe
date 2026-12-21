import { Link } from 'react-router-dom';
import Icon, { type IconName } from '../../components/Icon';
import { ErrorState, Skeleton } from '../../components/ui';
import { adminApi } from '../../api/services';
import { useAsync } from '../../hooks/useAsync';
import type { Stats } from '../../types/api';
import { formatCount } from '../../utils/format';

const CARDS: ReadonlyArray<readonly [keyof Stats, string, IconName, string | null]> = [
  ['users', 'Listeners', 'users', '/admin/users'],
  ['tracks', 'Tracks', 'music', '/admin/tracks'],
  ['albums', 'Albums', 'disc', '/admin/albums'],
  ['artists', 'Artists', 'user', '/admin/artists'],
  ['playlists', 'Playlists', 'list', null],
  ['plays', 'Total plays', 'play', null],
];

export default function Dashboard() {
  const { data, loading, error, reload } = useAsync(() => adminApi.stats(), []);
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  return (
    <div className="stack-lg">
      <div className="stat-grid">
        {CARDS.map(([key, label, icon, to]) => {
          const body = (
            <>
              <span className="stat-icon"><Icon name={icon} size={20} /></span>
              <span className="stat-value">{loading || !data ? <Skeleton style={{ width: 60, height: 28 }} /> : formatCount(data[key])}</span>
              <span className="stat-label">{label}</span>
            </>
          );
          return to ? <Link key={key} to={to} className="stat">{body}</Link> : <div key={key} className="stat">{body}</div>;
        })}
      </div>
      <section className="card-panel">
        <h2>Quick start</h2>
        <ol className="steps">
          <li>Add an <Link to="/admin/artists">artist</Link> (name, bio and a photo).</li>
          <li>Optionally create an <Link to="/admin/albums">album</Link> with cover art.</li>
          <li><Link to="/admin/tracks">Upload a track</Link>: choose the audio file, artists, language and genre.</li>
        </ol>
      </section>
    </div>
  );
}
