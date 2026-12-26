/* The windows of Work, drawn in WebGL: a curved wall with a window for every
   project. Each window has a frame with real thickness, a scene some way
   behind it, and one thing standing out in front, so all three move apart as
   the wall turns or the pointer does. No library: one program, a grid. */

export type Pane = {
  /** Paints what is behind the window. `t` in seconds. */
  back: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
  /** Paints what stands in front of it. */
  front: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
  /** Width over height of the thing in front. */
  shape: number;
  /** Whether either moves by itself. */
  live?: boolean;
};

/* The wall bends a little round the visitor, who stands this far from it. */
const BEND = 0.3;
const FAR = 2.1;

const VERTEX = `
attribute vec2 at;
uniform vec4 size;      // window w, h; then the quad's own half w, half h
uniform vec2 wall;      // bend, where along the wall
uniform vec3 eye;
uniform vec4 lens;      // x scale, y scale, y shift, how open
uniform vec4 stand;     // thing: x, y, out, roll
uniform vec2 lean;
uniform float mode;
varying vec2 p;
varying vec3 ray;
void main(){
  vec2 q = at * size.xy;
  float a = wall.y + (mode < 1.5 ? q.x : stand.x);
  float k = wall.x;
  vec3 T = vec3(cos(a*k), 0., sin(a*k));
  vec3 N = vec3(-sin(a*k), 0., cos(a*k));
  vec3 P = vec3(sin(a*k)/k, 0., (1.-cos(a*k))/k);
  if (mode < 1.5) P.y += q.y;
  else {
    vec2 r = at * 2. * size.zw;
    p = r;
    float c = cos(stand.w), s = sin(stand.w);
    vec2 o = vec2(r.x*c - r.y*s, r.x*s + r.y*c);
    P += T*o.x + vec3(0.,1.,0.)*(stand.y + o.y) + N*(stand.z + o.x*lean.x + o.y*lean.y);
  }
  if (mode < 1.5) p = q;
  vec3 e = eye - P;
  ray = vec3(dot(e, T), e.y, dot(e, N));
  float z = eye.z - P.z;
  gl_Position = vec4((P.x-eye.x)*lens.x, (P.y-eye.y)*lens.y + lens.z*z, z*.9, z);
}`;

