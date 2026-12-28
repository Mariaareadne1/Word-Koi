import { CHARS, makeGlyphs } from './ascii';
import { JOINTS, TAIL, type Koi } from './koi';
import { MAX_FOOD, MAX_PADS, type Pond } from './pond';

// The pond is painted small and out of sight. Then every cell of the grid picks
// the character whose ink best matches what is under it. Only characters reach the screen.

const SUBX = 4, SUBY = 6;

const QUAD = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0,1); }`;

const LIGHT = `
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y); }
float fbm(vec2 p){ return n1(p)*.55+n1(p*2.1+7.)*.28+n1(p*4.3+3.)*.17; }
// Light bent by the surface gathers along the borders between cells.
float web(vec2 p,float t){
  p+=.55*vec2(n1(p*.9+t*.21),n1(p*.9-t*.17+9.))+.24*vec2(n1(p*2.3-t*.2+3.),n1(p*2.3+t*.23+5.));
  vec2 i=floor(p),f=fract(p); float a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=h2(i+g); o=.5+.42*sin(t+6.283*o);
    float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; }
  return b-a; }
float caustic(vec2 q,float t){
  return pow(1.-smoothstep(0.,.46,web(q*2.1,t*.5)),2.)*.75+pow(1.-smoothstep(0.,.4,web(q*3.7+5.,t*.38+3.)),2.)*.35; }
`;

// Part of the page can ask for still, dark water so words can sit on it.
const HUSHED = `float hushed(float y){ return hush.w*smoothstep(hush.x-hush.z,hush.x,y)*(1.-smoothstep(hush.y,hush.y+hush.z,y)); }`;

const FLOOR = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec2 size; uniform float t,unit,cam; uniform sampler2D hgt; uniform vec2 hs;
${LIGHT}
void main(){
  vec2 px=uv*size-vec2(0,cam),hu=px/hs,e=1./vec2(textureSize(hgt,0)); float c=texture(hgt,hu).r;
  float r=texture(hgt,hu+vec2(e.x,0)).r,l=texture(hgt,hu-vec2(e.x,0)).r,d=texture(hgt,hu+vec2(0,e.y)).r,u=texture(hgt,hu-vec2(0,e.y)).r;
  vec2 q=px/unit; float pool=.25+1.15*smoothstep(.28,.72,fbm(q*.8+t*.025));
  float k=caustic(q+vec2(r-l,d-u)*.35,t)*pool;
  float v=.03+.07*fbm(q*1.6+30.)+k*.31-clamp(r+l+u+d-4.*c,-.4,.4)*.95;
  o=vec4(mix(vec3(.30,.52,.55),vec3(.62,.80,.78),clamp(k,0.,1.))*min(max(v,0.)*1.1,.5),1);
}`;

