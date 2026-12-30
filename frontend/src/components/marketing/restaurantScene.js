// A tiny dependency-free WebGL renderer for the landing page restaurant scene.
const VS = `attribute vec3 p; attribute vec3 n; uniform mat4 vp; uniform mat4 m; uniform vec3 s; varying vec3 vN; varying vec3 vW;
void main(){ vec4 w = m * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(m) * (n / (s * s))); gl_Position = vp * w; }`;
const FS = `precision mediump float; uniform vec3 color; uniform float glow; uniform float alpha; uniform vec3 lamp; uniform float lampPow; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 N = normalize(vN);
  float sun = max(dot(N, normalize(vec3(-0.45, 0.85, 0.35))), 0.0);
  vec3 d = lamp - vW; float fall = lampPow / (1.0 + 0.35 * dot(d, d));
  vec3 c = color * (0.42 + 0.5 * sun) + color * vec3(1.0, 0.62, 0.3) * max(dot(N, normalize(d)), 0.0) * fall;
  c = mix(c, color, glow);
  float fog = smoothstep(9.0, 17.0, length(vW.xz));
  gl_FragColor = vec4(mix(c, vec3(0.094, 0.063, 0.051), fog), alpha);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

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
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

export const SPOTS = {
  table: [-1.7, 1.05, 1.0],
  kitchen: [2.0, 1.35, -1.9],
  cashier: [2.6, 1.15, 1.3],
};

function buildScene() {
  const list = [];
  const add = (mesh, pos, size, color, extra = {}) => list.push({ mesh, pos, size, color: hex(color), ...extra });
  const shadow = (x, z, w, d) => add('cyl', [x, 0.012, z], [w, 0.004, d], '#000000', { alpha: 0.28 });

  // wooden floor planks
  for (let i = -12; i <= 12; i += 1) add('box', [i * 0.8, -0.1, 0], [0.77, 0.2, 22], i % 3 === 0 ? '#4a2c1d' : i % 2 ? '#553322' : '#4f2f1f');

  const table = (x, z, cloth) => {
    shadow(x, z, 1.9, 1.9);
    add('cyl', [x, 0.34, z], [0.16, 0.68, 0.16], '#2b1a12');
    add('cyl', [x, 0.04, z], [0.62, 0.08, 0.62], '#2b1a12');
    add('cyl', [x, 0.72, z], [1.36, 0.1, 1.36], cloth);
    [[-1, 0], [1, 0]].forEach(([s]) => {
      add('box', [x + s * 0.95, 0.42, z], [0.46, 0.1, 0.5], '#c65a3a');
      add('box', [x + s * 1.16, 0.74, z], [0.08, 0.62, 0.5], '#c65a3a');
      add('box', [x + s * 0.95, 0.2, z], [0.34, 0.36, 0.38], '#3a2318');
    });
    [-0.3, 0.3].forEach((o) => {
      add('cyl', [x + o, 0.79, z + 0.12], [0.4, 0.04, 0.4], '#fffaf0');
      add('cyl', [x + o, 0.86, z - 0.32], [0.13, 0.17, 0.13], '#e9b44c');
    });
    add('cyl', [x, 0.86, z], [0.09, 0.18, 0.09], '#ffcf7a', { glow: 0.9 });
  };
  table(-1.7, 1.0, '#f3e7d3');
  table(-2.6, -1.7, '#e7d8c0');
  table(0.35, -0.55, '#efe1ca');
  table(0.2, 2.9, '#e7d8c0');

  // kitchen: back wall, counter, stove, pots, chef
  shadow(2.2, -2.2, 3.8, 2.2);
  add('box', [2.3, 1.0, -3.0], [3.6, 2.0, 0.16], '#7a3b2a');
  add('box', [2.3, 1.55, -2.86], [2.8, 0.07, 0.3], '#d9b08c');
  [1.2, 1.7, 2.2, 2.7, 3.3].forEach((x, i) => add('cyl', [x, 1.73, -2.86], [0.24, 0.28, 0.24], ['#e9b44c', '#7fb069', '#f3e7d3', '#d9534f', '#6fa8dc'][i]));
  add('box', [2.3, 0.45, -2.05], [3.2, 0.9, 0.8], '#cfd5da');
  add('box', [2.3, 0.93, -2.05], [3.3, 0.08, 0.9], '#8f99a3');
  [1.45, 2.3].forEach((x) => {
    add('cyl', [x, 0.99, -2.05], [0.5, 0.04, 0.5], '#ff7a2f', { glow: 1, flame: true });
    add('cyl', [x, 1.16, -2.05], [0.56, 0.3, 0.56], '#3d434b');
    add('cyl', [x, 1.33, -2.05], [0.6, 0.05, 0.6], '#aab2bb');
  });
  add('cyl', [3.35, 0.92, -2.55], [0.5, 1.2, 0.5], '#f6f4ef');
  add('cyl', [3.35, 1.68, -2.55], [0.34, 0.34, 0.34], '#d99a73');
  add('cyl', [3.35, 1.98, -2.55], [0.38, 0.28, 0.38], '#ffffff');

  // cashier counter with screen
  shadow(2.6, 1.3, 2.3, 1.5);
  add('box', [2.6, 0.45, 1.3], [1.9, 0.9, 0.8], '#1f6f54');
  add('box', [2.6, 0.94, 1.3], [2.0, 0.08, 0.9], '#e7c79a');
  add('box', [2.35, 1.06, 1.25], [0.14, 0.18, 0.1], '#20242a');
  add('box', [2.35, 1.38, 1.25], [0.86, 0.54, 0.07], '#20242a');
  add('box', [2.35, 1.38, 1.29], [0.76, 0.44, 0.02], '#9be7c4', { glow: 0.85, screen: true });
  add('box', [3.2, 1.05, 1.35], [0.34, 0.14, 0.44], '#f3e7d3');

  // plants and hanging lamps
  [[-4.3, 0.4], [4.4, -0.4], [-0.6, -3.1]].forEach(([x, z]) => {
    shadow(x, z, 0.9, 0.9);
    add('cyl', [x, 0.28, z], [0.5, 0.56, 0.5], '#b5653f');
    add('cyl', [x, 0.78, z], [0.82, 0.46, 0.82], '#4f8a54');
    add('cyl', [x, 1.14, z], [0.54, 0.34, 0.54], '#66a35f');
  });
  [[-1.7, 1.0], [0.35, -0.55]].forEach(([x, z]) => {
    add('box', [x, 3.55, z], [0.02, 1.6, 0.02], '#1a110d');
    add('cyl', [x, 2.72, z], [0.5, 0.2, 0.5], '#d99a3d');
    add('cyl', [x, 2.6, z], [0.3, 0.05, 0.3], '#fff0c2', { glow: 1 });
  });
  return list;
}

// Returns null when WebGL is unavailable so the caller can keep its plain background.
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
  ['vp', 'm', 's', 'color', 'glow', 'alpha', 'lamp', 'lampPow'].forEach((u) => { loc[u] = gl.getUniformLocation(prog, u); });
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
    // time in seconds; pointer is -1..1; order is { from, to, t, kind } or null
    render({ time, pointer, order, cooking }) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      if (!W || !H) return null;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.094, 0.063, 0.051, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Wide screens keep the room on the right of the copy; phones keep it below.
      const wide = W >= 900;
      const aspect = W / H;
      const offX = wide ? 0.4 : 0;
      const offY = wide ? -0.06 : -0.56;
      const halfW = wide ? 9.4 : 8.6;
      const dist = 11.5;
      const tan = Math.max(wide ? 0.34 : 0.4, halfW / 2 / dist / aspect);
      const f = 1 / tan;
      const proj = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -offX, -offY, -1.04, -1, 0, 0, -2.04, 0]);
      const yaw = 0.3 + pointer[0] * 0.12 + Math.sin(time * 0.18) * 0.05;
      const eye = [Math.sin(yaw) * dist * 0.8, dist * 0.6 - pointer[1] * 0.5, Math.cos(yaw) * dist * 0.8];
      vp = mul(proj, lookAt(eye, [0.2, 0.55, -0.2]));
      gl.uniformMatrix4fv(loc.vp, false, vp);
      gl.uniform3f(loc.lamp, -0.8, 2.6, 0.4);
      gl.uniform1f(loc.lampPow, 1.5);
      bound = '';

      const see = [];
      scene.forEach((o) => {
        if (o.alpha !== undefined) { see.push(o); return; }
        if (o.flame) draw({ ...o, size: [o.size[0] * (cooking ? 1.25 + Math.sin(time * 18) * 0.12 : 0.9), o.size[1], o.size[2] * (cooking ? 1.25 : 0.9)] });
        else draw(o);
      });
      if (cooking) {
        [1.45, 2.3].forEach((x, k) => {
          for (let i = 0; i < 4; i += 1) {
            const t = (time * 0.7 + i / 4 + k * 0.13) % 1;
            see.push({ mesh: 'cyl', pos: [x + Math.sin(t * 6 + i) * 0.12, 1.45 + t * 1.1, -2.05], size: [0.12 + t * 0.2, 0.1 + t * 0.12, 0.12 + t * 0.2], color: [1, 0.95, 0.88], glow: 1, alpha: 0.45 * (1 - t) });
          }
        });
      }
      if (order) {
        const a = SPOTS[order.from];
        const b = SPOTS[order.to];
        const t = order.t * order.t * (3 - 2 * order.t);
        const pos = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(Math.PI * t) * 1.5, a[2] + (b[2] - a[2]) * t];
        if (order.kind === 'plate') {
          draw({ mesh: 'cyl', pos, size: [0.62, 0.07, 0.62], color: hex('#ffffff'), glow: 0.6 });
          draw({ mesh: 'cyl', pos: [pos[0], pos[1] + 0.14, pos[2]], size: [0.36, 0.22, 0.36], color: hex('#f08a3c'), glow: 0.4 });
        } else {
          draw({ mesh: 'box', pos, size: [0.42, 0.56, 0.05], color: hex(order.kind === 'bill' ? '#9be7c4' : '#fff6dd'), glow: 0.9 });
          draw({ mesh: 'box', pos: [pos[0], pos[1] + 0.1, pos[2] + 0.04], size: [0.28, 0.05, 0.02], color: hex('#c65a3a'), glow: 1 });
          draw({ mesh: 'box', pos: [pos[0], pos[1] - 0.04, pos[2] + 0.04], size: [0.28, 0.05, 0.02], color: hex('#7a6a58'), glow: 1 });
        }
      }
      gl.depthMask(false);
      see.forEach(draw);
      gl.depthMask(true);

      // Screen positions (CSS px) for the HTML labels.
      const project = ([x, y, z]) => {
        const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
        return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw + 1) * 0.5 * W, (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw) * 0.5 * H];
      };
      return {
        table: project([-1.7, 1.55, 1.0]),
        kitchen: project([2.0, 2.35, -2.4]),
        cashier: project([2.7, 1.95, 1.3]),
      };
    },
    // Keeps the context: React may mount the same canvas again.
    dispose() {
      Object.values(meshes).forEach((m) => gl.deleteBuffer(m.buf));
      gl.deleteProgram(prog);
    },
  };
}
