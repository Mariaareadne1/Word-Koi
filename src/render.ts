import type { RGB } from './varieties';
import type { Water } from './water';

const QUAD_VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;

const NOISE = `
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y); }
float fbm(vec2 p){ return n1(p)*.55+n1(p*2.1+7.)*.28+n1(p*4.3+3.)*.17; }
// Light focused by the surface gathers along the borders between cells.
float web(vec2 p,float t){
  p+=.55*vec2(n1(p*.9+t*.21),n1(p*.9-t*.17+9.))+.24*vec2(n1(p*2.3-t*.2+3.),n1(p*2.3+t*.23+5.));
  vec2 i=floor(p),f=fract(p); float a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h2(i+g); o=.5+.42*sin(t+6.283*o);
    float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; }
  return b-a; }
`;

const FLOOR_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec2 size; uniform float t; uniform sampler2D hgt; uniform vec2 hs; uniform float unit;
${NOISE}
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*size;
  vec2 c=(px-size*vec2(.44,.42))/max(size.x,size.y);
  float deep=smoothstep(.02,.72,length(c*vec2(.95,1.25)));
  float m=fbm(px/unit*1.1+20.);
  vec3 col=mix(vec3(.180,.640,.610),vec3(.020,.262,.330),deep);
  col=mix(col,col*vec3(.70,.86,.90),smoothstep(.42,.70,m)*.55);
  // pebbles, barely there
  vec2 q=px/unit*9.; vec2 i=floor(q),f=fract(q); float best=9.; vec2 id;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=h2(i+g);float d=length(g+r-f);if(d<best){best=d;id=i+g;}}
  col*=1.+(.5-best)*.10*(.4+h2(id+4.).x);
  vec2 hu=vec2(px.x,px.y)/hs;
  float e=1./256.; float hh=texture(hgt,hu).r;
  float lap=texture(hgt,hu+vec2(e,0)).r+texture(hgt,hu-vec2(e,0)).r+texture(hgt,hu+vec2(0,e)).r+texture(hgt,hu-vec2(0,e)).r-4.*hh;
  vec2 bend=vec2(texture(hgt,hu+vec2(e,0)).r-hh,texture(hgt,hu+vec2(0,e)).r-hh);
  float w1=web(px/unit*2.9+bend*2.,t*.55), w2=web(px/unit*4.9+5.+bend*2.,t*.42+3.);
  float pool=.35+.9*smoothstep(.30,.68,fbm(px/unit*.9+t*.02));
  float light=pow(1.-smoothstep(0.,.42,w1),2.4)*.62+pow(1.-smoothstep(0.,.38,w2),2.2)*.36;
  col+=vec3(.62,.80,.64)*light*pool*mix(.36,.10,deep);
  col-=clamp(lap,-.5,.5)*vec3(.55,.75,.65)*.55;
  o=vec4(col,1);
}`;

const WATER_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D scene,hgt; uniform vec2 size,hs; uniform float t,unit,calm;
${NOISE}
float H(vec2 px){ vec2 a=px/unit; return texture(hgt,px/hs).r + calm*.15*(n1(a*3.1+vec2(t*.35,-t*.22))+.6*n1(a*6.3+vec2(-t*.4,t*.5))); }
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*size; float e=unit*.022;
  vec2 g=vec2(H(px+vec2(e,0))-H(px-vec2(e,0)),H(px+vec2(0,e))-H(px-vec2(0,e)));
  vec2 off=clamp(g*unit*.075,-9.,9.);
  vec2 s=(px+off)/size; vec3 col=texture(scene,vec2(s.x,1.-s.y)).rgb;
  // a pink sky, seen only where the surface tilts
  float tilt=dot(g,normalize(vec2(-.7,-1.)));
  float amt=length(g);
  col=mix(col,vec3(1.,.72,.80),clamp(smoothstep(.05,.62,tilt)*.66,0.,1.));
  col=mix(col,vec3(.02,.20,.27),clamp(smoothstep(.12,.9,-tilt)*.42,0.,1.));
  col+=vec3(1.,.93,.90)*pow(clamp(tilt*1.3,0.,1.),5.)*.42;
  vec2 v=uv-.5; col*=1.-dot(v,v)*.34;
  o=vec4(col,1);
}`;

