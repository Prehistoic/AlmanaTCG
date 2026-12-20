import { useState } from 'react';
import { cardLabel, type Card } from '../games/types';
import { imageCandidates } from './cardImage';

/**
 * A card picture. If it cannot be loaded, the next candidate is tried (see `imageCandidates`), then
 * the card name is shown instead of a broken image (some sources lack pictures for new cards,
 * and a webview may not decode every format).
 */
export function CardImage({
  card,
  className,
  alt = cardLabel(card),
}: {
  card: Card;
  className?: string;
  alt?: string;
}) {
  // Restarts from the card's own URL when the card changes.
  return <Picture key={card.imageUrl} card={card} className={className} alt={alt} />;
}

function Picture({ card, className, alt }: { card: Card; className?: string; alt: string }) {
  const candidates = imageCandidates(card);
  const [attempt, setAttempt] = useState(0);
  const src = candidates[attempt];
  if (src === undefined)
    return (
      <div className={`no-image ${className ?? ''}`} title={cardLabel(card)}>
        {cardLabel(card)}
      </div>
    );
  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setAttempt(attempt + 1)}
    />
  );
}
