import { useEffect, useState } from 'react';
import type { PageResponse } from '../types/api';
import { useAsync, type UseAsync } from './useAsync';
import { useDebounced } from './useDebounced';

export interface PageParams {
  q: string;
  page: number;
  size: number;
  [key: string]: string | number;
}

export interface UsePaged<T> extends UseAsync<PageResponse<T>> {
  page: number;
  setPage: (page: number) => void;
  pageSize: number;
  query: string;
}

/** Server-paged list with a debounced search box. fetchPage receives { q, page, size }. */
export function usePaged<T>(
  fetchPage: (params: PageParams) => Promise<PageResponse<T>>,
  { search = '', pageSize = 15 }: { search?: string; pageSize?: number } = {},
): UsePaged<T> {
  const [page, setPage] = useState(0);
  const debounced = useDebounced(search, 350);
  useEffect(() => { setPage(0); }, [debounced]);
  const state = useAsync(() => fetchPage({ q: debounced, page, size: pageSize }), [debounced, page]);
  return { ...state, page, setPage, pageSize, query: debounced };
}
