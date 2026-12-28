/** Small CPU height field. It is cheap at this size and the fish can read it. */
export class Water {
  w = 2;
  h = 2;
  cell = 10;
  a = new Float32Array(4);
  b = new Float32Array(4);

  resize(width: number, height: number) {
    this.cell = Math.max(6, Math.sqrt((width * height) / 26000));
    this.w = Math.ceil(width / this.cell) + 2;
    this.h = Math.ceil(height / this.cell) + 2;
    this.a = new Float32Array(this.w * this.h);
    this.b = new Float32Array(this.w * this.h);
  }

  /** Push the surface down (or up) in a soft disc. x, y, r in CSS pixels. */
  poke(x: number, y: number, r: number, amount: number) {
    const { w, h, cell, a } = this;
    const cx = x / cell, cy = y / cell, R = Math.max(1.2, r / cell);
    const x0 = Math.max(1, Math.floor(cx - R * 2)), x1 = Math.min(w - 2, Math.ceil(cx + R * 2));
    const y0 = Math.max(1, Math.floor(cy - R * 2)), y1 = Math.min(h - 2, Math.ceil(cy + R * 2));
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / (R * R);
        a[j * w + i] += amount * (1 - d2) * Math.exp(-d2 * 1.4); // zero-mean, so no lasting swell
      }
  }

  step() {
    const { w, h, a, b } = this;
    for (let j = 1; j < h - 1; j++) {
      const row = j * w;
      for (let i = row + 1; i < row + w - 1; i++) {
        const lap = a[i - 1] + a[i + 1] + a[i - w] + a[i + w] - 4 * a[i];
        b[i] = (a[i] * 2 - b[i] + lap * 0.22 - (a[i] - b[i]) * 0.0) * 0.988;
      }
    }
    this.a = b;
    this.b = a;
  }

  slope(x: number, y: number): [number, number] {
    const i = Math.min(this.w - 2, Math.max(1, Math.round(x / this.cell)));
    const j = Math.min(this.h - 2, Math.max(1, Math.round(y / this.cell)));
    const k = j * this.w + i;
    return [this.a[k + 1] - this.a[k - 1], this.a[k + this.w] - this.a[k - this.w]];
  }
}