const FISH_VS = `#version 300 es
in vec2 p; in vec2 n; in vec3 q; uniform vec2 size,off; out vec2 sv; out vec2 nrm; flat out float kind; out vec2 px;
void main(){ sv=q.xy; kind=q.z; nrm=n; px=p; gl_Position=vec4((p+off)/size*vec2(2,-2)+vec2(-1,1),0,1); }`;
const FISH_FS = `#version 300 es
precision highp float; in vec2 sv,nrm,px; flat in float kind; out vec4 o;
uniform float t,unit,coat,seed,depth,shadow,gulp,cam; uniform vec4 hush;
${LIGHT}
${HUSHED}
void main(){
  float s=sv.x,v=sv.y,a=1.; vec3 c; const vec3 W=vec3(.96,.94,.89),R=vec3(.97,.27,.09);
  if(kind<.5){
    // red markings, soft at the front edge and crisp at the back like real ones
    float m=fbm(vec2(s*4.6+seed,v*.9+seed*1.7)); float red=0.;
    if(coat<.5) red=smoothstep(.485,.525,m)*smoothstep(.05,.11,s)*(1.-smoothstep(.88,.93,s));
    else if(coat<1.5) red=1.-smoothstep(.8,1.05,length(vec2((s-.115)/.062,v/.62)));
    else if(coat>2.5) red=smoothstep(.36,.40,m+.05);
    c=mix(W,R,red);
    float up=sqrt(max(0.,1.-v*v)); vec3 n=vec3(nrm*v,up);
    float lit=.42+.66*max(0.,dot(n,normalize(vec3(-.45,-.6,.85))));
    // scales, fading out over the head
    vec2 g=vec2(s*44.,asin(clamp(v,-1.,1.))*4.6); g.y+=.5*mod(floor(g.x),2.); vec2 f=fract(g)-.5;
    lit*=1.-.46*smoothstep(.2,.58,length(f*vec2(1.,.9)+vec2(.2,0)))*smoothstep(.2,.3,s);
    lit*=1.-.42*smoothstep(.035,0.,abs(s-.205-.03*(1.-v*v)))*step(.25,abs(v)); // gill
    float fin=smoothstep(.34,.4,s)*(1.-smoothstep(.62,.7,s)); lit+=fin*(.30*exp(-pow(v*6.,2.))-.24*exp(-pow((v-.26)*7.,2.)));
    lit+=.22*exp(-pow((v+.32)*4.,2.))*smoothstep(.0,.2,s);
    c*=lit;
    float eye=length(vec2((s-.075)/.017,(abs(v)-.80)/.17)); c=mix(vec3(.01),c,smoothstep(.75,1.1,eye));
    c=mix(c,vec3(.02),gulp*(1.-smoothstep(.6,1.,length(vec2(s/.03,v/.6)))));
    a=1.-smoothstep(.93,1.,abs(v));
  } else {
    // fins: s runs from root to edge, v across
    float ray=.62+.38*sin(v*(kind<1.5?26.:19.)+sin(s*3.)); float edge=kind<1.5?1.-.42*exp(-v*v*7.)-.12*v*v:1.-.25*v*v;
    a=(1.-smoothstep(edge-.12,edge,s))*(1.-smoothstep(.88,1.,abs(v)))*mix(.95,.66,s);
    float red=coat>2.5?.75:0.; c=mix(W,R,red)*ray*mix(.86,.74,s);
  }
  c*=.80+.5*caustic(px/unit,t)*(1.-depth*.4);
  c=mix(c,c*vec3(.34,.50,.54),depth*.85);
  a*=1.-hushed(px.y+cam);
  if(shadow>0.){ o=vec4(0,0,0,a*shadow); return; }
  o=vec4(c*a,a);
}`;

const QUIET = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 size; uniform vec4 hush;
${HUSHED}
void main(){ o=vec4(0,0,0,hushed(uv.y*size.y)); }`;

const TOP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec2 size; uniform float t,unit; uniform float cam; uniform vec4 pads[${MAX_PADS}]; uniform int np; uniform vec3 food[${MAX_FOOD}]; uniform int nf; uniform sampler2D word; uniform float wordY; uniform vec4 hush;
${LIGHT}
${HUSHED}
void main(){
  vec2 px=uv*size-vec2(0,cam); vec4 c=vec4(0);
  for(int i=0;i<np;i++){ // shadows first
    vec2 d=px-pads[i].xy-vec2(.05,.075)*unit; c.a=max(c.a,.72*(1.-smoothstep(.86,1.08,length(d)/pads[i].z))*(1.-hushed(px.y+cam))); }
  // A word lying in the water: solid along the top, going under toward the bottom.
  vec2 wo=vec2(.035,.055)*unit/size; c.a=max(c.a,.6*texture(word,uv-wo-vec2(0,wordY/size.y)).r);
  vec2 wu=uv-vec2(0,wordY/size.y); vec4 wd=texture(word,wu); float sink=mix(1.,.34,smoothstep(.35,1.,wd.g/max(wd.r,.01)));
  c=mix(c,vec4(mix(vec3(.97,.94,.88),vec3(.97,.27,.09),smoothstep(.575,.60,fbm(wu*size/unit*2.1+11.)))*(.96+.30*caustic(px/unit,t)),1),wd.r*sink);
  for(int i=0;i<nf;i++){ float d=length(px-food[i].xy)/food[i].z; float a=1.-smoothstep(.75,1.,d);
    c=mix(c,vec4(vec3(.98,.80,.50)*(1.05-.35*d),1),a); }
  float open=1.-hushed(px.y+cam);
  for(int i=0;i<np;i++){
    vec2 d=px-pads[i].xy; float r=length(d)/pads[i].z; if(r>1.05)continue;
    float an=atan(d.y,d.x)-pads[i].w; an=atan(sin(an),cos(an));
    float rim=1.+.018*sin(an*7.+float(i)); float a=1.-smoothstep(rim-.03,rim,r); a*=smoothstep(.0,.035,abs(an)*r-.10*r*r)*open;
    float vein=smoothstep(.80,1.,abs(cos(an*6.5)))*smoothstep(.06,.3,r);
    vec2 n=d/pads[i].z; float lit=.50+.30*dot(n,normalize(vec2(-.6,-.8)))+.16*fbm(d/unit*7.+float(i)*9.)+.26*smoothstep(.86,.97,r)-.20*vein;
    vec3 g=mix(vec3(.40,.60,.36),vec3(.56,.62,.32),h2(vec2(float(i),3.)).x)*lit*1.12;
    c=mix(c,vec4(g,1),a);
  }
  o=c;
}`;

