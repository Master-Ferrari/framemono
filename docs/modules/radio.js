// 6-dot Braille column bitmasks (dots 1..6 only -> always 3-row geometry, never sets 0x40/0x80)
const LEFT_BAR_BITS = [0x00, 0x04, 0x06, 0x07];
const RIGHT_BAR_BITS = [0x00, 0x20, 0x30, 0x38];

export function formatBrailleHistogram(bars) {
  const clamp = (v) => Math.max(0, Math.min(3, Math.round(Number(v) || 0)));
  const b0 = clamp(bars?.[0]);
  const b1 = clamp(bars?.[1]);
  const b2 = clamp(bars?.[2]);
  const b3 = clamp(bars?.[3]);
  const c1 = String.fromCharCode(0x2800 | LEFT_BAR_BITS[b0] | RIGHT_BAR_BITS[b1]);
  const c2 = String.fromCharCode(0x2800 | LEFT_BAR_BITS[b2] | RIGHT_BAR_BITS[b3]);
  return c1 + c2;
}
