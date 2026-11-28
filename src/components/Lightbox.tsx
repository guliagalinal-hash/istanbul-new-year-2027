import { useEffect, useRef, useState } from 'react';
import { useSite } from '../context';
import { IMAGES, type ImgId } from '../data/images';

/** Simple accessible lightbox: Esc, arrows, swipe, focus restore. */
export function Lightbox({ items, start, onClose }: { items: ImgId[]; start: number; onClose: () => void }) {
  const { base, lang } = useSite();
  const [i, setI] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  const x0 = useRef<number | null>(null);
  const prev = useRef<Element | null>(null);
  const go = (d: number) => setI((n) => (n + d + items.length) % items.length);
  useEffect(() => {
    prev.current = document.activeElement; ref.current?.querySelector<HTMLElement>('button')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); };
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); (prev.current as HTMLElement | null)?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const img = IMAGES[items[i]];
  return (
    <div className="lb" role="dialog" aria-modal="true" aria-label={img[lang]} ref={ref} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { if (x0.current == null) return; const dx = e.changedTouches[0].clientX - x0.current; x0.current = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}>
      <button className="lb__close" type="button" onClick={onClose} aria-label="×">×</button>
      {items.length > 1 && <button className="lb__nav lb__nav--prev" type="button" onClick={() => go(-1)} aria-label="‹">‹</button>}
      <figure>
        <img src={`${base}images/${img.file}.webp`} alt={img[lang]} width={img.w} height={img.h} />
        <figcaption>{img[lang]}</figcaption>
      </figure>
      {items.length > 1 && <button className="lb__nav lb__nav--next" type="button" onClick={() => go(1)} aria-label="›">›</button>}
    </div>
  );
}
