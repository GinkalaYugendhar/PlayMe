import { useEffect } from 'react';

export function useDocumentTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} - PlayMe` : 'PlayMe';
    return () => { document.title = 'PlayMe'; };
  }, [title]);
}
