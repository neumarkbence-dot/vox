// One ring of glass, the O of VOX, and the light that falls through it. The light is a sheet of
// points: bent glass scatters it, clear glass brings it into focus as keys, words and the prompt.
const $ = id => document.getElementById(id);
const flat = () => document.documentElement.classList.add('flat');
try { await document.fonts.load('600 40px Ysabeau', 'aőű'); } catch {}
try { start(); } catch (error) { console.warn(error); flat(); }

function start() {
  const canvas = $('gl'), story = $('story'), view = $('view'), steps = [...view.querySelectorAll('.step')];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const gl = canvas.getContext('webgl2', {antialias: false, alpha: false, powerPreference: 'high-performance'});
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('This browser cannot draw the scene');

  const {PI, sin, cos, tan, min, max, floor, abs, exp, random} = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };

  // Loudness of a real test recording in two languages. The first 111 values are Hungarian.
  const WAVE = [0,8,11,8,7,6,6,6,6,7,7,70,59,64,75,80,29,68,58,72,41,88,50,99,73,61,36,99,18,66,44,76,88,99,49,42,22,69,56,43,77,62,55,56,21,16,39,81,52,46,67,55,71,67,85,36,42,50,43,86,77,93,37,61,53,25,82,35,61,86,26,88,80,86,32,71,33,71,56,73,81,99,52,69,37,42,60,58,59,49,59,61,26,14,6,5,8,9,7,6,6,6,6,6,6,11,5,5,5,0,0,0,8,8,51,92,71,47,62,71,58,69,99,64,53,63,60,60,63,48,99,48,12,67,49,53,87,73,71,65,44,54,51,51,46,23,16,15,14,13];
  const HU = 111, at = t => (t * 9 + 11) % WAVE.length;
  const loud = t => { const x = at(t), i = floor(x); return mix(WAVE[i], WAVE[(i + 1) % WAVE.length], x - i) / 99; };

  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + source); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const {name} = gl.getActiveUniform(p, i); at[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return {p, at};
  };

  // ---------------------------------------------------------------- the light, seen from above
  const rays = program(`
    uniform int side; uniform float t, m, dot_; uniform vec2 half_, mid; uniform sampler2D A, B;
    uniform vec4 a, b;      // how far the light scatters, how focused it is, brightness, how much is cold
    uniform vec4 whereA, whereB; // centre, width and depth of the scattered light
    uniform vec3 press; uniform float voice;
    out vec3 ray;
    vec2 scatter(vec2 uv, vec4 k, vec4 w) {
      float turn = uv.x * 6.28318, r = 1. + (uv.y - .5) * .62;
      vec2 q = vec2(cos(turn), sin(turn)) * r;
      float amp = k.x * (1. + voice);
      for (float i = 1.; i < 6.; i++) q += amp / i * vec2(sin(q.y * i * 1.9 + t * .55 + i * 1.7), cos(q.x * i * 1.6 - t * .45 + i * 2.3));
      return w.xy + q * w.zw;
    }
    void main() {
      ivec2 id = ivec2(gl_VertexID % side, gl_VertexID / side); vec2 uv = (vec2(id) + .5) / float(side);
      vec4 ta = texelFetch(A, id, 0), tb = texelFetch(B, id, 0);
      float wait = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453), e = clamp((m - .22 * abs(uv.x - .5) * 2. - .08 * wait) / .7, 0., 1.); e = e * e * (3. - 2. * e);
      vec2 pa = mix(scatter(uv, a, whereA), ta.xy, a.y), pb = mix(scatter(uv, b, whereB), tb.xy, b.y), p = mix(pa, pb, e);
      // On the way the sheet of light folds over itself.
      float fold = sin(3.14159 * e); p += fold * .34 * vec2(sin(p.y * 2.3 + t + uv.x * 5.), cos(p.x * 1.7 - t + uv.y * 4.));
      float cold = mix(mix(smoothstep(.0, .5, uv.x - 1. + a.w * 1.5), ta.z, a.y), mix(smoothstep(.0, .5, uv.x - 1. + b.w * 1.5), tb.z, b.y), e);
      float down = ta.w > 2.5 ? press.z : ta.w > 1.5 ? press.y : ta.w > .5 ? press.x : 0., downB = tb.w > 2.5 ? press.z : tb.w > 1.5 ? press.y : tb.w > .5 ? press.x : 0.;
      ray = mix(vec3(1., .56, .2), vec3(.36, .74, 1.), cold) * mix(a.z, b.z, e) * (1. + 1.8 * mix(down, downB, e)) * (.75 + .5 * wait);
      gl_Position = vec4((p - mid) / half_ * vec2(1., -1.), 0., 1.); gl_PointSize = dot_;
    }`, `
    in vec3 ray; out vec4 c;
    void main() { float d = length(gl_PointCoord - .5); c = vec4(ray * smoothstep(.5, .1, d), 1.); }`);

  // ---------------------------------------------------------------- the room, the floor and the glass
  const room = program(`void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`, `
    uniform vec2 res, half_, mid; uniform vec3 eye, right, up, fwd, ringAt; uniform mat3 ringTurn; uniform float lens, size, lump, mouth, glow, t, haze, far;
    uniform sampler2D light; out vec4 c;
    const vec3 NIGHT = vec3(.0035, .0125, .0155);
    vec3 lit(vec2 p, float lod) {
      vec2 uv = (p - mid) / half_ * vec2(.5, -.5) + .5; vec2 e = smoothstep(vec2(0.), vec2(.06), uv) * smoothstep(vec2(0.), vec2(.06), 1. - uv);
      return textureLod(light, uv, lod).rgb * e.x * e.y;
    }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    vec3 ground(vec2 p, float lod) {
      vec3 l = lit(p, lod) + lit(p, lod + 3.) * .4 + lit(p, 6.) * .42 + lit(p, 7.6) * .5;
      return l;
    }
    // The O: thick and thin like a pen stroke. Speech makes it swell and close.
    float ring(vec3 p) {
      p = ringTurn * (p - ringAt) / size; p.y /= 1. - .3 * mouth;
      float a = atan(p.y, p.x), r = .27 + .085 * cos(2. * a + .9);
      r += lump * (.055 * sin(a * 3. + t * 1.7) + .045 * sin(a * 5. - t * 2.3) + .03 * sin(a * 8. + t * 3.1));
      vec2 q = vec2(length(p.xy) - 1., p.z) + lump * .11 * vec2(sin(a * 4. + t * 1.1), cos(a * 3. - t * 1.4));
      return (length(q) - r) * .72 * size;
    }
    vec3 normal(vec3 p) { vec2 e = vec2(.0016, -.0016); return normalize(e.xyy * ring(p + e.xyy) + e.yyx * ring(p + e.yyx) + e.yxy * ring(p + e.yxy) + e.xxx * ring(p + e.xxx)); }
    vec3 around(vec3 o, vec3 d) {
      vec3 col = NIGHT * mix(.5, 2.4, smoothstep(-.1, .9, d.y));
      float az = atan(d.x, -d.z), el = d.y;
      vec3 L = normalize(vec3(.0, .34, -1.)); float s = dot(d, L);
      col += vec3(1., .62, .3) * (smoothstep(.945, .99, s) * 5. + pow(max(s, 0.), 26.) * .8);
      col += vec3(.5, .83, 1.) * 2.6 * smoothstep(.16, .05, abs(az + 1.45)) * smoothstep(.75, .3, abs(el - .25));
      col += vec3(1., .85, .68) * 2. * smoothstep(.1, .03, abs(az - 1.75)) * smoothstep(.7, .3, abs(el - .3));
      col += vec3(1., .92, .82) * 2.2 * smoothstep(.86, .95, d.y) ;
      if (d.y < -.01) col += ground((o - d * o.y / d.y).xz, 2.) * .8;
      return col;
    }
    bool near(vec3 o, vec3 d, out float from, out float to) { vec3 q = o - ringAt; float b = dot(q, d), h = b * b - dot(q, q) + size * size * 2.6; if (h < 0.) return false; h = sqrt(h); from = max(-b - h, 0.); to = -b + h; return to > 0.; }
    float graze, closest; // How narrowly the last ray missed, and where.
    float hit(vec3 o, vec3 d, int steps) { float s, e; graze = 1.; closest = 0.; if (!near(o, d, s, e)) return -1.; for (int i = 0; i < steps; i++) { float r = ring(o + d * s); if (r < .0011) return s; if (r / s < graze) { graze = r / s; closest = s; } s += r; if (s > e) return -1.; } return -1.; }
    vec3 glass(vec3 p, vec3 d) {
      vec3 n = normal(p); float face = max(dot(-d, n), 0.), f = .04 + .96 * pow(1. - max(face, .16), 5.);
      vec3 col = around(p, reflect(d, n)) * f, i = refract(d, n, 1. / 1.47), q = p - n * .006; float way = 0.;
      for (int bounce = 0; bounce < 2; bounce++) {
        for (int k = 0; k < 34; k++) { float r = -ring(q); if (r < .0012 && k > 0) break; r = max(r, .004); q += i * r; way += r; }
        n = -normal(q); vec3 o = refract(i, n, 1.47);
        if (dot(o, o) > .01) {
          vec3 warm = refract(i, n, 1.452), cold = refract(i, n, 1.5); if (dot(cold, cold) < .01) cold = o;
          float split = smoothstep(.12, .45, face) * smoothstep(.05, .3, dot(o, -n)); warm = mix(o, warm, split); cold = mix(o, cold, split); // No stray colour on the rim.
          vec3 g = around(q, o); col += (1. - f) * vec3(around(q, warm).r, g.g, around(q, cold).b) * exp(-way / size * vec3(.34, .16, .2)); break;
        }
        i = reflect(i, n); q += n * .006;
        if (bounce == 1) col += (1. - f) * around(q, i) * .5 * exp(-way / size * vec3(.34, .16, .2));
      }
      col = mix(min(col, vec3(.3)), col, smoothstep(.02, .3, face)); // The rim stays quiet, or it would sparkle.
      return col + vec3(1., .5, .16) * glow * (1. - exp(-way / size * .8));
    }
    void main() {
      vec2 uv = (gl_FragCoord.xy * 2. - res) / res.y; vec3 d = normalize(fwd + (uv.x * right + uv.y * up) * lens), col = vec3(0.);
      float s = hit(eye, d, 72), edge = s > 0. ? 1. : smoothstep(1., 0., graze * res.y / lens * .4), at = s > 0. ? s : closest;
      if (s < 0.) {
        // Dusk behind the ring, and the haze that carries it.
        float a = max(dot(d, normalize(ringAt + vec3(0., .1, 0.) - eye)), 0.);
        vec3 back = NIGHT * mix(1.1, 3.2, smoothstep(-.25, .35, d.y)) + haze * (vec3(1., .5, .2) * pow(a, 90.) * .16 + vec3(.95, .42, .2) * pow(a, 16.) * .05 + vec3(.1, .3, .36) * pow(a, 5.) * .035);
        col = back;
        if (d.y < 0.) {
          float k = -eye.y / d.y; vec3 p = eye + d * k; float grain = noise(p.xz * 38.) * .5 + noise(p.xz * 11.) * .5;
          vec3 g = ground(p.xz, 0.) * (.8 + .4 * grain) + NIGHT * 1.6;
          // A wet floor: it mirrors the glass, softly.
          vec3 r = reflect(d, normalize(vec3((noise(p.xz * 5.) - .5) * .016, 1., (noise(p.xz * 5. + 7.) - .5) * .016))); float w = hit(p + vec3(0., .002, 0.), r, 40), soft = w > 0. ? 1. : smoothstep(.09, 0., graze), f = .04 + .6 * pow(1. + d.y, 4.);
          g += around(p, vec3(r.x, abs(r.y), r.z)) * f * .1 * (1. - soft);
          g += (vec3(.05, .09, .1) + vec3(1., .5, .16) * glow) * f * soft;
          col = mix(back, g, exp(-max(k - far, 0.) * .22));
        }
      }
      if (edge > .01) col = mix(col, min(glass(eye + d * at, d), vec3(4.)), edge);
      col *= 1. - .3 * dot(uv * vec2(res.y / res.x, 1.), uv * vec2(res.y / res.x, 1.)) * .5;
      col = col * 1.15; col = clamp((col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14), 0., 1.); // Film-like response.
      col = pow(col, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + fract(t) * 61.) - .5) * .014;
      c = vec4(col, 1.);
    }`);

  // ---------------------------------------------------------------- what the light can write
  const small = innerWidth < 760, SIDE = small ? 380 : 540;
  const empty = new Float32Array(SIDE * SIDE * 4);
  const sheet = data => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SIDE, SIDE, 0, gl.RGBA, gl.FLOAT, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return x; };
  let W = 1, Hh = 1, narrow = false, lightMap, target_, LW, LH, box, sheets = [], shots = [];

  // Draws something in world units on the floor and hands every point of light a place in it.
  function write(width, height, midZ, draw, group = () => 0) {
    const scale = min(1500 / width, 1500 / height), cw = Math.round(width * scale), ch = Math.round(height * scale), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const x = cv.getContext('2d', {willReadFrequently: true}); x.scale(scale, scale); x.translate(width / 2, height / 2); draw(x);
    const px = x.getImageData(0, 0, cw, ch).data, ink = [];
    for (let i = 0; i < cw; i++) for (let j = 0; j < ch; j++) if (px[(j * cw + i) * 4 + 3] > 110) ink.push(j * cw + i);
    const out = new Float32Array(SIDE * SIDE * 4);
    // Sorted into columns, so that neighbouring rays stay neighbours, as real light would.
    for (let i = 0; i < SIDE; i++) {
      const column = ink.slice(floor(i * ink.length / SIDE), max(floor(i * ink.length / SIDE) + 1, floor((i + 1) * ink.length / SIDE))).sort((a, b) => a - b);
      for (let j = 0; j < SIDE; j++) {
        const k = column[floor((j + random()) / SIDE * column.length)] ?? 0, cx = k % cw, cy = floor(k / cw), wx = (cx + random()) / scale - width / 2, wz = (cy + random()) / scale - height / 2;
        out.set([wx, wz + midZ, px[k * 4 + 2] > px[k * 4] ? 1 : 0, group(wx, wz)], (j * SIDE + i) * 4);
      }
    }
    return sheet(out);
  }

  function build() {
    const n = narrow; sheets.forEach(x => gl.deleteTexture(x));
    const D = n ? 9.6 : 8, wide = 2 * D * LENS * W / Hh; // World units across the screen at the floor.
    const warm = '#f80', cold = '#08f', font = (px, weight = 600) => `${weight} ${px}px Ysabeau, sans-serif`;
    // Keys.
    const kw = n ? wide * .86 : min(wide * .66, 5.4), gap = kw * .035, k = n ? (kw - gap) / 2 : kw * .235, ks = n ? kw : kw - 2 * k - 2 * gap;
    const boxes = n ? [[-kw / 2, -k - gap / 2, k, k], [gap / 2, -k - gap / 2, k, k], [-kw / 2, gap / 2, ks, k * .8]] : [[-kw / 2, -k / 2, k, k], [-kw / 2 + k + gap, -k / 2, k, k], [kw / 2 - ks, -k / 2, ks, k]];
    const keys = write(kw + .3, (n ? 2 * k + gap : k) + .3, 0, x => {
      x.strokeStyle = x.fillStyle = warm; x.lineJoin = x.lineCap = 'round'; x.lineWidth = k * .028; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      boxes.forEach(([a, b, w, h], i) => {
        x.beginPath(); x.roundRect(a, b, w, h, k * .17); x.stroke();
        const cx = a + w / 2, cy = b + h * (i < 2 ? .42 : .5), u = k * .2; x.save(); x.translate(cx, cy); x.lineWidth = k * .045; x.beginPath();
        if (i === 0) { x.moveTo(-u, -u * .62); x.lineTo(-u * .42, -u * .62); x.lineTo(u * .4, u * .62); x.lineTo(u, u * .62); x.moveTo(u * .25, -u * .62); x.lineTo(u, -u * .62); }
        if (i === 1) { x.moveTo(0, -u); x.lineTo(u, 0); x.lineTo(u * .48, 0); x.lineTo(u * .48, u * .8); x.lineTo(-u * .48, u * .8); x.lineTo(-u * .48, 0); x.lineTo(-u, 0); x.closePath(); }
        x.stroke(); x.restore();
        x.save(); x.translate(cx, i < 2 ? b + h * .86 : cy); x.scale(.01, .01); x.font = font(k * 15, 700); x.textBaseline = i < 2 ? 'alphabetic' : 'middle'; x.fillText(['option', 'shift', 'space'][i], 0, 0); x.restore();
      });
    }, (wx, wz) => { const i = boxes.findIndex(([a, b, w, h]) => wx > a - .04 && wx < a + w + .04 && wz > b - .04 && wz < b + h + .04); return i + 1; });
    // Loose words.
    const rw = n ? wide * .94 : min(wide * .86, 7.2), rh = n ? 3.3 : 2.5;
    const loose = n ? [['Okay', 0, -.26, -.42, 9, -.12], ['um', 0, .3, -.4, 8, .2], ['I need an email', 0, .02, -.24, 11, .04], ['legyen udvarias', 1, -.03, -.06, 11, -.06], ['no wait', 0, .22, .1, 11, .13], ['January tenth', 0, -.12, .25, 11, -.04], ['ne említsd', 1, .14, .41, 11, .07]]
      : [['Okay', 0, -.4, -.34, 5.4, -.12], ['I need an email', 0, -.05, -.37, 5.6, .03], ['um', 0, .31, -.33, 5.2, .18], ['legyen udvarias', 1, -.27, -.03, 5.6, .05], ['January tenth', 0, .2, -.05, 5.6, -.05], ['no wait', 0, -.39, .32, 5.4, .1], ['de ne túl hosszú', 1, -.06, .29, 5.6, -.03], ['the twelfth', 0, .31, .31, 5.4, .06]];
    const words = write(rw, rh, 0, x => { x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [text, hu, px, py, s, turn] of loose) { x.save(); x.translate(px * rw, py * rh); x.rotate(turn); x.scale(.01, .01); x.font = font(rw * s, 700); x.fillStyle = hu ? warm : cold; x.fillText(text, 0, 0); x.restore(); } });
    // The prompt.
    const pw = n ? wide * .88 : min(wide * .78, 6.4), lines = n ? ['Write a short, polite', 'email to a client.', '', '– We are a week behind.', '– The new deadline is', '   January 12.', '– Do not mention', '   the designer.'] : ['Write a short, polite email to a client.', '', '– We are a week behind.', '– The new deadline is January 12.', '– Do not mention the designer.'];
    const size = pw * (n ? .098 : .0585), lead = size * 1.24, ph = lines.reduce((h, l) => h + (l ? lead : lead * .4), 0);
    const prompt = write(pw + .2, ph + .3, 0, x => { x.fillStyle = warm; x.textBaseline = 'alphabetic'; let y = -ph / 2 + size * .85; for (const l of lines) { if (l) { x.save(); x.translate(-pw / 2, y); x.scale(.01, .01); x.font = font(size * 100, 650); x.fillText(l, 0, 0); x.restore(); y += lead; } else y += lead * .4; } });
    // One thin line of text, leaving.
    const thread = write(box[0] * 2, .1, .2, x => { x.fillStyle = cold; x.fillRect(.0, -.008, box[0], .016); });
    const none = sheet(empty);
    sheets = [none, keys, words, prompt, thread];

    // Every shot: what the light does, where the camera stands, how the glass behaves.
    const over = n ? 66 : 60, high = {look: [0, 0, n ? 1.25 : .72], pitch: over, dist: D, ring: [0, .9, n ? -5.2 : -4.6], tilt: -.75, size: n ? .5 : .62, haze: .25};
    const spill = n ? [0, .1, .62, .8] : [0, -.05, 1.3, .72], fit = n ? 1 : min(1, W / Hh / 1.45);
    shots = [
      {sheet: none, light: [.2, 0, 1, 0], where: spill, look: [0, n ? .75 : .8, 0], pitch: 11, dist: n ? 9.4 : 7.4, ring: [0, n ? 1.08 : 1.24, 0], tilt: 0, size: n ? .6 : .7 * fit, haze: 1, lump: .16, mouth: 0, glow: 0},
      {sheet: keys, light: [.2, 1, .8, 0], where: spill, ...high, lump: .1, mouth: 0, glow: 0},
      {sheet: none, light: [.3, 0, 1.15, .5], where: spill, look: [0, n ? .4 : .4, 0], pitch: 14, dist: n ? 9.2 : 7.2, ring: [0, n ? 1.2 : 1.17, 0], tilt: 0, size: n ? .64 : .62, haze: 1.1, lump: .5, mouth: 1, glow: .05},
      {sheet: words, light: [.42, .992, .8, .5], where: [0, 0, 1.6, 1], ...high, lump: 1, mouth: .4, glow: .05},
      {sheet: prompt, light: [.2, 1, .72, 0], where: spill, ...high, lump: 0, mouth: 0, glow: 0},
      {sheet: thread, light: [.12, 1, .16, 0], where: spill, look: [0, n ? .4 : .5, 0], pitch: 7, dist: n ? 9 : 6.8, ring: [0, n ? 1.2 : 1.2, 0], tilt: 0, size: n ? .68 : .68, haze: 1.2, lump: .12, mouth: .35, glow: 1},
    ];
  }

  // ---------------------------------------------------------------- one frame
  const LENS = tan(16 * PI / 180);
  let q = 0, clock = 14, talk = 0, holding = false, ratio = 1, slow = 0;
  const pressed = [false, false, false], down = [0, 0, 0], drift = {x: 0, y: 0, sx: 0, sy: 0};
  const subtitle = $('subtitle'), LINES = [['Legyen udvarias, de ne túl hosszú.', 'hu'], ['The new deadline is January twelfth.', 'en']];

  function target() {
    const last = shots.length - 1, x = clamp(-story.getBoundingClientRect().top / (story.offsetHeight - innerHeight)) * (last + .3), i = min(floor(x), last);
    return i >= last ? last : i + smooth((x - i - .3) / .7);
  }

  function draw(dt) {
    if (!calm) clock += dt;
    const t = clock, goal = target(), follow = (from, to, speed) => mix(to, from, exp(-dt * speed));
    q = calm ? goal : follow(q, goal, 5.5); if (abs(goal - q) < .0004) q = goal;
    talk = calm ? +holding : follow(talk, +holding, 8);
    const alone = !pressed.includes(true), beat = (t * .36) % 1;
    for (let i = 0; i < 3; i++) down[i] = follow(down[i], alone ? +(beat > .15 + i * .07 && beat < .75) : +pressed[i], 14);
    drift.sx = follow(drift.sx, drift.x, 2.5); drift.sy = follow(drift.sy, drift.y, 2.5);

    const n = min(floor(q), shots.length - 1), A = shots[n], B = shots[min(n + 1, shots.length - 1)], f = q - n, e = smooth(f);
    const num = k => mix(A[k], B[k], e), vec = k => A[k].map((v, i) => mix(v, B[k][i], e));
    const voice = loud(t), speaking = max(num('mouth'), talk), sway = calm ? 0 : 1;

    // The light, onto its own map.
    gl.bindFramebuffer(gl.FRAMEBUFFER, target_); gl.viewport(0, 0, LW, LH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(rays.p); let u = rays.at;
    gl.uniform1i(u.side, SIDE); gl.uniform1f(u.t, t); gl.uniform1f(u.m, f); gl.uniform1f(u.dot_, small ? 2.6 : 2.4);
    gl.uniform2f(u.half_, box[0], box[1]); gl.uniform2f(u.mid, 0, box[2]);
    const power = s => [s.light[0], s.light[1], s.light[2] * gain, s.light[3]];
    gl.uniform4fv(u.a, power(A)); gl.uniform4fv(u.b, power(B)); gl.uniform4fv(u.whereA, A.where); gl.uniform4fv(u.whereB, B.where);
    gl.uniform3fv(u.press, down); gl.uniform1f(u.voice, speaking * voice * 1.3);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.sheet); gl.uniform1i(u.A, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.sheet); gl.uniform1i(u.B, 1);
    gl.drawArrays(gl.POINTS, 0, SIDE * SIDE); gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lightMap); gl.generateMipmap(gl.TEXTURE_2D);

    // The room, through the camera.
    const look = vec('look'), pitch = (num('pitch') + drift.sy * -1.6 * sway) * PI / 180, yaw = (drift.sx * 5 + sin(t * .13) * 1.6) * sway * PI / 180 * (1 - .75 * e * (B.pitch > 50) - .75 * (1 - e) * (A.pitch > 50)), dist = num('dist');
    const back = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)], eye = look.map((v, i) => v + back[i] * dist), rx = [cos(yaw), 0, -sin(yaw)];
    const upv = [back[1] * rx[2] - back[2] * rx[1], back[2] * rx[0] - back[0] * rx[2], back[0] * rx[1] - back[1] * rx[0]];
    const ring = vec('ring'); ring[1] += sin(t * .7) * .035 * sway;
    const tilt = num('tilt') + sin(t * .5) * .06 * sway, turn = (sin(t * .33) * .22 + drift.sx * .25) * sway + .16, ct = cos(tilt), st = sin(tilt), cy = cos(turn), sy = sin(turn);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(room.p); u = room.at;
    gl.uniform2f(u.res, canvas.width, canvas.height); gl.uniform2f(u.half_, box[0], box[1]); gl.uniform2f(u.mid, 0, box[2]);
    gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.right, rx); gl.uniform3fv(u.up, upv); gl.uniform3fv(u.fwd, back.map(v => -v)); gl.uniform1f(u.lens, LENS); gl.uniform1f(u.far, dist);
    gl.uniform3fv(u.ringAt, ring); gl.uniformMatrix3fv(u.ringTurn, false, [cy, st * sy, ct * sy, 0, ct, -st, -sy, st * cy, ct * cy]);
    gl.uniform1f(u.size, num('size')); gl.uniform1f(u.lump, num('lump') * (.55 + .75 * voice * (speaking > .05)) + talk * (.25 + voice * .7)); gl.uniform1f(u.mouth, speaking * voice * .9);
    gl.uniform1f(u.glow, num('glow') * (.35 + .8 * voice)); gl.uniform1f(u.t, t); gl.uniform1f(u.haze, num('haze'));
    gl.uniform1i(u.light, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);

    steps.forEach((el, i) => {
      const d = q - i, show = 1 - smooth((abs(d) - .06) / .24);
      el.style.opacity = show; el.style.visibility = show > .001 ? 'visible' : 'hidden';
      if (!calm) el.style.filter = show < .995 && show > .001 ? `blur(${(1 - show) * 14}px)` : '';
    });
    const [line, tongue] = LINES[+(at(t) >= HU)]; if (subtitle.lang !== tongue) { subtitle.lang = tongue; subtitle.textContent = line; }
  }

  // ---------------------------------------------------------------- size, input and loop
  let gain = 1;
  function resize() {
    W = view.clientWidth; Hh = view.clientHeight; narrow = W <= 820;
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(Hh * ratio);
    const next = narrow ? [2.1, 2.9, .5] : [4.2, 2.7, .55];
    if (!box || box[0] !== next[0]) {
      box = next; LW = narrow ? 1024 : 2048; LH = Math.round(LW * box[1] / box[0]);
      if (lightMap) { gl.deleteTexture(lightMap); gl.deleteFramebuffer(target_); }
      lightMap = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, lightMap); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA16F, LW, LH);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      target_ = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, target_); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lightMap, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('No light map');
      gain = .085 * (LW * LH / (2048 * 1317)) / (SIDE * SIDE / 291600);
    }
    build();
  }
  ratio = min(devicePixelRatio, 1.5); resize(); q = target();
  let width = W; new ResizeObserver(() => { if (view.clientWidth !== width || (!small && view.clientHeight !== Hh)) { width = view.clientWidth; resize(); } }).observe(view);

  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { drift.x = e.clientX / innerWidth * 2 - 1; drift.y = e.clientY / innerHeight * 2 - 1; } });
  const button = $('talk'), hold = on => { holding = on; button.classList.toggle('down', on); button.textContent = on ? 'Let go' : 'Hold to talk'; };
  button.addEventListener('pointerdown', e => { e.preventDefault(); button.focus({preventScroll: true}); hold(true); });
  button.addEventListener('contextmenu', e => e.preventDefault());
  for (const name of ['pointerup', 'pointercancel']) addEventListener(name, () => holding && hold(false));
  button.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hold(true); } });
  button.addEventListener('keyup', () => hold(false));
  const which = e => e.code.startsWith('Alt') ? 0 : e.code.startsWith('Shift') ? 1 : e.code === 'Space' ? 2 : -1;
  addEventListener('keydown', e => { const i = which(e); if (i >= 0) pressed[i] = true; if (i === 2 && e.altKey && e.shiftKey) e.preventDefault(); });
  addEventListener('keyup', e => { const i = which(e); if (i >= 0) pressed[i] = false; });
  addEventListener('blur', () => { pressed.fill(false); hold(false); });

  let before = performance.now(), seen = true, running = true;
  new IntersectionObserver(list => { seen = list.at(-1).isIntersecting; }).observe(view);
  canvas.addEventListener('webglcontextlost', () => { running = false; flat(); });
  const loop = now => {
    if (!running) return;
    const took = now - before; before = now;
    if (seen) {
      // On a slower machine, fewer pixels rather than fewer frames. Before drawing, because it wipes the canvas.
      if (took < 500) slow = mix(slow, took > 24 ? 1 : 0, .04);
      if (slow > .7 && ratio > .7) { ratio = max(.7, ratio * .82); slow = 0; canvas.width = Math.round(W * ratio); canvas.height = Math.round(Hh * ratio); }
      draw(min(.05, took / 1000));
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop); canvas.classList.add('on');
}