const PICK = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D scene,hgt,shape; uniform vec2 grid,size,hs; uniform int count; uniform float unit,cam;
float lum(vec3 c){ return mix(dot(c,vec3(.3,.55,.15)),max(c.r,max(c.g,c.b)),.8); }
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec2 cell=floor(vec2(uv.x,uv.y)*grid),mid=(cell+.5)/grid; vec2 e=1./vec2(textureSize(hgt,0)),hu=(mid*size-vec2(0,cam))/hs;
  vec2 g=vec2(texture(hgt,hu+vec2(e.x,0)).r-texture(hgt,hu-vec2(e.x,0)).r,texture(hgt,hu+vec2(0,e.y)).r-texture(hgt,hu-vec2(0,e.y)).r);
  vec2 bend=clamp(g*unit*.10,-14.,14.)/size; float shine=pow(clamp(dot(g,vec2(-.55,-.83))*2.2,0.,1.),2.)*.55;
  float L[6]; vec3 sum=vec3(0);
  for(int i=0;i<6;i++){ vec2 q=(cell+vec2((float(i%2)+.5)/2.,(float(i/2)+.5)/3.))/grid+bend;
    vec3 c=texture(scene,vec2(q.x,1.-q.y)).rgb+vec3(.72,.86,.84)*shine; sum+=c; L[i]=lum(c); }
  sum/=6.; float m=lum(sum);
  // sharpen inside the cell so outlines choose slashes and brackets
  for(int i=0;i<6;i++) L[i]=pow(clamp(m+(L[i]-m)*1.35,0.,1.),.86);
  float best=1e9; int id=0;
  for(int i=0;i<count;i++){ vec4 a=texelFetch(shape,ivec2(i*2,0),0),b=texelFetch(shape,ivec2(i*2+1,0),0);
    float d=0.; vec4 x=vec4(L[0],L[1],L[2],L[3])*.86-a; vec2 y=vec2(L[4],L[5])*.86-b.xy; d=dot(x,x)+dot(y,y)+h1(cell+float(i)*17.)*.16*m*m;
    if(d<best){best=d;id=i;} }
  float top=max(sum.r,max(sum.g,sum.b));
  vec3 col=sum/max(top,.001)*mix(.30,1.,smoothstep(.0,.6,top));
  o=vec4(col,(float(id)+.5)/255.);
}`;

const TYPE = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D pick,atlas; uniform vec2 cell; uniform float high,split; uniform sampler2D scene;
void main(){
  if(gl_FragCoord.x<split){ o=vec4(texture(scene,vec2(gl_FragCoord.x/(cell.x*float(textureSize(pick,0).x)),1.-(high-gl_FragCoord.y)/(cell.y*float(textureSize(pick,0).y)))).rgb*1.12,1); return; }
  ivec2 px=ivec2(gl_FragCoord.x,high-gl_FragCoord.y),cs=ivec2(cell),c=px/cs; ivec2 g=textureSize(pick,0);
  vec4 k=texelFetch(pick,ivec2(min(c.x,g.x-1),g.y-1-min(c.y,g.y-1)),0); int id=int(k.a*255.);
  float ink=texelFetch(atlas,ivec2(id*cs.x+px.x%cs.x,px.y%cs.y),0).r;
  o=vec4(mix(vec3(.0235,.047,.055),k.rgb,ink),1);
}`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
const HALF: [number, number][] = [[0, 0.03], [0.025, 0.052], [0.08, 0.08], [0.18, 0.106], [0.33, 0.12], [0.5, 0.107], [0.68, 0.075], [0.85, 0.042], [1, 0.026]];
/** Half the body's width at s, in body lengths. */
export function halfWidth(s: number): number {
  for (let i = 1; i < HALF.length; i++) if (s <= HALF[i][0]) {
    const [a, x] = HALF[i - 1], [b, y] = HALF[i], k = (s - a) / (b - a);
    return x + (y - x) * k * k * (3 - 2 * k) * 0.5 + (y - x) * k * 0.5;
  }
  return HALF[HALF.length - 1][1];
}

