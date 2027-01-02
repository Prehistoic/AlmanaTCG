import { useState } from 'react';
import { cardLabel, type Card } from '../games/types';
import { imageCandidates, isLandscape, isSidewaysBattlefield } from './imageSources';

/**
 * A card picture. If it cannot be loaded, the next candidate is tried (see `imageCandidates`), then
 * the card name is shown instead of a broken image (some sources lack pictures for new cards,
 * and a webview may not decode every format).
 */
export function CardImage({
  card,
  className,
  alt = cardLabel(card),
  full,
}: {
  card: Card;
  className?: string;
  alt?: string;
  /** The full-size picture, for the preview; lists use the small version when there is one. */
  full?: boolean;
}) {
  // Restarts from the card's own URL when the card changes.
  return <Picture key={card.imageUrl} card={card} className={className} alt={alt} full={full} />;
}

function Picture({
  card,
  className,
  alt,
  full,
}: {
  card: Card;
  className?: string;
  alt: string;
  full?: boolean;
}) {
  const candidates = imageCandidates(card, !!full);
  const [attempt, setAttempt] = useState(0);
  // Known once the picture is loaded: sideways cards are shown whole instead of cropped to portrait,
  // and a battlefield stored as a portrait picture is turned a quarter turn (CSS `.rotated`).
  const [shape, setShape] = useState<'landscape' | 'rotated'>();
  const src = candidates[attempt];
  if (src === undefined)
    return (
      <div className={`no-image ${className ?? ''}`} title={cardLabel(card)}>
        {cardLabel(card)}
      </div>
    );
  return (
    <img
      className={[className, shape].filter(Boolean).join(' ') || undefined}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={(e) => {
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
        if (isLandscape(w, h)) setShape('landscape');
        else setShape(isSidewaysBattlefield(card.category, w, h) ? 'rotated' : undefined);
      }}
      onError={() => setAttempt(attempt + 1)}
    />
  );
}
