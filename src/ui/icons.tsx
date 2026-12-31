import type { ReactNode } from 'react';

const base = {
  width: 48,
  height: 48,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const wrap = (children: ReactNode) => (
  <svg {...base} aria-hidden>
    {children}
  </svg>
);

export const DecksIcon = () =>
  wrap(
    <>
      <rect x="7" y="3" width="13" height="17" rx="2" />
      <path d="M4 7v13a1 1 0 0 0 1 1h11" />
    </>,
  );
export const BuilderIcon = () =>
  wrap(
    <>
      <path d="M14.5 5.5l4 4L8 20l-5 1 1-5z" />
      <path d="M13 7l4 4" />
    </>,
  );
export const CollectionIcon = () =>
  wrap(
    <>
      <rect x="3" y="4" width="7" height="16" rx="1.5" />
      <rect x="12" y="4" width="9" height="7" rx="1.5" />
      <rect x="12" y="13" width="9" height="7" rx="1.5" />
    </>,
  );
export const CartIcon = () =>
  wrap(
    <>
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path d="M2 3h3l2.4 11.5a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H6" />
    </>,
  );

/** Small arrow leaving a box, for "open this elsewhere" buttons; sized by the button. */
export const OpenIcon = () => (
  <svg {...base} width={16} height={16} aria-hidden>
    <path d="M14 4h6v6" />
    <path d="M20 4l-9 9" />
    <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);
