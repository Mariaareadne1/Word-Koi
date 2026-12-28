/** Record button for local development. Only imported when import.meta.env.DEV. */
export function recorder(canvas: HTMLCanvasElement) {
  if (new URLSearchParams(location.search).has('norec')) return;
  const b = document.createElement('button');
  b.textContent = 'Record';
  b.style.cssText = 'position:fixed;top:14px;right:14px;background:#fff3f0;z-index:9';
  document.body.append(b);
  let rec: MediaRecorder | null = null;
  b.onclick = () => {
    if (rec) { rec.stop(); return; }
    const type = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9'].find((t) => MediaRecorder.isTypeSupported(t));
    const chunks: Blob[] = [];
    rec = new MediaRecorder(canvas.captureStream(60), { mimeType: type, videoBitsPerSecond: 24e6 });
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(chunks, { type }));
      a.download = `word-koi.${type?.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      rec = null; b.textContent = 'Record';
    };
    rec.start(); b.textContent = 'Stop';
  };
}