const GLYPH_VS = `#version 300 es
in vec2 p; in vec4 a; in vec4 b; in vec2 c; uniform vec2 size,off; uniform float grow;
out vec2 uv; out vec4 col; flat out float raw;
void main(){ float cs=cos(a.w),sn=sin(a.w); vec2 q=(p-.5)*a.z*grow; q=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs)+a.xy+off;
  float n=16.; uv=(vec2(mod(c.x,n),floor(c.x/n))+mix(vec2(.02),vec2(.98),p))/n; col=b; raw=c.y;
  gl_Position=vec4(q/size*vec2(2,-2)+vec2(-1,1),0,1); }`;
const GLYPH_FS = `#version 300 es
precision mediump float; in vec2 uv; in vec4 col; flat in float raw; uniform sampler2D atlas; uniform vec4 shade; uniform float bias; out vec4 o;
void main(){ vec4 k=texture(atlas,uv,bias); float al=k.a*col.a;
  vec3 c=raw>.5?k.rgb/max(k.a,.001):col.rgb; if(shade.a>0.){c=shade.rgb; al*=shade.a;} o=vec4(c*al,al); }`;

const MESH_VS = `#version 300 es
in vec2 p; in vec4 c; in float e; uniform vec2 size,off; out vec4 col; out float ed;
void main(){ col=c; ed=e; gl_Position=vec4((p+off)/size*vec2(2,-2)+vec2(-1,1),0,1); }`;
const MESH_FS = `#version 300 es
precision mediump float; in vec4 col; in float ed; uniform vec4 shade; uniform float soft; out vec4 o;
void main(){ float a=col.a*(1.-smoothstep(1.-soft,1.,abs(ed))); vec3 c=mix(col.rgb,shade.rgb,step(.001,shade.a)); a*=mix(1.,shade.a,step(.001,shade.a)); o=vec4(c*a,a); }`;

const CELL = 128;
const GRID = 16;
const FONT = 84;
export const FAMILY = '"M PLUS Rounded 1c"';

export class Atlas {
  canvas = document.createElement('canvas');
  ctx: CanvasRenderingContext2D;
  map = new Map<string, number>();
  adv = new Map<string, number>();
  dirty = true;
  constructor() {
    this.canvas.width = this.canvas.height = CELL * GRID;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }
  font = `800 ${FONT}px ${FAMILY}, "Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif`;
  advance = (ch: string) => {
    let a = this.adv.get(ch);
    if (a === undefined) {
      this.ctx.font = this.font;
      a = Math.max(0.24, this.ctx.measureText(ch).width / FONT);
      this.adv.set(ch, a);
    }
    return a;
  };
  id(ch: string): number {
    let i = this.map.get(ch);
    if (i !== undefined) return i;
    if (this.map.size >= GRID * GRID) { this.map.clear(); this.ctx.clearRect(0, 0, CELL * GRID, CELL * GRID); }
    i = this.map.size;
    this.map.set(ch, i);
    const c = this.ctx;
    c.save();
    c.beginPath();
    const x = (i % GRID) * CELL, y = Math.floor(i / GRID) * CELL;
    c.rect(x, y, CELL, CELL);
    c.clip();
    c.font = this.font;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#fff';
    const wide = c.measureText(ch).width;
    const k = Math.min(1, (CELL - 10) / wide);
    c.translate(x + CELL / 2, y + CELL / 2 + FONT * 0.3);
    c.scale(k, k);
    c.fillText(ch, 0, 0);
    c.restore();
    this.dirty = true;
    return i;
  }
}

