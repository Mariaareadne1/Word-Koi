import { FAMILY } from './render';

/** The pond as it is right now, printed on a little card. */
export function picture(pond: HTMLCanvasElement, text: string): Promise<Blob> {
  const w = 1600, m = 44, foot = 128;
  const ratio = Math.min(1.25, pond.height / pond.width), ih = Math.round((w - m * 2) * ratio);
  const c = document.createElement('canvas');
  c.width = w; c.height = ih + m + foot;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff3f0';
  x.fillRect(0, 0, c.width, c.height);
  x.save();
  x.beginPath();
  x.roundRect(m, m, w - m * 2, ih, 26);
  x.clip();
  const sh = pond.width * ratio;
  x.drawImage(pond, 0, (pond.height - sh) / 2, pond.width, sh, m, m, w - m * 2, ih);
  x.restore();
  x.fillStyle = '#12393f';
  x.textBaseline = 'middle';
  const y = m + ih + foot / 2 + 2;
  x.font = `800 34px ${FAMILY}`;
  const tag = 'word koi', tw = x.measureText(tag).width;
  x.textAlign = 'right';
  x.fillText(tag, w - m - 6, y);
  x.textAlign = 'left';
  let size = 52;
  do x.font = `900 ${size}px ${FAMILY}, system-ui, sans-serif`; while (x.measureText(text).width > w - m * 2 - tw - 60 && --size > 18);
  x.fillText(text, m + 6, y);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}
