import { useState } from 'react';
import { mediaUrl } from '../api/http';
import { hueFromString } from '../utils/format';
import Icon, { type IconName } from './Icon';

/** Artwork with a generated gradient fallback (no artwork uploaded, or the image failed to load). */
interface CoverProps {
  src?: string | null;
  name?: string;
  round?: boolean;
  className?: string;
  iconName?: IconName;
}

export default function Cover({ src, name = '', round = false, className = '', iconName = 'music' }: CoverProps) {
  const [failed, setFailed] = useState(false);
  const url = mediaUrl(src);
  const hue = hueFromString(name || 'playme');
  const classes = `cover ${round ? 'cover-round' : ''} ${className}`;

  if (!url || failed) {
    return (
      <div
        className={`${classes} cover-fallback`}
        style={{ background: `linear-gradient(135deg, hsl(${hue} 55% 38%), hsl(${(hue + 50) % 360} 60% 22%))` }}
        aria-hidden="true"
      >
        <Icon name={iconName} size={28} />
      </div>
    );
  }
  return <img className={classes} src={url} alt="" loading="lazy" onError={() => setFailed(true)} />;
}
