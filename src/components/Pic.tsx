import { useSite } from '../context';
import { IMAGES, type ImgId } from '../data/images';

/** <img> with the page's asset prefix, intrinsic size (no layout shift) and an 800px variant. */
export function Pic({ id, className, sizes, eager, alt }: { id: ImgId; className?: string; sizes?: string; eager?: boolean; alt?: string }) {
  const { base, lang } = useSite();
  const img = IMAGES[id];
  return (
    <img
      className={className}
      src={`${base}images/${img.file}.webp`}
      srcSet={`${base}images/${img.file}-800.webp 800w, ${base}images/${img.file}.webp ${img.w}w`}
      sizes={sizes ?? '(max-width:800px) 100vw, 800px'}
      alt={alt ?? img[lang]}
      width={img.w} height={img.h}
      loading={eager ? undefined : 'lazy'} decoding={eager ? undefined : 'async'}
      fetchPriority={eager ? 'high' : undefined}
    />
  );
}
