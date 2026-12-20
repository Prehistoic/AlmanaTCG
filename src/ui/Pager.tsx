import { pageButtons } from './pagination';

/** Previous / next buttons and numbered pages; renders nothing when everything fits on one page. */
export function Pager({
  page,
  pageCount,
  onChange,
}: {
  /** The current page, from 0. */
  page: number;
  pageCount: number;
  onChange(page: number): void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav className="pager" aria-label="Result pages">
      <button disabled={page === 0} onClick={() => onChange(page - 1)} aria-label="Previous page">
        ‹
      </button>
      {pageButtons(page, pageCount).map((p, i) =>
        p === null ? (
          <span key={`gap${i}`} className="muted">
            …
          </span>
        ) : (
          <button
            key={p}
            className={p === page ? 'primary' : ''}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onChange(p)}
          >
            {p + 1}
          </button>
        ),
      )}
      <button
        disabled={page === pageCount - 1}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        ›
      </button>
    </nav>
  );
}
