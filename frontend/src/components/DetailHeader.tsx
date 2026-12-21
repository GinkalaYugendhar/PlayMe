import type { ReactNode } from 'react';
import Cover from './Cover';
import type { IconName } from './Icon';

/** Hero used by album, artist, playlist and liked-songs pages. */
interface DetailHeaderProps {
  kind: string;
  title: string;
  cover?: string | null;
  coverName?: string;
  round?: boolean;
  meta?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  iconName?: IconName;
}

export default function DetailHeader({ kind, title, cover, coverName, round, meta, description, actions, iconName }: DetailHeaderProps) {
  return (
    <header className="detail-head">
      <div className={`detail-cover ${round ? 'is-round' : ''}`}>
        <Cover src={cover} name={coverName || title} round={round} iconName={iconName} />
      </div>
      <div className="detail-info">
        <span className="detail-kind">{kind}</span>
        <h1 className="detail-title">{title}</h1>
        {description && <p className="detail-desc">{description}</p>}
        {meta && <p className="detail-meta">{meta}</p>}
        {actions && <div className="detail-actions">{actions}</div>}
      </div>
    </header>
  );
}
