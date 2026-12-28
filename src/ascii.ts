/** Characters the pond is allowed to use. All plain ASCII. */
export const CHARS = ' .\'`,:;-_~=+"^!|/\\()<>[]{}?*iltjfrcvxzsoeaunwkhdbqpmyILJCYVXZTUOQSAHKNRGDBMWEFP0123456789&%$#@';
export const COLS = 2, ROWS = 3; // each character is described by how full its six parts are

export interface Glyphs { canvas: HTMLCanvasElement; shape: Float32Array; count: number }

/** Draw every character once at exact pixel size and measure where its ink is. */
export function makeGlyphs(cw: number, ch: number, family: string): Glyphs {
  const n = CHARS.length, canvas = document.createElement('canvas');
  canvas.width = cw * n; canvas.height = ch;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, ch);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = `600 ${(cw / 0.6).toFixed(2)}px ${family}, ui-monospace, Menlo, monospace`;
  for (let i = 0; i < n; i++) {
    c.save(); c.beginPath(); c.rect(i * cw, 0, cw, ch); c.clip();
    c.fillText(CHARS[i], (i + 0.5) * cw, ch * 0.76); c.restore();
  }
  const px = c.getImageData(0, 0, canvas.width, ch).data, shape = new Float32Array(n * 8);
  let most = 0;
  for (let i = 0; i < n; i++) {
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const part = Math.min(ROWS - 1, Math.floor((y / ch) * ROWS)) * COLS + Math.min(COLS - 1, Math.floor((x / cw) * COLS));
      shape[i * 8 + part] += px[(y * canvas.width + i * cw + x) * 4] / 255;
    }
    for (let k = 0; k < 6; k++) { shape[i * 8 + k] /= (cw * ch) / 6; most = Math.max(most, shape[i * 8 + k]); }
  }
  for (let i = 0; i < shape.length; i++) shape[i] /= most;
  return { canvas, shape, count: n };
}
