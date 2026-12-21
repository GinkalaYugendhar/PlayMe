import { useParams } from 'react-router-dom';

/** Reads a numeric route parameter (`/album/:id`). A missing or malformed value yields NaN, which the API rejects with a 4xx. */
export function useRouteId(name = 'id'): number {
  const value = useParams()[name];
  return value === undefined || value.trim() === '' ? Number.NaN : Number(value);
}
