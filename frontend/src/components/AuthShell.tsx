import type { ReactNode } from 'react';
import Icon from './Icon';

/** Two-column frame shared by login, register and password-reset pages. */
interface AuthShellProps {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export default function AuthShell({ title, subtitle, children, footer, wide = false }: AuthShellProps) {
  return (
    <div className="auth">
      <section className="auth-brand" aria-hidden="true">
        <div className="auth-brand-inner">
          <img src="/logo.png" alt="" width="56" height="56" />
          <h1>Music in your language.</h1>
          <p>Stream your favourites in Telugu, Hindi, Tamil, English and more, with playlists that follow you everywhere.</p>
          <ul>
            <li><Icon name="globe" size={18} /> Pick the languages you love</li>
            <li><Icon name="heart" size={18} /> Like songs and build playlists</li>
            <li><Icon name="queue" size={18} /> Seamless player on every screen</li>
          </ul>
        </div>
      </section>
      <section className="auth-panel">
        <div className={`auth-card ${wide ? 'auth-card-wide' : ''}`}>
          <div className="auth-logo"><img src="/logo.png" alt="" width="34" height="34" /><span>PlayMe</span></div>
          <h2 className="auth-title">{title}</h2>
          {subtitle && <p className="auth-sub">{subtitle}</p>}
          {children}
          {footer && <div className="auth-foot">{footer}</div>}
        </div>
      </section>
    </div>
  );
}
