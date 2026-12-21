import { useEffect, useState, type ReactNode } from 'react';
import { mediaUrl } from '../api/http';
import Cover from './Cover';
import Icon from './Icon';

/** Prev / next controls for server-paged tables. */
interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onPage: (page: number) => void;
}

export function Pagination({ page, totalPages, total, onPage }: PaginationProps) {
  if (!totalPages || totalPages <= 1) return total ? <p className="muted table-count">{total} total</p> : null;
  return (
    <div className="pagination">
      <span className="muted">{total} total</span>
      <div className="row-gap">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPage(page - 1)} disabled={page === 0}>Previous</button>
        <span>Page {page + 1} of {totalPages}</span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPage(page + 1)} disabled={page + 1 >= totalPages}>Next</button>
      </div>
    </div>
  );
}

interface ToolbarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}

export function Toolbar({ value, onChange, placeholder, children }: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="search-box search-box-sm">
        <Icon name="search" size={18} />
        <input className="search-input" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      </div>
      <div className="toolbar-actions">{children}</div>
    </div>
  );
}

/** File picker with live preview. `current` is the existing image URL when editing. */
interface ImageInputProps {
  label: string;
  current?: string | null;
  name?: string;
  round?: boolean;
  onChange: (file: File | null) => void;
  id: string;
}

export function ImageInput({ label, current, name, round = false, onChange, id }: ImageInputProps) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return (
    <div className="image-input">
      <div className="image-input-preview">
        {preview ? <img className={`cover ${round ? 'cover-round' : ''}`} src={preview} alt="" /> : <Cover src={current} name={name} round={round} />}
      </div>
      <div>
        <label htmlFor={id} className="field-label">{label}</label>
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            setPreview(file ? URL.createObjectURL(file) : null);
            onChange(file);
          }}
        />
        <p className="field-hint">JPG, PNG or WEBP, up to 5 MB.</p>
      </div>
    </div>
  );
}

export { mediaUrl };