/** Growable list of letters to draw. */
export class Letters {
  data = new Float32Array(10 * 4096);
  n = 0;
  constructor(public atlas: Atlas) {}
  add(ch: string, emoji: boolean, x: number, y: number, size: number, ang: number, c: RGB, alpha: number) {
    if (alpha < 0.01) return;
    if ((this.n + 1) * 10 > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    const o = this.n++ * 10, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = (size * CELL) / FONT; d[o + 3] = ang;
    d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = alpha;
    d[o + 8] = this.atlas.id(ch); d[o + 9] = emoji ? 1 : 0;
  }
}

/** Growable list of soft-edged coloured triangles. */
export class Shapes {
  data = new Float32Array(7 * 8192);
  n = 0;
  vert(x: number, y: number, c: RGB, a: number, edge: number) {
    if ((this.n + 1) * 7 > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    const o = this.n++ * 7, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = c[0]; d[o + 3] = c[1]; d[o + 4] = c[2]; d[o + 5] = a; d[o + 6] = edge;
  }
}

export interface Frame {
  w: number; h: number; t: number; calm: number; unit: number;
  water: Water;
  fishShade: Shapes; fishFill: Shapes; under: Letters; undershadow: number;
  /** Where each fish starts and ends in the two lists, so nearer fish cover farther ones. */
  ranges: { m0: number; m1: number; g0: number; g1: number }[];
  padFill: Shapes; over: Letters;
}

export class Renderer {
  gl: WebGL2RenderingContext;
  private prog: Record<string, { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }> = {};
  private quad!: WebGLVertexArrayObject; private gv!: WebGLVertexArrayObject; private mv!: WebGLVertexArrayObject;
  private gb!: WebGLBuffer; private mb!: WebGLBuffer;
  private tex!: WebGLTexture; private hgt!: WebGLTexture; private scene!: WebGLTexture; private fbo!: WebGLFramebuffer;
  private fw = 0; private fh = 0; private hw = 0; private hh = 0;

  constructor(public canvas: HTMLCanvasElement, public atlas: Atlas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.init();
  }