// The same pond under a white page. A cell is either water or paper. The name is
// cut out of the paper at full sharpness, so the pond shows through the letters.
const SHORE = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D pick,atlas,hgt,mask; uniform vec2 cell,hs,band; uniform float high,t,unit,shore,dpr;
${LIGHT}
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  ivec2 px=ivec2(gl_FragCoord.x,high-gl_FragCoord.y),cs=ivec2(cell),c=px/cs; ivec2 g=textureSize(pick,0);
  vec4 k=texelFetch(pick,ivec2(min(c.x,g.x-1),g.y-1-min(c.y,g.y-1)),0); int id=int(k.a*255.);
  float ink=texelFetch(atlas,ivec2(id*cs.x+px.x%cs.x,px.y%cs.y),0).r;
  vec2 at=(vec2(c)+.5)*cell/dpr,q=at/unit; float lift=texture(hgt,at/hs).r;
  // how far under the surface this cell is, in koi lengths
  float line=shore/unit+.15*(n1(vec2(q.x*2.1+t*.10,t*.13))-.5)+.10*(n1(vec2(q.x*7.-t*.16,t*.22))-.5)-.22*lift;
  float d=q.y-line,grain=.62*n1(vec2(q.x*13.,q.y*21.)+vec2(t*.12,-t*.2))+.38*h1(vec2(c));
  float wet=step(grain,smoothstep(-.10,.13,d));
  // foam: patches of paper riding on the water, thinning out with depth
  float foam=fbm(vec2(q.x*4.2+t*.07,q.y*9.-t*.10)); wet*=1.-step(.60+d*.75,foam+.16*h1(vec2(c)+7.));
  vec4 m=texture(mask,vec2(gl_FragCoord.x/float(textureSize(mask,0).x),(float(px.y)-band.x)/band.y)); if(float(px.y)<band.x||float(px.y)>band.x+band.y) m=vec4(0);
  float in_=max(wet,m.r*(1.-smoothstep(.02,.16,d)));
  float deep=clamp(d/2.6,0.,1.);
  vec3 ground=mix(vec3(.17,.60,.80),vec3(.05,.31,.56),smoothstep(-.05,1.,deep*1.1));
  float hi=max(k.r,max(k.g,k.b)),sat=(hi-min(k.r,min(k.g,k.b)))/max(hi,.01);
  // Sunlight: bright water warms the paper-blue behind it, leaves and red scales color it.
  float hue=smoothstep(.34,.55,sat)*smoothstep(.33,.46,hi),fish=smoothstep(.80,.96,k.r/max(k.b,.01))*smoothstep(.34,.62,hi)*(1.-hue);
  vec3 lively=k.r>k.g?vec3(1.,.36,.20)*(.45+.62*hi):k.rgb*vec3(1.12,1.18,.80)*1.25;
  vec3 sun=ground+vec3(.24,.30,.20)*smoothstep(.30,.75,hi)*(1.-hue);
  vec3 soft=mix(1.-(1.-sun)*(1.-k.rgb*.9),vec3(1.),fish);
  vec3 back=mix(mix(sun,vec3(.80,.88,.92)*(.55+.45*hi),fish*.92),lively*.80,hue*.82);
  vec3 ch=mix(soft,min(lively*1.22+.06,1.),hue); ground=back;
  vec3 water=mix(ground,ch,ink);
  const vec3 paper=vec3(.996,.996,.99);
  // spray: characters in water color on the paper, just above the line
  float spray=ink*(1.-wet)*step(grain*.9,smoothstep(-.22,.06,d))*smoothstep(-.2,0.,d)*(1.-smoothstep(.5,1.4,d));
  vec3 dry=mix(paper,vec3(.16,.50,.68),spray*.85);
  o=vec4(mix(mix(dry,water,in_),vec3(.07,.36,.54),m.g*(1.-smoothstep(-.02,.14,d))),1);
}`;

// A dark pond set into a white page. Whatever crosses the edge flips: light
// characters on ink become ink characters on paper. The name flips too, and the
// fish flip once more when they pass over it.
const FLIP = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D pick,atlas,hgt,mask; uniform vec2 cell,hs,band; uniform float high,t,unit,dpr,cam; uniform vec4 ponds[6];
${LIGHT}
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
// distance outside the bank in koi lengths. A pond is a lumpy ellipse.
float bank(vec2 at,vec4 e){ vec2 v=(at-e.xy)/e.zw; float r=length(v),a=atan(v.y,v.x);
  r+=.055*sin(a*2.+.7)+.045*sin(a*3.+2.1)+.02*sin(a*5.+t*.12); return (r-1.)*min(e.z,e.w)/unit; }
void main(){
  ivec2 px=ivec2(gl_FragCoord.x,high-gl_FragCoord.y),cs=ivec2(cell),c=px/cs; ivec2 g=textureSize(pick,0);
  vec4 k=texelFetch(pick,ivec2(min(c.x,g.x-1),g.y-1-min(c.y,g.y-1)),0); int id=int(k.a*255.);
  float ink=texelFetch(atlas,ivec2(id*cs.x+px.x%cs.x,px.y%cs.y),0).r;
  vec2 at=(vec2(c)+.5)*cell/dpr,q=(at-vec2(0,cam))/unit; float lift=texture(hgt,(at-vec2(0,cam))/hs).r;
  float d=9.; for(int i=0;i<6;i++) if(ponds[i].z>0.) d=min(d,bank(at,ponds[i])); d+=.12*(n1(q*3.+t*.08)-.5)-.16*lift;
  float grain=.55*n1(q*13.+vec2(t*.10,-t*.13))+.45*h1(vec2(c));
  float wet=step(grain,1.-smoothstep(-.09,.09,d));
  float y=float(px.y)-band.x; float name=y<0.||y>band.y?0.:texture(mask,vec2(gl_FragCoord.x/float(textureSize(mask,0).x),y/band.y)).r;
  const vec3 INK=vec3(.0235,.047,.055),PAPER=vec3(.985,.985,.972);
  float hi=max(k.r,max(k.g,k.b)),sat=(hi-min(k.r,min(k.g,k.b)))/max(hi,.01);
  float hue=smoothstep(.34,.55,sat)*smoothstep(.33,.46,hi),pale=smoothstep(.80,.93,k.r/max(k.b,.01))*(1.-hue)*smoothstep(.31,.40,hi);
  float body=max(hue,pale); // a fish or a leaf, not water
  float dark=mix(wet,1.-wet,name); // is it dark right behind this pixel?
  vec3 back=mix(PAPER,INK,dark);
  vec3 tint=k.r>k.g?vec3(.80,.14,.03):vec3(.27,.46,.20);
  vec3 onPaper=mix(mix(vec3(.62),INK,smoothstep(.32,.85,hi)),tint*(1.25-.4*hi),hue);
  // water only shows in the pond, with a little spray on the paper beside it
  float water=mix(wet*(1.-name),(1.-wet)*(1.-name)*step(grain,1.-smoothstep(-.02,.26,d))*.6*(1.-smoothstep(.0,.28,d)),1.-wet);
  vec3 chars=mix(onPaper,min(k.rgb*1.14,1.),dark);
  o=vec4(mix(back,chars,ink*max(body,water)),1);
}`;