const FRAGMENT = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform sampler2D pic;
uniform vec4 size;
uniform vec4 stand;
uniform float mode;
uniform float dim;
uniform float round_;
uniform float open;
uniform vec3 rim;
uniform vec3 band;
varying vec2 p;
varying vec3 ray;
float box(vec2 q, vec2 h, float r){ vec2 d = abs(q) - h + r; return length(max(d,0.)) + min(max(d.x,d.y),0.) - r; }
float cut(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
void main(){
  // Round the far side of the wall.
  if (ray.z <= 0.) discard;
  if (mode < .5) { gl_FragColor = vec4(band, 1.) * open; return; }
  if (mode > 1.5) {
    vec2 h = size.zw;
    vec4 c = texture2D(pic, vec2(.5) + p / (h*2.) * vec2(1.,-1.));
    float a = cut(box(p, h, .035)) * open;
    gl_FragColor = vec4(c.rgb * dim, c.a) * a;
    return;
  }
  vec2 half_ = size.xy * .5;
  float r = round_;
  float edge = .026;
  float outer = box(p, half_, r);
  float hole = box(p, half_ - edge, r - edge);
  vec2 slip = ray.xy / max(ray.z, .2);
  // Inside the frame: its own thickness, then the scene further back.
  vec2 deep = p - slip * .1;
  float wall = box(deep, half_ - edge, r - edge);
  vec2 far = p - slip * .62;
  vec2 uv = vec2(.5) + far / (size.xy * 1.42) * vec2(1.,-1.);
  vec3 scene = texture2D(pic, clamp(uv, .002, .998)).rgb;
  // The thing in front throws a soft shadow on it.
  vec2 s = p - slip * .3 - stand.xy - vec2(-.02, -.05);
  scene *= 1. - .42 * open * (1. - smoothstep(-.1, .16, box(s, size.zw, .05)));
  scene *= 1. - .5 * smoothstep(-.09, 0., wall);
  vec3 side = rim * mix(.42, .72, smoothstep(-half_.y, half_.y, -p.y));
  vec3 c = mix(side, scene, cut(wall));
  c = mix(rim, c, cut(hole));
  gl_FragColor = vec4(c * dim, 1.) * cut(outer) * open;
}`;

type Slot = { back: WebGLTexture; front: WebGLTexture; painted: number };
const COLUMNS = 28;

export function startRing(canvas: HTMLCanvasElement, panes: Pane[], colours: { rim: number[]; band: number[] }) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl || !gl.getExtension("OES_standard_derivatives")) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const strip: number[] = [];
  for (let i = 0; i <= COLUMNS; i++) strip.push(i / COLUMNS - 0.5, -0.5, i / COLUMNS - 0.5, 0.5);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(program, "at"));
  gl.vertexAttribPointer(gl.getAttribLocation(program, "at"), 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const names = new Map<string, WebGLUniformLocation | null>();
  const set = (name: string, ...v: number[]) => {
    if (!names.has(name)) names.set(name, gl.getUniformLocation(program, name));
    const at = names.get(name)!;
    if (v.length === 1) gl.uniform1f(at, v[0]);
    else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
    else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
  };

  const texture = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  };
  const slots: Slot[] = panes.map(() => ({ back: texture(), front: texture(), painted: -1 }));
  const sheet = document.createElement("canvas");
  const ctx = sheet.getContext("2d")!;
  // Sharp enough for the window's size, and light enough for a phone.
  const small = window.innerWidth <= 920;
  const paint = (into: WebGLTexture, w: number, h: number, draw: Pane["back"], t: number) => {
    sheet.width = Math.round(w);
    sheet.height = Math.round(h);
    draw(ctx, sheet.width, sheet.height, t);
    gl.bindTexture(gl.TEXTURE_2D, into);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  };

  let wide = 1;
  let high = 1;
  const look = { x: 0, y: 0 };
  let near = 0;

  const shape = () => (wide > high * 0.95 ? { w: 1.72, h: 1 } : { w: 0.84, h: 1 });
  function lens(far: number) {
    const { w, h } = shape();
    const aspect = wide / high;
    if (aspect < 0.95) {
      // On a phone the window takes what the words under it leave.
      const top = 118;
      const px = Math.max(150, Math.min(high - top - (high < 740 ? 262 : 330), (wide * 0.78) / w));
      const y = (2 * far * px) / high;
      return { x: y / aspect, y, shift: 1 - (2 * top + px) / high };
    }
    // How much of the wall the screen shows, at the middle window.
    const tall = Math.max(h / 0.6, w / (0.74 * aspect));
    const y = (2 * far) / tall;
    return { x: y / aspect, y, shift: 0.13 };
  }
  const place = (along: number, y: number) => ({
    x: Math.sin(along * BEND) / BEND,
    y,
    z: (1 - Math.cos(along * BEND)) / BEND,
  });

  return {
    resize() {
      const scale = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75);
      wide = canvas.clientWidth;
      high = canvas.clientHeight;
      canvas.width = Math.round(wide * scale);
      canvas.height = Math.round(high * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      slots.forEach((s) => (s.painted = -1));
    },
    /** How far down the middle window's frame begins and ends. */
    edges() {
      const l = lens(FAR);
      const at = (side: number) => (1 + (side * 0.487 * l.y) / FAR - l.shift) * 0.5 * high;
      return { top: at(-1), bottom: at(1) };
    },
    /** The box a window takes on screen, `d` windows from the middle. */
    box(d: number) {
      const { w, h } = shape();
      const l = lens(FAR);
      const at = [-0.5, 0, 0.5].flatMap((i) =>
        [-0.5, 0.5].map((j) => {
          const q = place(d * (w + 0.16) + i * w, j * h);
          const z = Math.max(0.1, FAR - q.z);
          return { x: ((q.x * l.x) / z + 1) * 0.5 * wide, y: (1 - (q.y * l.y) / z - l.shift) * 0.5 * high };
        }),
      );
      const xs = at.map((q) => q.x);
      const ys = at.map((q) => q.y);
      const left = Math.min(...xs);
      const top = Math.min(...ys);
      return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
    },
    draw(q: number, open: number, into: boolean, pointer: { x: number; y: number }, t: number) {
      look.x += (pointer.x - look.x) * 0.07;
      look.y += (pointer.y - look.y) * 0.07;
      near += ((into ? 1 : 0) - near) * 0.09;
      const { w, h } = shape();
      const flat = lens(FAR);
      const back = 1 + (1 - open) * 0.9 - near * 0.62;
      const eye = [look.x * 0.18, look.y * 0.12, FAR * back];
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      set("eye", eye[0], eye[1], eye[2]);
      // The middle window stays put as the eye moves: the wall swings round it.
      set("lens", flat.x, flat.y, flat.shift * (1 - near), 1);
      set("open", Math.min(1, open * 1.4));
      set("rim", ...(colours.rim as [number, number, number]));
      set("band", ...(colours.band as [number, number, number]));
      set("round_", w > 1 ? 0.12 : 0.11);
      const first = Math.round(q);
      const seen = [...Array(5).keys()].map((i) => i - 2 + first).filter((i) => i >= 0 && i < panes.length);
      seen.sort((a, b) => Math.abs(b - q) - Math.abs(a - q));
      const step = w + 0.16;
      for (let i = first - 3; i <= first + 3; i++) {
        set("mode", 0);
        set("size", step + 0.004, h + 0.42, 0, 0);
        set("wall", BEND, (i - q) * step);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLUMNS + 1) * 2);
      }
      for (const i of seen) {
        const s = slots[i];
        const pane = panes[i];
        const d = i - q;
        const due = s.painted < 0 || (pane.live && Math.abs(d) < 0.8 && t - s.painted > 0.04);
        const size = small ? 900 : 1500;
        const thing = Math.min(w * (w > 1 ? 0.5 : 0.84), h * (w > 1 ? 0.74 : 0.62) * pane.shape);
        const tall = thing / pane.shape;
        if (due) {
          const first = s.painted < 0;
          const live = pane.live ? 0.6 : 1;
          paint(s.back, size * live, (size * live * h) / w, pane.back, t);
          if (first) paint(s.front, (small ? 640 : 960) * 1, ((small ? 640 : 960) * 1) / pane.shape, pane.front, t);
          s.painted = t;
        }
        const x = w > 1 ? w * 0.13 : 0;
        const y = -h * (w > 1 ? 0.03 : 0.04) + Math.sin(t * 0.7 + i) * 0.006;
        const grown = Math.max(0.001, Math.min(1, open * 1.5 - 0.5)) * Math.max(0.001, 1 - Math.max(0, Math.abs(d) * 0.3, (Math.abs(d) - 1.2) * 4));
        set("size", w, h, (thing / 2) * grown, (tall / 2) * grown);
        set("wall", BEND, d * step);
        set("stand", x, y, 0.12, 0);
        set("lean", look.x * 0.12 - d * 0.1, look.y * 0.1);
        set("dim", 1 - 0.45 * Math.min(1, Math.abs(d)));
        gl.bindTexture(gl.TEXTURE_2D, s.back);
        set("mode", 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLUMNS + 1) * 2);
        gl.bindTexture(gl.TEXTURE_2D, s.front);
        set("mode", 2);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (COLUMNS + 1) * 2);
      }
    },
    repaint: (i: number) => void (slots[i].painted = -1),
    // The canvas can be started again, so its context is kept.
    stop() {
      for (const s of slots) for (const t of [s.back, s.front]) gl.deleteTexture(t);
      gl.deleteProgram(program);
    },
  };
}
