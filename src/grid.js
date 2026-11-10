const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const glyphs = text => [...segmenter.segment(String(text))].map(s => s.segment);
// UI delimiters occupy one cell even when Unicode classifies them as wide.
const singleCellBrackets = new Set([... '(){}<>«»‹›⟨⟩⟪⟫〈〉《》❨❩❪❫❬❭❮❯❰❱❲❳❴❵⦅⦆⦃⦄⦗⦘⦋⦌┌┐└┘╭╮╰╯╔╗╚╝├┤╠╣┣┫││║║→←←→▸◂▹◃◆◆◇◇■■□□●●［］【】〖〗〔〕⟦⟧「」『』⌈⌉⌊⌋']);
export function widthOf(glyph) {
  if (singleCellBrackets.has(glyph)) return 1;
  const cp = glyph.codePointAt(0);
  if (/^[\p{Mark}\u200d\ufe0f]+$/u.test(glyph)) return 0;
  if (/\p{Extended_Pictographic}/u.test(glyph) || cp >= 0x1100 && (
    cp <= 0x115f || cp >= 0x2e80 && cp <= 0xa4cf || cp >= 0xac00 && cp <= 0xd7a3 ||
    cp >= 0xf900 && cp <= 0xfaff || cp >= 0xfe10 && cp <= 0xfe6f ||
    cp >= 0xff01 && cp <= 0xff60 || cp >= 0xffe0 && cp <= 0xffe6 ||
    cp >= 0x20000 && cp <= 0x3ffff)) return 2;
  return 1;
}
export const textWidth = text => glyphs(text).reduce((n, g) => n + widthOf(g), 0);
export function fitText(text, width, ellipsis = false) {
  const chars = glyphs(String(text).replace(/[\r\n\t]/g, ' '));
  if (width <= 0) return '';
  const truncate = ellipsis && textWidth(chars.join('')) > width;
  let out = '', used = 0, limit = width - Number(truncate);
  for (const g of chars) { const w = widthOf(g); if (used + w > limit) break; out += g; used += w; }
  return out + (truncate ? '…' : '');
}
export function wrapText(text, width) {
  if (!Number.isInteger(width) || width < 1) throw new RangeError('width must be positive');
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '', used = 0;
    for (const g of glyphs(paragraph.replace(/\t/g, '    '))) {
      const w = widthOf(g);
      if (used + w > width && line) { lines.push(line); line = ''; used = 0; }
      if (w <= width) { line += g; used += w; }
    }
    lines.push(line);
  }
  return lines;
}
export class Grid {
  constructor(columns, rows) {
    if (![columns, rows].every(n => Number.isInteger(n) && n > 0 && n <= 1000))
      throw new RangeError('grid dimensions must be integers in 1..1000');
    this.columns = columns; this.rows = rows;
    this.clear();
  }
  clear() { this.cells = Array.from({ length: this.rows }, () => Array(this.columns).fill(null)); return this; }
  erase(x, y) {
    const row = this.cells[y];
    if (!row || x < 0 || x >= this.columns) return;
    if (row[x]?.continuation && x > 0) row[x - 1] = null;
    if (row[x]?.width === 2 && x + 1 < this.columns) row[x + 1] = null;
    row[x] = null;
  }
  write(x, y, text, style = {}) {
    if (!Number.isInteger(x) || !Number.isInteger(y)) throw new TypeError('coordinates must be integers');
    for (const g of glyphs(String(text))) {
      if (g === '\n') { y++; x = 0; continue; }
      const w = widthOf(g);
      if (!w) continue;
      if (y >= 0 && y < this.rows && x >= 0 && x + w <= this.columns) {
        this.erase(x, y); if (w === 2) this.erase(x + 1, y);
        this.cells[y][x] = { glyph: g, width: w, ...style };
        if (w === 2) this.cells[y][x + 1] = { continuation: true };
      }
      x += w;
    }
    return this;
  }
  toString() { return this.cells.map(row => row.map(c => c?.continuation ? '' : c?.glyph ?? ' ').join('').trimEnd()).join('\n'); }
}
