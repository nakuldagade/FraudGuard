import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '../../lib/format';

interface Props {
  page: number; // 0-based
  size: number;
  totalPages: number;
  totalElements: number;
  onPage: (page: number) => void;
}

export function Pagination({ page, size, totalPages, totalElements, onPage }: Props) {
  if (totalElements === 0) return null;
  const first = page * size + 1;
  const last = Math.min(totalElements, first + size - 1);
  return (
    <nav className="pagination" aria-label="Pages">
      <p className="muted num">{formatNumber(first)} to {formatNumber(last)} of {formatNumber(totalElements)}</p>
      <div className="pagination-buttons">
        <button type="button" className="btn btn-small" disabled={page <= 0} onClick={() => onPage(page - 1)}>
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </button>
        <span className="num">Page {page + 1} of {formatNumber(Math.max(1, totalPages))}</span>
        <button type="button" className="btn btn-small" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>
          Next <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
