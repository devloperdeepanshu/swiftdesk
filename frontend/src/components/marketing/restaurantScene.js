// Architectural studio-lit WebGL renderer for the SwiftDesk landing page 3D café scene.
// Matches SwiftDesk's calm white (#F8FAFC), deep navy (#0B1426), SwiftDesk blue (#1A44C2 / #2563EB) & emerald (#10B981) brand.
const VS = `attribute vec3 p; attribute vec3 n; uniform mat4 vp; uniform mat4 m; uniform vec3 s; varying vec3 vN; varying vec3 vW;
void main(){ vec4 w = m * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(m) * (n / (s * s))); gl_Position = vp * w; }`;

const FS = `precision mediump float;
uniform vec3 color;
uniform float glow;
uniform float alpha;
uniform vec3 lamp;
uniform float lampPow;
uniform vec3 fogColor;
varying vec3 vN;
varying vec3 vW;
void main(){
  vec3 N = normalize(vN);
  // Calm studio key light (front-top-left) + cool sky / warm floor hemisphere fill
  float key = max(dot(N, normalize(vec3(-0.42, 0.86, 0.42))), 0.0);
  float fill = max(dot(N, normalize(vec3(0.65, 0.45, -0.55))), 0.0);
  float hemi = 0.5 + 0.5 * N.y;
  vec3 amb = mix(vec3(0.76, 0.78, 0.82), vec3(0.92, 0.95, 1.0), hemi);
  vec3 d = lamp - vW;
  float fall = lampPow / (1.0 + 0.28 * dot(d, d));
  float lampHit = max(dot(N, normalize(d)), 0.0) * fall;
  vec3 lit = color * (0.52 * amb + 0.48 * key + 0.16 * fill) + color * vec3(0.72, 0.86, 1.0) * lampHit;
  vec3 c = mix(lit, color, glow);
  float fog = smoothstep(9.5, 17.5, length(vW.xz));
  gl_FragColor = vec4(mix(c, fogColor, fog), alpha);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const FOG = hex('#eef3fa');

function box() {
  const v = [];
  [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([a, b, c]) => {
    [-1, 1].forEach((s) => {
      const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
      quad.forEach(([x, y]) => {
        const p = [0, 0, 0];
        const n = [0, 0, 0];
        p[a] = s * 0.5; p[b] = x * 0.5; p[c] = y * 0.5; n[a] = s;
        v.push(...p, ...n);
      });
    });
  });
  return v;
}

function cylinder(seg = 28) {
  const v = [];
  for (let i = 0; i < seg; i += 1) {
    const a = (i / seg) * Math.PI * 2;
    const b = ((i + 1) / seg) * Math.PI * 2;
    const A = [Math.cos(a) * 0.5, Math.sin(a) * 0.5];
    const B = [Math.cos(b) * 0.5, Math.sin(b) * 0.5];
    const side = (P, y) => v.push(P[0], y, P[1], P[0] * 2, 0, P[1] * 2);
    side(A, -0.5); side(B, -0.5); side(B, 0.5); side(A, -0.5); side(B, 0.5); side(A, 0.5);
    [0.5, -0.5].forEach((y) => {
      const n = y > 0 ? 1 : -1;
      v.push(0, y, 0, 0, n, 0, A[0], y, A[1], 0, n, 0, B[0], y, B[1], 0, n, 0);
    });
  }
  return v;
}

const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function lookAt(eye, at) {
  const z = norm(sub(eye, at));
  const x = norm(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]);
}

export const SPOTS = {
  table: [-1.7, 1.08, 1.0],
  kitchen: [2.0, 1.42, -1.9],
  cashier: [2.6, 1.22, 1.3],
};

function buildScene() {
  const list = [];
  const add = (mesh, pos, size, color, extra = {}) => list.push({ mesh, pos, size, color: hex(color), ...extra });
  const shadow = (x, z, w, d) => add('cyl', [x, 0.012, z], [w, 0.004, d], '#0b1426', { alpha: 0.14 });

  // Soft calm architectural limestone tile floor
  for (let gx = -8; gx <= 8; gx += 1) {
    for (let gz = -7; gz <= 7; gz += 1) {
      const alt = (gx + gz) % 2 === 0;
      add('box', [gx * 1.15, -0.1, gz * 1.15], [1.11, 0.2, 1.11], alt ? '#f8fafc' : '#edf2f8');
    }
  }

  // Modern minimalist dining tables (pure white tops, navy bases, SwiftDesk blue chairs)
  const table = (x, z, isHeroTable = false) => {
    shadow(x, z, 2.0, 2.0);
    add('cyl', [x, 0.34, z], [0.14, 0.68, 0.14], '#1e293b');
    add('cyl', [x, 0.04, z], [0.64, 0.07, 0.64], '#0f172a');
    // White ceramic tabletop with subtle navy rim
    add('cyl', [x, 0.70, z], [1.4, 0.05, 1.4], '#cbd5e1');
    add('cyl', [x, 0.74, z], [1.36, 0.06, 1.36], '#ffffff');

    // Chairs — Table 4 highlighted with crisp SwiftDesk Blue (#2563eb)
    const seatColor = isHeroTable ? '#2563eb' : '#3b82f6';
    [[-1, 0], [1, 0]].forEach(([s]) => {
      add('box', [x + s * 0.96, 0.42, z], [0.46, 0.09, 0.48], seatColor);
      add('box', [x + s * 1.16, 0.72, z], [0.08, 0.58, 0.48], isHeroTable ? '#1a44c2' : '#2563eb');
      add('box', [x + s * 0.96, 0.2, z], [0.34, 0.36, 0.36], '#1e293b');
    });

    // Plates & tiny glasses
    [-0.3, 0.3].forEach((o) => {
      add('cyl', [x + o, 0.79, z + 0.12], [0.36, 0.035, 0.36], '#e2e8f0');
      add('cyl', [x + o, 0.86, z - 0.3], [0.12, 0.15, 0.12], '#bae6fd', { alpha: 0.78 });
    });

    // Hero Table 4 gets a crisp QR standee with glowing blue top
    if (isHeroTable) {
      add('box', [x, 0.80, z - 0.02], [0.22, 0.04, 0.16], '#0b1426');
      add('box', [x, 0.94, z - 0.02], [0.2, 0.26, 0.03], '#ffffff', { glow: 0.35 });
      add('box', [x, 0.98, z + 0.00], [0.13, 0.13, 0.02], '#0b1426', { glow: 0.1 });
      add('box', [x, 1.07, z - 0.02], [0.2, 0.035, 0.035], '#1a44c2', { glow: 0.65 });
    } else {
      // Subtle glowing tabletop lamp
      add('cyl', [x, 0.85, z], [0.09, 0.16, 0.09], '#fde68a', { glow: 0.75 });
    }
  };
  table(-1.7, 1.0, true);
  table(-2.6, -1.7, false);
  table(0.35, -0.55, false);
  table(0.2, 2.9, false);

  // Kitchen station: crisp architectural navy back wall + glowing KDS monitor + stainless counter
  shadow(2.2, -2.2, 3.9, 2.3);
  add('box', [2.3, 1.05, -3.0], [3.6, 2.1, 0.16], '#0b1426');
  // Subtle brand blue top accent strip on kitchen wall
  add('box', [2.3, 2.11, -2.99], [3.62, 0.06, 0.18], '#2563eb', { glow: 0.7 });
  // Wall-mounted glowing KDS screen
  add('box', [2.25, 1.62, -2.88], [1.45, 0.68, 0.06], '#1e293b');
  add('box', [2.25, 1.62, -2.84], [1.33, 0.56, 0.02], '#38bdf8', { glow: 0.68, screen: true });
  // Clean shelf + accent canisters
  add('box', [1.15, 1.48, -2.86], [0.9, 0.06, 0.24], '#e2e8f0');
  [0.9, 1.15, 1.4].forEach((x, i) => add('cyl', [x, 1.64, -2.86], [0.18, 0.24, 0.18], ['#3b82f6', '#10b981', '#cbd5e1'][i]));

  // White & brushed-steel kitchen prep counter
  add('box', [2.3, 0.45, -2.05], [3.2, 0.9, 0.8], '#e2e8f0');
  add('box', [2.3, 0.93, -2.05], [3.3, 0.08, 0.92], '#ffffff');
  [1.45, 2.3].forEach((x) => {
    add('cyl', [x, 0.99, -2.05], [0.46, 0.04, 0.46], '#f59e0b', { glow: 0.95, flame: true });
    add('cyl', [x, 1.16, -2.05], [0.54, 0.3, 0.54], '#334155');
    add('cyl', [x, 1.33, -2.05], [0.58, 0.05, 0.58], '#cbd5e1');
  });

  // Minimalist Chef figure (crisp white tunic & toque)
  add('cyl', [3.35, 0.9, -2.55], [0.48, 1.18, 0.48], '#f8fafc');
  add('cyl', [3.35, 1.66, -2.55], [0.33, 0.33, 0.33], '#e5b896');
  add('cyl', [3.35, 1.98, -2.55], [0.36, 0.28, 0.36], '#ffffff');

  // Cashier & Thermal Printer counter: deep navy base + SwiftDesk blue trim + crisp emerald-lit POS
  shadow(2.6, 1.3, 2.35, 1.5);
  add('box', [2.6, 0.45, 1.3], [1.95, 0.9, 0.82], '#0b1426');
  add('box', [2.6, 0.84, 1.72], [1.96, 0.08, 0.03], '#2563eb', { glow: 0.72 });
  add('box', [2.6, 0.94, 1.3], [2.04, 0.08, 0.92], '#ffffff');
  // Sleek POS monitor
  add('box', [2.35, 1.06, 1.25], [0.14, 0.18, 0.1], '#1e293b');
  add('box', [2.35, 1.38, 1.25], [0.88, 0.54, 0.06], '#0f172a');
  add('box', [2.35, 1.38, 1.29], [0.78, 0.44, 0.02], '#6ee7b7', { glow: 0.72, screen: true });
  // Compact white/navy thermal printer
  add('box', [3.2, 1.06, 1.34], [0.32, 0.16, 0.38], '#f8fafc');
  add('box', [3.2, 1.16, 1.34], [0.22, 0.08, 0.06], '#ffffff', { glow: 0.3 });

  // Sculptural white planters & emerald greenery
  [[-4.3, 0.4], [4.4, -0.4], [-0.55, -3.1]].forEach(([x, z]) => {
    shadow(x, z, 0.95, 0.95);
    add('cyl', [x, 0.28, z], [0.5, 0.56, 0.5], '#e2e8f0');
    add('cyl', [x, 0.78, z], [0.82, 0.44, 0.82], '#059669');
    add('cyl', [x, 1.14, z], [0.54, 0.34, 0.54], '#10b981');
  });

  // Minimalist matte navy pendant lights
  [[-1.7, 1.0], [0.35, -0.55]].forEach(([x, z]) => {
    add('box', [x, 3.55, z], [0.025, 1.5, 0.025], '#64748b');
    add('cyl', [x, 2.75, z], [0.54, 0.18, 0.54], '#0f172a');
    add('cyl', [x, 2.64, z], [0.36, 0.04, 0.36], '#e0f2fe', { glow: 0.95 });
  });

  return list;
}

export function createRestaurantScene(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const meshes = {};
  Object.entries({ box: box(), cyl: cylinder() }).forEach(([k, data]) => {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    meshes[k] = { buf, count: data.length / 6 };
  });
  const loc = {
    p: gl.getAttribLocation(prog, 'p'),
    n: gl.getAttribLocation(prog, 'n'),
  };
  ['vp', 'm', 's', 'color', 'glow', 'alpha', 'lamp', 'lampPow', 'fogColor'].forEach((u) => {
    loc[u] = gl.getUniformLocation(prog, u);
  });
  gl.enableVertexAttribArray(loc.p);
  gl.enableVertexAttribArray(loc.n);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const scene = buildScene();
  let vp = new Float32Array(16);
  let bound = '';

  const draw = (o) => {
    const mesh = meshes[o.mesh];
    if (bound !== o.mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, 24, 12);
      bound = o.mesh;
    }
    const [w, h, d] = o.size;
    const [x, y, z] = o.pos;
    gl.uniformMatrix4fv(loc.m, false, new Float32Array([w, 0, 0, 0, 0, h, 0, 0, 0, 0, d, 0, x, y, z, 1]));
    gl.uniform3f(loc.s, w, h, d);
    gl.uniform3fv(loc.color, o.color);
    gl.uniform1f(loc.glow, o.glow || 0);
    gl.uniform1f(loc.alpha, o.alpha === undefined ? 1 : o.alpha);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };

  return {
    render({ time, pointer, order, cooking }) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      if (!W || !H) return null;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(FOG[0], FOG[1], FOG[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const wide = W >= 900;
      const aspect = W / H;
      const offX = wide ? 0.36 : 0;
      const offY = wide ? -0.05 : -0.54;
      const halfW = wide ? 9.2 : 8.5;
      const dist = 11.4;
      const tan = Math.max(wide ? 0.34 : 0.4, halfW / 2 / dist / aspect);
      const f = 1 / tan;
      const proj = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -offX, -offY, -1.04, -1, 0, 0, -2.04, 0]);
      const yaw = 0.28 + pointer[0] * 0.1 + Math.sin(time * 0.22) * 0.035;
      const eye = [Math.sin(yaw) * dist * 0.8, dist * 0.62 - pointer[1] * 0.45, Math.cos(yaw) * dist * 0.8];
      vp = mul(proj, lookAt(eye, [0.25, 0.55, -0.2]));

      gl.uniformMatrix4fv(loc.vp, false, vp);
      gl.uniform3f(loc.lamp, -0.6, 3.0, 0.6);
      gl.uniform1f(loc.lampPow, 0.9);
      gl.uniform3fv(loc.fogColor, FOG);
      bound = '';

      const see = [];
      scene.forEach((o) => {
        if (o.alpha !== undefined) { see.push(o); return; }
        if (o.flame) {
          draw({
            ...o,
            size: [
              o.size[0] * (cooking ? 1.25 + Math.sin(time * 18) * 0.1 : 0.82),
              o.size[1],
              o.size[2] * (cooking ? 1.25 : 0.82),
            ],
          });
        } else {
          draw(o);
        }
      });

      // Soft white cooking steam wisps
      if (cooking) {
        [1.45, 2.3].forEach((x, k) => {
          for (let i = 0; i < 4; i += 1) {
            const t = (time * 0.72 + i / 4 + k * 0.14) % 1;
            see.push({
              mesh: 'cyl',
              pos: [x + Math.sin(t * 6 + i) * 0.12, 1.48 + t * 1.15, -2.05],
              size: [0.12 + t * 0.22, 0.1 + t * 0.12, 0.12 + t * 0.22],
              color: [0.95, 0.97, 1.0],
              glow: 0.9,
              alpha: 0.55 * (1 - t),
            });
          }
        });
      }

      // Brand-colored flying order ticket / dish / paid bill
      if (order) {
        const a = SPOTS[order.from];
        const b = SPOTS[order.to];
        const t = order.t * order.t * (3 - 2 * order.t);
        const pos = [
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t + Math.sin(Math.PI * t) * 1.55,
          a[2] + (b[2] - a[2]) * t,
        ];
        if (order.kind === 'plate') {
          draw({ mesh: 'cyl', pos, size: [0.64, 0.06, 0.64], color: hex('#ffffff'), glow: 0.5 });
          draw({ mesh: 'cyl', pos: [pos[0], pos[1] + 0.13, pos[2]], size: [0.38, 0.2, 0.38], color: hex('#f59e0b'), glow: 0.35 });
        } else if (order.kind === 'bill') {
          draw({ mesh: 'box', pos, size: [0.44, 0.58, 0.05], color: hex('#ecfdf5'), glow: 0.85 });
          draw({ mesh: 'box', pos: [pos[0], pos[1] + 0.16, pos[2] + 0.035], size: [0.32, 0.08, 0.02], color: hex('#059669'), glow: 0.9 });
          draw({ mesh: 'box', pos: [pos[0], pos[1] - 0.02, pos[2] + 0.035], size: [0.28, 0.05, 0.02], color: hex('#10b981'), glow: 0.8 });
        } else {
          // Table 4 -> Kitchen order ticket in crisp white + SwiftDesk Blue header
          draw({ mesh: 'box', pos, size: [0.44, 0.58, 0.05], color: hex('#ffffff'), glow: 0.85 });
          draw({ mesh: 'box', pos: [pos[0], pos[1] + 0.16, pos[2] + 0.035], size: [0.32, 0.08, 0.02], color: hex('#1a44c2'), glow: 0.9 });
          draw({ mesh: 'box', pos: [pos[0], pos[1] - 0.02, pos[2] + 0.035], size: [0.28, 0.05, 0.02], color: hex('#64748b'), glow: 0.8 });
        }
      }

      gl.depthMask(false);
      see.forEach(draw);
      gl.depthMask(true);

      const project = ([x, y, z]) => {
        const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
        return [
          ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw + 1) * 0.5 * W,
          (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw) * 0.5 * H,
        ];
      };
      return {
        table: project([-1.7, 1.55, 1.0]),
        kitchen: project([2.0, 2.38, -2.4]),
        cashier: project([2.7, 1.98, 1.3]),
      };
    },
    dispose() {
      Object.values(meshes).forEach((m) => gl.deleteBuffer(m.buf));
      gl.deleteProgram(prog);
    },
  };
}
