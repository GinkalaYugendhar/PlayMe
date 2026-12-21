import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import Icon, { type IconName } from './Icon';

/**
 * Small popover menu. items: [{ label, icon, onSelect, danger }] (falsy items are skipped).
 * Closes on outside click, Escape and selection; opens upward when near the viewport bottom.
 */
export interface MenuItem {
  label: string;
  icon?: IconName;
  onSelect: () => void;
  danger?: boolean;
}

interface MenuProps {
  /** Falsy entries are skipped, so items can be added conditionally. */
  items: Array<MenuItem | false | null | undefined>;
  label?: string;
  align?: 'left' | 'right';
  icon?: IconName;
}

export default function Menu({ items, label = 'More actions', align = 'right', icon = 'more' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const visible = items.filter((item): item is MenuItem => Boolean(item));

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (e: ReactMouseEvent) => {
    e.stopPropagation();
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      setUp(window.innerHeight - rect.bottom < visible.length * 44 + 24);
    }
    setOpen((o) => !o);
  };

  if (!visible.length) return null;
  return (
    <div className="menu" ref={rootRef}>
      <button type="button" className="icon-btn" onClick={toggle} aria-label={label} aria-haspopup="menu" aria-expanded={open}>
        <Icon name={icon} size={20} />
      </button>
      {open && (
        <div className={`menu-pop menu-${align} ${up ? 'menu-up' : ''}`} role="menu">
          {visible.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={`menu-item ${item.danger ? 'menu-item-danger' : ''}`}
              onClick={(e) => { e.stopPropagation(); setOpen(false); item.onSelect(); }}
            >
              {item.icon && <Icon name={item.icon} size={16} />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