export class Renderer {
  private gl: WebGL2RenderingContext;
  private prog: Record<string, Prog> = {};
  private quad!: WebGLVertexArrayObject; private mesh!: WebGLVertexArrayObject; private buf!: WebGLBuffer;
  private tex: Record<string, WebGLTexture> = {}; private sceneF!: WebGLFramebuffer; private pickF!: WebGLFramebuffer;
  private data = new Float32Array(7 * 6 * 600); private n = 0;
  private w = 1; private h = 1; private cw = 6; private ch = 10; cols = 1; rows = 1;

  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl; this.init();
  }

  init() {
    const gl = this.gl;
    const make = (name: string, vs: string, fs: string, attrs: string[]) => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      const u: Prog['u'] = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i)!.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
      this.prog[name] = { p, u };
    };
    make('floor', QUAD, FLOOR, ['p']); make('fish', FISH_VS, FISH_FS, ['p', 'n', 'q']); make('quiet', QUAD, QUIET, ['p']); make('top', QUAD, TOP, ['p']); make('pick', QUAD, PICK, ['p']); make('type', QUAD, TYPE, ['p']); make('flip', QUAD, FLIP, ['p']); make('shore', QUAD, SHORE, ['p']);
    this.quad = gl.createVertexArray()!; gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.mesh = gl.createVertexArray()!; this.buf = gl.createBuffer()!; gl.bindVertexArray(this.mesh); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    [2, 2, 3].forEach((size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 28, [0, 8, 16][i]); });
    for (const k of ['scene', 'hgt', 'shape', 'pick', 'atlas', 'word', 'mask']) {
      this.tex[k] = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.tex[k]);
      const f = k === 'scene' || k === 'hgt' || k === 'word' || k === 'mask' ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex.word); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.sceneF = gl.createFramebuffer()!; this.pickF = gl.createFramebuffer()!;
  }

  resize(w: number, h: number, dpr: number) {
    const gl = this.gl;
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.cw = Math.max(4, Math.round((w < 600 ? 3.8 : 4.4) * dpr)); this.ch = Math.round(this.cw * 1.62);
    this.cols = Math.ceil(this.canvas.width / this.cw); this.rows = Math.ceil(this.canvas.height / this.ch);
    const g = makeGlyphs(this.cw, this.ch, '"IBM Plex Mono"');
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.atlas); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, g.canvas);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.shape); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, g.count * 2, 1, 0, gl.RGBA, gl.FLOAT, g.shape);
    for (const [k, f, x, y] of [['scene', this.sceneF, this.cols * SUBX, this.rows * SUBY], ['pick', this.pickF, this.cols, this.rows]] as const) {
      gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, x, y, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex[k], 0);
    }
  }

  /** Where the word sits, in pixels down from the top. */
  wordY = 0;
  /** Quiet water: from, to, softness, amount. */
  hush: [number, number, number, number] = [0, 0, 1, 0];
  /** Left of this, show the painting the characters are picked from. 0 to 1 across. */
  split = 0;
  /** Set to put the pond under a white page. Pixels on screen, not CSS pixels, for the band. */
  paper: { shore: number; band: [number, number]; dpr: number } | null = null;
  /** Set to sink dark ponds into a white page. Each is center x, y, half width, half height. */
  flip: { ponds: number[]; band: [number, number]; dpr: number } | null = null;
  /** How far down the canvas the pond has scrolled. */
  cam = 0;
  /** Red cuts the letters out of the paper, green draws their outline. */
  setMask(art: HTMLCanvasElement) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex.mask); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, art); }
  /** Red is the ink. Green is how far down the letter it is, so the word can sink. */
  setWord(art: HTMLCanvasElement) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex.word); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, art); }

  private vert(x: number, y: number, nx: number, ny: number, s: number, v: number, kind: number) {
    const o = this.n++ * 7, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = nx; d[o + 3] = ny; d[o + 4] = s; d[o + 5] = v; d[o + 6] = kind;
  }
  private strip(pts: [number, number, number, number, number, number][], kind: number) {
    // pts: x, y, sideways x, sideways y, half width, s
    for (let i = 1; i < pts.length; i++) {
      const A = pts[i - 1], B = pts[i];
      const at = (P: typeof A, v: number) => this.vert(P[0] + P[2] * P[4] * v, P[1] + P[3] * P[4] * v, P[2], P[3], P[5], v, kind);
      at(A, -1); at(A, 1); at(B, -1); at(B, -1); at(A, 1); at(B, 1);
    }
  }

  private build(f: Koi) {
    this.n = 0;
    const L = f.size, N = 44, step = TAIL / (JOINTS - 1);
    const at = (s: number): [number, number, number, number] => {
      const q = Math.min(JOINTS - 1.001, s / step), i = Math.floor(q), k = q - i, j = Math.max(0, i - 1), m = Math.min(JOINTS - 1, i + 2);
      const cat = (p: Float32Array) => 0.5 * (2 * p[i] + (p[i + 1] - p[j]) * k + (2 * p[j] - 5 * p[i] + 4 * p[i + 1] - p[m]) * k * k + (3 * p[i] - p[j] - 3 * p[i + 1] + p[m]) * k * k * k);
      const dx = f.px[i] - f.px[i + 1], dy = f.py[i] - f.py[i + 1];
      const ex = f.px[Math.min(i + 1, JOINTS - 2)] - f.px[Math.min(i + 2, JOINTS - 1)], ey = f.py[Math.min(i + 1, JOINTS - 2)] - f.py[Math.min(i + 2, JOINTS - 1)];
      const tx = dx * (1 - k) + ex * k, ty = dy * (1 - k) + ey * k, l = Math.hypot(tx, ty) || 1;
      return [cat(f.px), cat(f.py), -ty / l, tx / l];
    };
    // side fins and belly fins go under the body
    for (const [s0, size, open, spread] of [[0.2, 0.2, 0.55 + f.flare * 0.75, 0.44], [0.53, 0.11, 0.42 + f.flare * 0.3, 0.36]] as const) for (const side of [-1, 1]) {
      const [x, y, nx, ny] = at(s0), hw = halfWidth(s0) * L * 0.82, bx = -ny, by = nx; // b points toward the tail
      const row = Math.sin(f.phase * 0.5 + side + s0 * 4) * 0.1 * (0.4 + f.flare);
      const a = open + row, ox = x + nx * side * hw, oy = y + ny * side * hw;
      const dx = bx * Math.cos(a) + nx * side * Math.sin(a), dy = by * Math.cos(a) + ny * side * Math.sin(a);
      const pts: [number, number, number, number, number, number][] = [];
      for (let i = 0; i <= 8; i++) { const s = i / 8, r = s * size * L; pts.push([ox + dx * r + bx * r * s * 0.25, oy + dy * r + by * r * s * 0.25, -dy, dx, (0.012 + Math.sin(Math.min(1, s * 1.15) * 1.75) * spread * size * 0.8) * L, s]); }
      this.strip(pts, 2);
    }
    const tail: [number, number, number, number, number, number][] = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12, [x, y, nx, ny] = at(0.97 + k * (TAIL - 0.975)); tail.push([x, y, nx, ny, (0.022 + 0.082 * Math.pow(k, 0.8)) * L, k]); }
    this.strip(tail, 1);
    const body: [number, number, number, number, number, number][] = [];
    for (let i = 0; i <= N; i++) { const s = Math.pow(i / N, 1.7), [x, y, nx, ny] = at(s), u = 1 - Math.min(1, s / 0.05), cap = Math.sqrt(1 - u * u); body.push([x, y, nx, ny, halfWidth(s) * L * cap * (1 + f.gulp * 0.16 * Math.max(0, 1 - s * 9)), s]); }
    this.strip(body, 0);
  }

  draw(pond: Pond) {
    const gl = this.gl; if (gl.isContextLost()) return;
    const { w, h } = this, water = pond.water, size: [number, number] = [w, h];
    const hs: [number, number] = [water.w * water.cell, water.h * water.cell];
    const use = (name: string) => { const p = this.prog[name]; gl.useProgram(p.p); return p.u; };
    const bind = (slot: number, k: string, loc: WebGLUniformLocation | null) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.uniform1i(loc, slot); };
    const fill = () => { gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.hgt);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, water.w, water.h, 0, gl.RED, gl.FLOAT, water.a);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneF); gl.viewport(0, 0, this.cols * SUBX, this.rows * SUBY); gl.disable(gl.BLEND);
    let u = use('floor'); gl.uniform1f(u.cam, this.cam); bind(0, 'hgt', u.hgt); gl.uniform2fv(u.size, size); gl.uniform2fv(u.hs, hs); gl.uniform1f(u.t, pond.t); gl.uniform1f(u.unit, pond.unit); fill();

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    u = use('fish'); gl.uniform2fv(u.size, size); gl.uniform1f(u.t, pond.t); gl.uniform1f(u.unit, pond.unit);
    gl.bindVertexArray(this.mesh); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const swim = (f: Koi, cam: number) => {
      this.build(f);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * 7), gl.STREAM_DRAW);
      gl.uniform1f(u.coat, f.coat); gl.uniform1f(u.seed, f.seed); gl.uniform1f(u.depth, this.paper || this.flip ? f.depth * 0.3 : f.depth); gl.uniform1f(u.gulp, Math.min(1, f.gulp * 1.6));
      const drop = (1.15 - f.depth) * f.len;
      gl.uniform1f(u.shadow, 0.62); gl.uniform2f(u.off, drop * 0.12, drop * 0.17 + cam); gl.drawArrays(gl.TRIANGLES, 0, this.n);
      gl.uniform1f(u.shadow, 0); gl.uniform2f(u.off, 0, cam); gl.drawArrays(gl.TRIANGLES, 0, this.n);
    };
    // Under a white page the water stays and only the wandering fish keep out of the way.
    gl.uniform1f(u.cam, this.cam); gl.uniform4fv(u.hush, this.flip ? this.hush : [0, 0, 1, 0]);
    [...pond.fish].sort((a, b) => b.depth - a.depth).forEach((f) => swim(f, this.cam));
    if (this.hush[3] > 0) {
      if (!this.flip) { const q = use('quiet'); gl.uniform2fv(q.size, size); gl.uniform4fv(q.hush, this.hush); fill(); }
      use('fish'); gl.uniform4fv(u.hush, [0, 0, 1, 0]); gl.bindVertexArray(this.mesh); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      pond.shown.forEach((f) => swim(f, 0));
    }
    u = use('top'); gl.uniform1f(u.cam, this.cam); gl.uniform2fv(u.size, size); gl.uniform1f(u.t, pond.t); gl.uniform1f(u.unit, pond.unit);
    gl.uniform4fv(u.pads, new Float32Array(pond.pads.flatMap((p) => [p.x, p.y, p.r, p.rot]))); gl.uniform1i(u.np, pond.pads.length);
    const food = pond.food.filter((p) => p.age > 0);
    if (food.length) gl.uniform3fv(u.food, new Float32Array(food.flatMap((p) => [p.x, p.y, pond.unit * 0.026])));
    bind(0, 'word', u.word); gl.uniform1f(u.wordY, this.wordY); gl.uniform4fv(u.hush, this.hush); gl.uniform1i(u.nf, food.length); fill();

    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickF); gl.viewport(0, 0, this.cols, this.rows);
    u = use('pick'); gl.uniform1f(u.cam, this.cam); bind(0, 'scene', u.scene); bind(1, 'hgt', u.hgt); bind(2, 'shape', u.shape);
    gl.uniform2f(u.grid, this.cols, this.rows); gl.uniform2fv(u.size, size); gl.uniform2fv(u.hs, hs); gl.uniform1i(u.count, CHARS.length); gl.uniform1f(u.unit, pond.unit); fill();

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (this.paper) {
      const P = this.paper; u = use('shore'); bind(0, 'pick', u.pick); bind(1, 'atlas', u.atlas); bind(2, 'hgt', u.hgt); bind(3, 'mask', u.mask);
      gl.uniform2f(u.cell, this.cw, this.ch); gl.uniform1f(u.high, this.canvas.height); gl.uniform2fv(u.hs, hs); gl.uniform2fv(u.band, P.band);
      gl.uniform1f(u.t, pond.t); gl.uniform1f(u.unit, pond.unit); gl.uniform1f(u.shore, P.shore); gl.uniform1f(u.dpr, P.dpr); fill(); return;
    }
    if (this.flip) {
      const P = this.flip; u = use('flip'); bind(0, 'pick', u.pick); bind(1, 'atlas', u.atlas); bind(2, 'hgt', u.hgt); bind(3, 'mask', u.mask);
      gl.uniform2f(u.cell, this.cw, this.ch); gl.uniform1f(u.high, this.canvas.height); gl.uniform2fv(u.hs, hs); gl.uniform2fv(u.band, P.band); gl.uniform1f(u.cam, this.cam);
      gl.uniform1f(u.t, pond.t); gl.uniform1f(u.unit, pond.unit); gl.uniform4fv(u.ponds, new Float32Array(24).map((_, i) => P.ponds[i] ?? 0)); gl.uniform1f(u.dpr, P.dpr); fill(); return;
    }
    u = use('type'); bind(0, 'pick', u.pick); bind(1, 'atlas', u.atlas); bind(2, 'scene', u.scene); gl.uniform1f(u.split, this.split * this.canvas.width); gl.uniform2f(u.cell, this.cw, this.ch); gl.uniform1f(u.high, this.canvas.height); fill();
  }
}
