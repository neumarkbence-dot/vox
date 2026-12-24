// Two woven cords, one per language, that act out what VOX does as the page scrolls:
// a knot, three keys, a voice, a bigger knot, straight lines, a paste, and a Mac.
const $ = id => document.getElementById(id);
const flat = () => document.documentElement.classList.add('flat');
let THREE;
try { THREE = await import('./vendor/three-0.170.0.module.min.js'); start(); } catch (error) { console.warn(error); flat(); }

function start() {
  const canvas = $('gl'), story = $('story'), view = $('view'), nav = document.querySelector('nav');
  const steps = [...view.querySelectorAll('.step')];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const small = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 60);
  const H = 2 * 10 * Math.tan(Math.PI / 12);
  let W = H, narrow = false;
  camera.position.z = 10;

  const {PI, sin, cos, min, max, abs, floor, sqrt} = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };

  // Loudness of the real mixed-language test recording. The first 111 values are Hungarian.
  const WAVE = [0,8,11,8,7,6,6,6,6,7,7,70,59,64,75,80,29,68,58,72,41,88,50,99,73,61,36,99,18,66,44,76,88,99,49,42,22,69,56,43,77,62,55,56,21,16,39,81,52,46,67,55,71,67,85,36,42,50,43,86,77,93,37,61,53,25,82,35,61,86,26,88,80,86,32,71,33,71,56,73,81,99,52,69,37,42,60,58,59,49,59,61,26,14,6,5,8,9,7,6,6,6,6,6,6,11,5,5,5,0,0,0,8,8,51,92,71,47,62,71,58,69,99,64,53,63,60,60,63,48,99,48,12,67,49,53,87,73,71,65,44,54,51,51,46,23,16,15,14,13];
  const HU = 111, L = WAVE.length;
  const loud = (x, tongue) => {
    x = ((x % L) + L) % L; const i = floor(x), at = k => { k = (k + L) % L; return (k < HU) === (tongue === 0) ? WAVE[k] : 0; };
    return mix(at(i), at(i + 1), x - i) / 99;
  };

  // ---------------------------------------------------------------- light and surface
  const studio = new THREE.Scene(); studio.background = new THREE.Color(.42, .4, .4);
  const panel = (w, h, x, y, z, power) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(power, power, power), side: THREE.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  panel(8, 3, -2, 7, 4, 7); panel(2, 7, -8, 0, 3, 3); panel(1, 6, 8, 1, 2, 4);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, .03).texture;
  scene.environmentIntensity = .74;
  const sun = new THREE.DirectionalLight(0xffffff, 2.3);
  sun.position.set(-2.4, 4, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.radius = 9; sun.shadow.blurSamples = 14; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, {near: 1, far: 18, top: 5, bottom: -5});
  scene.add(sun);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShadowMaterial({color: 0x5a0620, opacity: .4}));
  wall.position.z = -1.15; wall.receiveShadow = true; scene.add(wall);

  // The weave: a small tile of crossing threads, as bumps and as shading.
  const weave = (() => {
    const S = 128, h = new Float32Array(S * S), n = document.createElement('canvas'), c = document.createElement('canvas');
    n.width = n.height = c.width = c.height = S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = (x + y) / S * 2, b = (x - y) / S * 2 + 4, over = (floor(a) + floor(b)) % 2, across = over ? a % 1 : b % 1, along = over ? b % 1 : a % 1;
      h[y * S + x] = sin(PI * across) ** .7 * (.55 + .45 * sin(PI * along)) - .06 * abs(sin(PI * across * 4));
    }
    const nx = n.getContext('2d'), cx = c.getContext('2d'), ni = nx.createImageData(S, S), ci = cx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const at = (i, j) => h[((j + S) % S) * S + (i + S) % S], dx = (at(x + 1, y) - at(x - 1, y)) * 5, dy = (at(x, y + 1) - at(x, y - 1)) * 5, l = sqrt(dx * dx + dy * dy + 1), o = (y * S + x) * 4;
      ni.data.set([(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], o);
      const v = 255 * mix(.7, 1, clamp(at(x, y) * 1.3)); ci.data.set([v, v, v, 255], o);
    }
    nx.putImageData(ni, 0, 0); cx.putImageData(ci, 0, 0);
    return [n, c].map((source, i) => { const t = new THREE.CanvasTexture(source); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (i) t.colorSpace = THREE.SRGBColorSpace; return t; });
  })();

  // ---------------------------------------------------------------- the cords
  const M = small ? 460 : 640, R = small ? 12 : 16, AROUND = 5;
  const cords = [0, 1].map(() => {
    const geo = new THREE.BufferGeometry(), count = M * (R + 1), index = [];
    for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * n), n).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < M - 1; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({map: weave[1], normalMap: weave[0], normalScale: new THREE.Vector2(.75, .75), roughness: .62, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color(1, .8, .75)}));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    return {mesh, p: new Float32Array(M * 3)};
  });
  const ring = Array.from({length: R + 1}, (_, j) => [cos(j / R * 2 * PI), sin(j / R * 2 * PI)]);

  // Wraps a round cord around the points in p.
  function skin({mesh, p}, radius) {
    const P = mesh.geometry.attributes.position.array, N = mesh.geometry.attributes.normal.array, U = mesh.geometry.attributes.uv.array;
    let nx = 0, ny = 0, nz = 1, length = 0;
    const gap = i => sqrt((p[i + 3] - p[i]) ** 2 + (p[i + 4] - p[i + 1]) ** 2 + (p[i + 5] - p[i + 2]) ** 2), first = gap(0), final = gap((M - 2) * 3);
    for (let i = 0; i < M; i++) {
      const a = max(i - 1, 0) * 3, b = min(i + 1, M - 1) * 3, k = i * 3;
      let tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2], l = sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l;
      const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz;
      l = sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-4) { nx = ty; ny = -tx; nz = 0; l = sqrt(nx * nx + ny * ny) || 1; } nx /= l; ny /= l; nz /= l;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      if (i) length += sqrt((p[k] - p[k - 3]) ** 2 + (p[k + 1] - p[k - 2]) ** 2 + (p[k + 2] - p[k - 1]) ** 2);
      const e = min(i * first, (M - 1 - i) * final) / radius, r = radius * (e < 1 ? sqrt(1 - (1 - e) ** 2) : 1);
      for (let j = 0; j <= R; j++) {
        const [c, s] = ring[j], x = nx * c + bx * s, y = ny * c + by * s, z = nz * c + bz * s, v = i * (R + 1) + j;
        P[v * 3] = p[k] + x * r; P[v * 3 + 1] = p[k + 1] + y * r; P[v * 3 + 2] = p[k + 2] + z * r;
        N[v * 3] = x; N[v * 3 + 1] = y; N[v * 3 + 2] = z; U[v * 2] = length / radius * AROUND / 6.2832; U[v * 2 + 1] = j / R * AROUND;
      }
    }
    for (const name in mesh.geometry.attributes) mesh.geometry.attributes[name].needsUpdate = true;
  }

  // ---------------------------------------------------------------- the shapes
  const spread = points => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
    curve.arcLengthDivisions = 3000;
    const out = new Float32Array(M * 3); curve.getSpacedPoints(M - 1).forEach((v, i) => v.toArray(out, i * 3)); return out;
  };
  const arc = (x, y, r, from, to, z = 0, n = 14) => Array.from({length: n + 1}, (_, i) => { const a = mix(from, to, i / n); return [x + r * cos(a), y + r * sin(a), z]; });
  const line = (x0, y0, x1, y1, z0 = 0, z1 = z0, n = 10) => Array.from({length: n - 1}, (_, i) => { const t = (i + 1) / n; return [mix(x0, x1, t), mix(y0, y1, t), mix(z0, z1, t)]; });
  const knot = (cx, cy, rx, ry, rz, turns, f, n) => Array.from({length: n}, (_, i) => {
    const a = i / (n - 1) * 2 * PI * turns + f[6];
    return [cx + rx * (sin(f[0] * a) + .5 * sin(f[1] * a + 1.1)) / 1.35, cy + ry * (cos(f[2] * a) + .5 * sin(f[3] * a + 2.3)) / 1.35, rz * sin(f[4] * a + f[5])];
  });

  // Pushes two cords apart wherever one would run through itself or the other.
  const loosen = (pair, radius) => {
    const p = new Float32Array(M * 6); p.set(pair[0]); p.set(pair[1], M * 3);
    const room = radius * 2.12, near = [0, 1].map(s => { const k = s * M * 3; return Math.ceil(room * 1.7 / Math.hypot(p[k + 303] - p[k + 300], p[k + 304] - p[k + 301], p[k + 305] - p[k + 302])); });
    for (let round = 0; round < 26; round++) {
      const cells = new Map();
      for (let i = 0; i < M * 2; i++) { const key = floor(p[i * 3] / room) * 4096 + floor(p[i * 3 + 1] / room); cells.has(key) ? cells.get(key).push(i) : cells.set(key, [i]); }
      for (let i = 0; i < M * 2; i++) {
        const cx = floor(p[i * 3] / room), cy = floor(p[i * 3 + 1] / room);
        for (let gx = -1; gx < 2; gx++) for (let gy = -1; gy < 2; gy++) for (const j of cells.get((cx + gx) * 4096 + cy + gy) ?? []) {
          if (j <= i || (i < M === j < M && j - i < near[+(i >= M)])) continue;
          const dx = p[i * 3] - p[j * 3], dy = p[i * 3 + 1] - p[j * 3 + 1], dz = p[i * 3 + 2] - p[j * 3 + 2], d = sqrt(dx * dx + dy * dy + dz * dz);
          if (d >= room) continue;
          const push = (room - d) * .3, side = dz >= 0 ? 1 : -1; p[i * 3 + 2] += push * side; p[j * 3 + 2] -= push * side;
          p[i * 3] += dx * .06; p[j * 3] -= dx * .06; p[i * 3 + 1] += dy * .06; p[j * 3 + 1] -= dy * .06;
        }
      }
      for (let turn = 0; turn < 3; turn++) for (let s = 0; s < 2; s++) for (let i = s * M + 1; i < (s + 1) * M - 1; i++) for (let c = 0; c < 3; c++) p[i * 3 + c] += ((p[i * 3 - 3 + c] + p[i * 3 + 3 + c]) / 2 - p[i * 3 + c]) * .5;
    }
    return [p.slice(0, M * 3), p.slice(M * 3)];
  };

  const spots = {keys: [], rows: [], tongue: [], home: null, away: null};
  let shapes = [], radii = [];
  // How close to the wall each shape lies: close ones keep their shadow tucked in.
  const SINK = [0, -.62, -.3, 0, -.86, -.45, -.72];
  function build() {
    const w = W / 2, n = narrow, out = w + .6;
    // The knot: messy on the way in, two straight lines on the way out.
    const cx = n ? .1 : W * .19, cy = n ? -H * .015 : -H * .115, k = n ? W * .34 : min(W * .165, 1.5), way = n ? cy - k * .5 : -H * .06;
    const hero = [0, 1].map(s => {
      const y = cy + (s ? -.24 : .24) * (n ? .7 : 1);
      return spread([[-out, way + (s ? .1 : -.2), 0], [-w * .7, way + (s ? -.24 : .16), 0], [-w * .3, way + (s ? .14 : -.2), 0], ...knot(cx, cy, k, k * .92, .62, 1, s ? [2, 5, 3, 4, 7, 2, .6] : [3, 4, 2, 5, 6, .4, 2.1], 54), [cx + k * 1.15, mix(cy, y, .8), .1], [cx + k * 1.5, y, 0], [max(cx + k * 1.8, w * .85), y, 0], [out, y, 0], [out + .8, y, 0]]);
    });
    // Three keys, each one a loop.
    const s1 = n ? W * .36 : min(1.62, W * .19), gap = n ? W * .07 : s1 * .22, wide = n ? s1 * 2 + gap : s1 * 2.1, rr = s1 * .24, ky = n ? H * .13 : -H * .01;
    const boxes = n ? [[-(s1 + gap) / 2, ky + s1 * .58, s1, s1], [(s1 + gap) / 2, ky + s1 * .58, s1, s1], [0, ky - s1 * .66, wide, s1]]
      : (() => { const all = s1 * 2 + wide + gap * 2, l = -all / 2; return [[l + s1 / 2, ky, s1, s1], [l + s1 * 1.5 + gap, ky, s1, s1], [l + s1 * 2 + gap * 2 + wide / 2, ky, wide, s1]]; })();
    const thick = (n ? .062 : .085) * 2.1;
    const loop = ([x, y, a, b]) => {
      const l = x - a / 2, r = x + a / 2, t = y + b / 2, d = y - b / 2;
      const points = [[l + rr, d], ...line(l + rr, d, r - rr, d), ...arc(r - rr, d + rr, rr, -PI / 2, 0, 0, 6), ...line(r, d + rr, r, t - rr), ...arc(r - rr, t - rr, rr, 0, PI / 2, 0, 6), ...line(r - rr, t, l + rr, t), ...arc(l + rr, t - rr, rr, PI / 2, PI, 0, 6), ...line(l, t - rr, l, d + rr), ...arc(l + rr, d + rr, rr, PI, PI * 1.5, 0, 6)];
      return points.map(([px, py], i) => [px, py, thick * smooth((i / (points.length - 1) - .72) / .2)]);
    };
    const flip = points => points.map(([x, y, z]) => [-x, y, z]);
    const low = i => boxes[i][1] - boxes[i][3] / 2;
    const keys = [
      spread([[-out, low(0), 0], ...line(-out, low(0), boxes[0][0] - s1 / 2 + rr, low(0), 0, 0, 7), ...loop(boxes[0]), ...line(boxes[0][0] - s1 / 2 + rr, low(0), boxes[1][0] - s1 / 2 + rr, low(1), 0, 0, 12).map(([x, y], i) => [x, y, thick * (1 - smooth((i / 10 - .7) / .3))]), ...loop(boxes[1])]),
      spread([[out, low(2), 0], ...flip([...line(-out, low(2), -boxes[2][0] - wide / 2 + rr, low(2), 0, 0, 7), ...loop([-boxes[2][0], boxes[2][1], wide, s1])])]),
    ];
    spots.keys = boxes;
    // The voice. Its movement comes later, in place().
    const wy = n ? H * .13 : -H * .06, apart = n ? .5 : .66;
    const talk = [0, 1].map(s => { const a = new Float32Array(M * 3); for (let i = 0; i < M; i++) a.set([mix(-out, out, i / (M - 1)), wy + (s ? -apart : apart), s ? .1 : -.1], i * 3); return a; });
    spots.tongue = [[-w, wy + apart], [-w, wy - apart]];
    // The big knot.
    const bx = n ? 0 : -W * .215, by = n ? H * .15 : 0, bk = n ? W * .38 : min(W * .235, 1.95);
    const mess = [0, 1].map(s => spread([[-out, by + (s ? -1 : 1), 0], ...knot(bx, by, bk, n ? bk * 1.05 : bk * .92, .85, 1, s ? [4, 7, 5, 6, 9, 1, .9] : [5, 6, 3, 8, 8, 2.4, .2], 110)]));
    // Four straight lines to write on.
    const left = n ? -W * .4 : W * .015, row = n ? .5 : min(.86, H * .16), top = n ? H * .36 : row * 1.5;
    const rows = [0, 1].map(s => { const y = top - s * 2 * row; return spread([[out + .6, y, 0], ...line(out + .6, y, left, y, 0, 0, 24), ...arc(left, y - row / 2, row / 2, PI / 2, PI * 1.5, 0, 16), ...line(left, y - row, out + .6, y - row, 0, 0, 24), [out + .6, y - row, 0]]); });
    spots.rows = [0, 1, 2, 3].map(i => [left + (n ? .02 : .08), top - i * row]); spots.row = row;
    // Command V.
    const u = n ? W * .115 : min(.56, W * .066), r = u * .74, px = n ? -W * .16 : W * .09, py = n ? H * .15 : 0, up = .2;
    const at = points => points.map(([x, y, z]) => [x + px, y + py, z]);
    const cmd = spread(at([[0, u, up], ...line(0, u, -u - r, u, up, -up * .6, 6), ...arc(-u - r, u + r, r, -PI / 2, -PI * 2, 0), ...line(-u, u + r, -u, -u - r, 0, 0, 8).map(([x, y], i) => [x, y, mix(-up, up, i / 6)]), ...arc(-u - r, -u - r, r, 0, -PI * 1.5, 0), ...line(-u - r, -u, u + r, -u, 0, 0, 8).map(([x, y], i) => [x, y, mix(-up, up, i / 6)]), ...arc(u + r, -u - r, r, PI / 2, -PI, 0), ...line(u, -u - r, u, u + r, 0, 0, 8).map(([x, y], i) => [x, y, mix(-up, up, i / 6)]), ...arc(u + r, u + r, r, PI, -PI / 2, 0), ...line(u + r, u, -.2, u, -up, -up, 6), [-.2, u, -up]]));
    const vx = n ? W * .325 : W * .36, vh = u + r * 2 - .02, vw = u * 1.08, ve = .2;
    const vee = spread([[vx - vw, py + vh, 0], ...line(vx - vw, py + vh, vx - ve * .7, py - vh + ve * 1.5, 0, 0, 12), ...arc(vx, py - vh + ve * 1.35, ve * .75, PI * 1.1, PI * 1.9, 0, 8), ...line(vx + ve * .7, py - vh + ve * 1.5, vx + vw, py + vh, 0, 0, 12), [vx + vw, py + vh, 0]]);
    // A Mac drawn in one line, with the voice coiled up inside.
    const mx = n ? -W * .06 : -W * .235, my = n ? H * .165 : .1, mw = n ? W * .3 : min(1.75, W * .2), mh = mw * .64, mr = n ? .1 : .22, base = mw * 1.24, foot = my - mh - .3, exit = my + mh * .5;
    const mac = spread([[mx - base, foot, 0], ...line(mx - base, foot, mx + base - .11, foot, 0, 0, 14), ...arc(mx + base - .1, foot + .15, .15, -PI / 2, PI / 2, 0, 8), ...line(mx + base - .11, foot + .3, mx - mw + mr, my - mh, 0, 0, 14), ...arc(mx - mw + mr, my - mh + mr, mr, -PI / 2, -PI, 0, 7), ...line(mx - mw, my - mh + mr, mx - mw, my + mh - mr), ...arc(mx - mw + mr, my + mh - mr, mr, PI, PI / 2, 0, 7), ...line(mx - mw + mr, my + mh, mx + mw - mr, my + mh), ...arc(mx + mw - mr, my + mh - mr, mr, PI / 2, 0, 0, 7), ...arc(mx + mw + mr, exit + mr, mr, PI, PI * 1.5, 0, 7), ...line(mx + mw + mr, exit, out + .6, exit, 0, 0, 12), [out + .6, exit, 0]]);
    const turns = n ? 3.25 : 4.25, coil = spread(Array.from({length: 150}, (_, i) => { const a = i / 149 * turns * 2 * PI, q = mix(.06, mh * .8, i / 149); return [mx + q * cos(a), my + q * sin(a), .02]; }));
    spots.home = [mx - mw, foot]; spots.away = [n ? w : mx + base + .3, n ? my + mh : exit]; spots.coil = [mx, my];

        radii = n ? [.085, .062, .07, .085, .034, .085, .045] : [.125, .085, .1, .125, .05, .14, .066];
    shapes = [loosen(hero, radii[0]), keys, talk, loosen(mess, radii[3]), rows, [cmd, vee], [coil, mac]];
  }

  // ---------------------------------------------------------------- movement
  let talk = 0, holding = false, clock = 0, q = 0;
  const pressed = [false, false, false], down = [0, 0, 0], pointer = {x: 99, y: 99, sx: 99, sy: 99, on: 0, want: 0};
  const o = [0, 0, 0];
  // Point i of cord s in shape n, right now.
  function place(n, s, i, t) {
    const a = shapes[n][s], u = i / (M - 1); o[0] = a[i * 3]; o[1] = a[i * 3 + 1]; o[2] = a[i * 3 + 2];
    if (n === 0 || n === 3) {
      const inside = n === 0 ? smooth((u - .08) / .15) * smooth((.9 - u) / .15) : 1, slow = t * .6;
      // The same drift for both cords wherever they meet, so that they never cut into each other.
      const x = o[0], y = o[1]; o[0] += sin(y * 1.5 + slow) * .07 * inside; o[1] += cos(x * 1.4 + slow * 1.2) * .07 * inside; o[2] += sin(x * 1.1 + y - slow) * .09 * inside;
      if (talk > .01) { const e = loud(u * 60 + t * 14, 0) + loud(u * 60 + t * 14, 1); o[1] += sin(u * 210 - t * 22) * .13 * e * talk * smooth(u * 12); }
    } else if (n === 1) {
      for (let k = 0; k < 3; k++) if ((k === 2) === (s === 1)) {
        const [x, y, w, h] = spots.keys[k], dx = abs(o[0] - x) - w / 2, dy = abs(o[1] - y) - h / 2;
        if (dx < .02 && dy < .02) { const c = 1 - .09 * down[k]; o[0] = x + (o[0] - x) * c; o[1] = y + (o[1] - y) * c - .05 * down[k]; o[2] -= .35 * down[k]; break; }
      }
    } else if (n === 2) {
      const e = loud((o[0] / W + .5) * (narrow ? 30 : 62) + t * 9, s);
      o[1] += sin(o[0] * (narrow ? 17 : 11.5) - t * 5) * e * (narrow ? .42 : .8); o[2] += cos(o[0] * (narrow ? 17 : 11.5) - t * 5) * e * .25;
    } else if (n === 6 && s === 0) {
      const [x, y] = spots.coil, a = -t * .9, dx = o[0] - x, dy = o[1] - y, b = 1 + .05 * sin(t * 6) * loud(t * 9, 0); o[0] = x + (dx * cos(a) - dy * sin(a)) * b; o[1] = y + (dx * sin(a) + dy * cos(a)) * b;
    }
    const sink = SINK[n]; o[0] *= 1 - sink / 10; o[1] *= 1 - sink / 10; o[2] += sink;
    return o;
  }

  const hex = v => new THREE.Color(v), ORANGE = hex(0xff5c1c), WINE = hex(0x43061a), WHITE = hex(0xffffff), CREAM = hex(0xfff3ea);
  const RED = hex(0x8c0c2c), EMBER = hex(0xff5410);
  const ground = [ORANGE, ORANGE, ORANGE, ORANGE, WHITE, WHITE, WINE], ink = [WINE, WINE, WINE, WINE, WINE, WINE, CREAM];
  const dye = [[RED, RED, RED, RED, RED, RED, EMBER], [CREAM, CREAM, CREAM, CREAM, EMBER, EMBER, CREAM]];
  const back = new THREE.Color(), front = new THREE.Color(); scene.background = back;

  const make = (className, html) => { const el = document.createElement('span'); el.className = 'tag ' + className; el.innerHTML = html; view.append(el); return el; };
  const keyTags = [['⌥', 'option'], ['⇧', 'shift'], ['&nbsp;', 'space']].map(([a, b]) => make('key', b === 'space' ? `<small style="margin:0">${b}</small>` : `${a}<small>${b}</small>`));
  const tongueTags = [make('sleeve', 'Magyar'), make('sleeve light', 'English')];
  const rowTags = ['Write a short, polite email to a client.', 'We are a week behind.', 'The new deadline is January 12.', 'Do not mention the designer.'].map(text => make('line', text));
  const awayTag = make('dark', 'Text goes to Claude');
  const put = (el, x, y, show, shift = '', px = 0, py = 0) => { el.style.opacity = show; el.style.visibility = show > .01 ? 'visible' : 'hidden'; if (show > .01) el.style.transform = `translate(${(x / W + .5) * view.clientWidth + px}px,${(.5 - y / H) * view.clientHeight + py}px) ${shift}`; };

  function target() {
    const last = shapes.length - 1, x = clamp(-story.getBoundingClientRect().top / (story.offsetHeight - innerHeight)) * (last + .3), i = min(floor(x), last);
    return i >= last ? last : i + smooth((x - i - .3) / .7);
  }

  function draw(dt) {
    if (!calm) clock += dt;
    const t = clock, goal = target(), follow = (from, to, speed) => mix(to, from, Math.exp(-dt * speed));
    q = calm ? goal : follow(q, goal, 7); if (abs(goal - q) < .0004) q = goal;
    talk = follow(talk, holding ? 1 : 0, 9);
    const alone = !pressed.includes(true), beat = (t * .4) % 1;
    for (let i = 0; i < 3; i++) down[i] = follow(down[i], alone ? +(beat > .15 + i * .07 && beat < .75) : +pressed[i], 18);
    pointer.on = follow(pointer.on, pointer.want, 6);
    if (pointer.sx > 90) { pointer.sx = pointer.x; pointer.sy = pointer.y; }
    pointer.sx = follow(pointer.sx, pointer.x, 9); pointer.sy = follow(pointer.sy, pointer.y, 9);

    const n = min(floor(q), shapes.length - 1), m = min(n + 1, shapes.length - 1), f = q - n, radius = mix(radii[n], radii[m], ease(f));
    cords.forEach((cord, s) => {
      for (let i = 0; i < M; i++) {
        const a = place(n, s, i, t); let x = a[0], y = a[1], z = a[2];
        if (f > 0) {
          // The change runs along the cord from one end to the other, like a tug.
          const u = i / (M - 1), lag = s ? 1 - u : u, e = ease((f - lag * .38) / .62), b = place(m, s, i, t), whip = calm ? 0 : sin(PI * e);
          x = mix(x, b[0], e) + sin(u * 14 + t) * .28 * whip; y = mix(y, b[1], e) + cos(u * 11 + t * 1.2 + s * 2) * .34 * whip; z = mix(z, b[2], e) + (.9 + sin(u * 17 + s)) * .5 * whip;
        }
        if (pointer.on > .01) { const dx = x - pointer.sx, dy = y - pointer.sy, d = dx * dx + dy * dy, w = .34 * Math.exp(-d * 2.2) * pointer.on / sqrt(d + .08); x += dx * w; y += dy * w; z += w * .25; }
        cord.p[i * 3] = x; cord.p[i * 3 + 1] = y; cord.p[i * 3 + 2] = z;
      }
      skin(cord, radius);
      cord.mesh.material.color.lerpColors(dye[s][n], dye[s][m], smooth((f - .3) / .4));
    });
    const turn = smooth((f - .3) / .4);
    back.lerpColors(ground[n], ground[m], turn); front.lerpColors(ink[n], ink[m], turn); nav.style.color = '#' + front.getHexString();
    wall.material.opacity = mix([.42, .42, .42, .42, .2, .2, .75][n], [.42, .42, .42, .42, .2, .2, .75][m], turn); wall.material.color.set(n > 5 || (n === 5 && turn > .5) ? 0x14000a : 0x5a0620);
    renderer.render(scene, camera);

    steps.forEach((el, i) => {
      const d = q - i, show = 1 - smooth((abs(d) - .05) / .2);
      el.style.opacity = show; el.style.visibility = show > .001 ? 'visible' : 'hidden';
      if (!calm) [...el.children].forEach((child, j) => child.style.transform = `translateY(${-d * (150 + j * 130)}px)`);
    });
    const near = i => 1 - smooth((abs(q - i) - .03) / .12), unit = view.clientHeight / H;
    spots.keys.forEach(([x, y], i) => put(keyTags[i], x, y - .05 * down[i], near(1), `translate(-50%,-50%) scale(${1 - .09 * down[i]})`));
    spots.tongue.forEach(([x, y], i) => put(tongueTags[i], x, y, near(2), 'translateY(-50%)', parseFloat(getComputedStyle(nav).paddingLeft)));
    spots.rows.forEach(([x, y], i) => { rowTags[i].style.fontSize = max(17, min(spots.row * unit * .4, view.clientWidth * (narrow ? .046 : .0265))) + 'px'; put(rowTags[i], x, y, near(4), 'translateY(-100%)', 0, -radius * unit - spots.row * unit * .12); });
    put(awayTag, spots.away[0], spots.away[1], near(6), narrow ? 'translate(-100%,-100%)' : 'translateY(-100%)', narrow ? -18 : 0, -16);
  }

  // ---------------------------------------------------------------- input and loop
  function resize() {
    const w = view.clientWidth, h = view.clientHeight;
    renderer.setPixelRatio(min(devicePixelRatio, small ? 1.75 : 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); W = H * w / h; narrow = w <= 820;
    const c = sun.shadow.camera; c.left = -W * .6 - 1.6; c.right = W * .6 + 1.6; c.updateProjectionMatrix();
    build();
  }
  let width = 0;
  new ResizeObserver(() => { if (view.clientWidth !== width || !small) { width = view.clientWidth; resize(); } }).observe(view);
  resize(); q = target();

  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = view.getBoundingClientRect(); pointer.x = ((e.clientX - r.left) / r.width - .5) * W; pointer.y = (.5 - (e.clientY - r.top) / r.height) * H; pointer.want = 1; });
  document.addEventListener('pointerleave', () => pointer.want = 0);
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

  let before = performance.now(), seen = true;
  new IntersectionObserver(list => { seen = list.at(-1).isIntersecting; }).observe(view);
  renderer.setAnimationLoop(now => { const dt = min(.05, (now - before) / 1000); before = now; if (seen) draw(dt); });
  canvas.classList.add('on');
  canvas.addEventListener('webglcontextlost', flat);
}
