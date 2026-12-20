import { useState } from 'react';
import type { Card } from '../games/types';
import { alternateImageUrl } from './cardImage';

/**
 * A card picture. If it cannot be loaded, the other .png / .jpg extension is tried once, then
 * the card name is shown instead of a broken image (some sources lack pictures for new cards,
 * and a webview may not decode every format).
 */
export function CardImage({
  card,
  className,
  alt = card.name,
}: {
  card: Card;
  className?: string;
  alt?: string;
}) {
  // Restarts from the card's own URL when the card changes.
  return <Picture key={card.imageUrl} card={card} className={className} alt={alt} />;
}

function Picture({ card, className, alt }: { card: Card; className?: string; alt: string }) {
  const [src, setSrc] = useState(card.imageUrl);
  const [failed, setFailed] = useState(!card.imageUrl);
  if (failed)
    return (
      <div className={`no-image ${className ?? ''}`} title={card.name}>
        {card.name}
      </div>
    );
  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => {
        // One retry with the other extension, only from the card's own URL.
        const other = src === card.imageUrl ? alternateImageUrl(src) : undefined;
        if (other) setSrc(other);
        else setFailed(true);
      }}
    />
  );
}