  init() {
    const gl = this.gl;
    this.fw = this.fh = this.hw = this.hh = 0;
    this.atlas.dirty = true;
    const make = (name: string, vs: string, fs: string, attrs: string[], uni: string[]) => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      this.prog[name] = { p, u: Object.fromEntries(uni.map((u) => [u, gl.getUniformLocation(p, u)])) };
    };
    make('floor', QUAD_VS, FLOOR_FS, ['p'], ['size', 't', 'hgt', 'hs', 'unit']);
    make('water', QUAD_VS, WATER_FS, ['p'], ['size', 't', 'hgt', 'hs', 'unit', 'scene', 'calm']);
    make('glyph', GLYPH_VS, GLYPH_FS, ['p', 'a', 'b', 'c'], ['size', 'off', 'grow', 'atlas', 'shade', 'bias']);
    make('mesh', MESH_VS, MESH_FS, ['p', 'c', 'e'], ['size', 'off', 'shade', 'soft']);

    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = () => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); return v; };
    this.quad = vao();
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.gv = vao();
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.gb = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.gb);
    [[1, 4, 0], [2, 4, 16], [3, 2, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(i, 1); });
    this.mv = vao();
    this.mb = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.mb);
    [[0, 2, 0], [1, 4, 8], [2, 1, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); });
    gl.bindVertexArray(null);

    this.tex = gl.createTexture()!; this.hgt = gl.createTexture()!; this.scene = gl.createTexture()!; this.fbo = gl.createFramebuffer()!;
  }

  private clampTex(t: WebGLTexture) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }

  draw(f: Frame) {
    const { gl, canvas } = this;
    if (gl.isContextLost()) return;
    const W = canvas.width, H = canvas.height;
    if (W !== this.fw || H !== this.fh) {
      this.clampTex(this.scene);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.scene, 0);
      this.fw = W; this.fh = H;
    }
    const w = f.water;
    if (w.w !== this.hw || w.h !== this.hh) {
      this.clampTex(this.hgt);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w.w, w.h, 0, gl.RED, gl.FLOAT, w.a);
      this.hw = w.w; this.hh = w.h;
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.hgt);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w.w, w.h, gl.RED, gl.FLOAT, w.a);
    }
    if (this.atlas.dirty) {
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.atlas.canvas);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      this.atlas.dirty = false;
    }

    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    const full = (name: string, scene = false) => {
      const { p, u } = this.prog[name];
      gl.useProgram(p); gl.bindVertexArray(this.quad);
      gl.uniform2f(u.size, f.w, f.h); gl.uniform1f(u.t, f.t); gl.uniform1f(u.unit, f.unit);
      gl.uniform2f(u.hs, w.w * w.cell, w.h * w.cell);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.hgt); gl.uniform1i(u.hgt, 0);
      if (scene) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.scene); gl.uniform1i(u.scene, 1); gl.uniform1f(u.calm, f.calm); gl.activeTexture(gl.TEXTURE0); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const NONE = [0, 0, 0, 0] as const;
    const INK = [0.0, 0.13, 0.19] as const;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.disable(gl.BLEND);
    full('floor');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const k = f.unit / 380;
    this.mesh(f.padFill, f, [16 * k, 30 * k], [...INK, 0.42], 0.3);
    this.mesh(f.fishShade, f, [12 * k, 24 * k], [...INK, 0.5], 1);
    this.glyphs(f.under, f, [7 * k, 12 * k], [...INK, f.undershadow], 2.2, 1.12);
    for (const r of f.ranges) {
      this.mesh(f.fishFill, f, [0, 0], NONE, 0.22, r.m0, r.m1);
      this.glyphs(f.under, f, [0, 0], NONE, -0.6, 1, r.g0, r.g1);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    full('water', true);
    gl.enable(gl.BLEND);
    this.mesh(f.padFill, f, [0, 0], NONE, 0.03);
    this.glyphs(f.over, f, [1.5 * k, 3 * k], [...INK, 0.51], 1.2, 1.04);
    this.glyphs(f.over, f, [0, 0], NONE, -0.6, 1);
    gl.disable(gl.BLEND);
  }

  private glyphs(l: Letters, f: Frame, off: number[], shade: readonly number[], bias: number, grow: number, from = 0, to = l.n) {
    if (to <= from) return;
    const { gl } = this, { p, u } = this.prog.glyph;
    gl.useProgram(p); gl.bindVertexArray(this.gv); gl.bindBuffer(gl.ARRAY_BUFFER, this.gb);
    gl.bufferData(gl.ARRAY_BUFFER, l.data.subarray(from * 10, to * 10), gl.DYNAMIC_DRAW);
    gl.uniform2f(u.size, f.w, f.h); gl.uniform2f(u.off, off[0], off[1]); gl.uniform1f(u.grow, grow);
    gl.uniform4f(u.shade, shade[0], shade[1], shade[2], shade[3]); gl.uniform1f(u.bias, bias);
    gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.atlas, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from);
  }

  private mesh(s: Shapes, f: Frame, off: number[], shade: readonly number[], soft: number, from = 0, to = s.n) {
    if (to <= from) return;
    const { gl } = this, { p, u } = this.prog.mesh;
    gl.useProgram(p); gl.bindVertexArray(this.mv); gl.bindBuffer(gl.ARRAY_BUFFER, this.mb);
    gl.bufferData(gl.ARRAY_BUFFER, s.data.subarray(from * 7, to * 7), gl.DYNAMIC_DRAW);
    gl.uniform2f(u.size, f.w, f.h); gl.uniform2f(u.off, off[0], off[1]);
    gl.uniform4f(u.shade, shade[0], shade[1], shade[2], shade[3]); gl.uniform1f(u.soft, soft);
    gl.drawArrays(gl.TRIANGLES, 0, to - from);
  }
}
