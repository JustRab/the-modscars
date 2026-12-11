// Emojis como imágenes Twemoji: todos ven lo mismo (Windows no dibuja banderas).
const seg = new Intl.Segmenter('es', { granularity: 'grapheme' });

export const graphemes = (s: string): string[] =>
  [...seg.segment(s || '')].map((g) => g.segment).filter((g) => g.trim());

export function codeFor(g: string): string {
  const raw = g.includes('‍') ? g : g.replace(/️/g, '');
  return [...raw].map((c) => c.codePointAt(0)!.toString(16)).join('-');
}

export const emojiUrl = (g: string) => `${import.meta.env.BASE_URL}emoji/${codeFor(g)}.svg`;

/** HTML <img> para cada emoji del texto. */
export function emojiHTML(s: string, cls = 'emo'): string {
  return graphemes(s)
    .map((g) => `<img class="${cls}" src="${emojiUrl(g)}" alt="${g}" draggable="false" onerror="this.replaceWith(document.createTextNode(this.alt))">`)
    .join('');
}

const cache = new Map<string, HTMLImageElement>();
/** Imagen lista para dibujar en canvas. */
export function emojiImg(g: string): HTMLImageElement {
  let img = cache.get(g);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = emojiUrl(g);
    cache.set(g, img);
  }
  return img;
}
export const preloadEmojis = (s: string) => graphemes(s).forEach(emojiImg);

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
