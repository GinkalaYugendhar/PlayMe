import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="page">
      <EmptyState icon="search" title="This page does not exist" action={<Link to="/" className="btn btn-primary">Back to home</Link>}>
        The link may be broken or the page may have moved.
      </EmptyState>
    </div>
  );
}
