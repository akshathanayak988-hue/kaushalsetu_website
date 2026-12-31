import { useEffect, useRef } from 'react';

/**
 * Fine-grain particle scene (raw WebGL, no 3D library): gold, ice-blue and white grains that drift in slow
 * streams, part around the cursor or finger and drift back. `mode` can gather grains into a bridge ("bridge")
 * or zoom through them ("fly"). Does nothing under reduced-motion or when WebGL is missing.
 */
export type FieldMode = 'ambient' | 'bridge' | 'fly';
interface Props {
  className?: string;
  mode?: FieldMode;
  /** 0..1 brightness */
  dim?: number;
}

const VS = `
attribute vec2 p; attribute vec4 c; attribute float s;
uniform vec2 res; varying vec4 vc; varying float sz;
void main(){ vec2 z = p / res * 2.0 - 1.0; gl_Position = vec4(z.x, -z.y, 0.0, 1.0); gl_PointSize = max(s, 0.001); sz = s; vc = c; }`;
const FS = (dpr: number) => `
precision mediump float; varying vec4 vc; varying float sz;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float core = smoothstep(1.0, 0.25, d);
  float halo = exp(-d * d * 4.0) * step(${(3 * dpr).toFixed(1)}, sz) * 0.55;
  float a = (core * core + halo) * vc.a; gl_FragColor = vec4(vc.rgb * a, a * 0.6); }`;

const BLUE = [0.5, 0.74, 1], GOLD = [0.95, 0.82, 0.42], WHT = [0.95, 0.98, 1], TEAL = [0.45, 0.85, 0.85];
const mixc = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;

export default function ParticleField({ className = '', mode = 'ambient', dim = 1 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const dimRef = useRef(dim);
  modeRef.current = mode;
  dimRef.current = dim;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS(dpr)));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const posBuf = gl.createBuffer(), colBuf = gl.createBuffer(), sizeBuf = gl.createBuffer();
    const locP = gl.getAttribLocation(prog, 'p'), locC = gl.getAttribLocation(prog, 'c'), locS = gl.getAttribLocation(prog, 's');
    const locRes = gl.getUniformLocation(prog, 'res');

    let W = 1, H = 1, N = 0;
    let u: Float32Array, band: Float32Array, yoff: Float32Array, hx: Float32Array, hy: Float32Array, bx: Float32Array, by: Float32Array,
      isB: Float32Array, ph: Float32Array, sp: Float32Array, dxp: Float32Array, dyp: Float32Array, dvx: Float32Array, dvy: Float32Array,
      sx0: Float32Array, sy0: Float32Array, base: Float32Array, col: Float32Array, pos: Float32Array, siz: Float32Array;

    function setup() {
      const r = canvas!.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas!.width = Math.round(W * dpr); canvas!.height = Math.round(H * dpr);
      gl!.viewport(0, 0, canvas!.width, canvas!.height);
      const small = W < 700;
      N = small ? 2000 : 4800;
      const f = () => new Float32Array(N);
      u = f(); band = f(); yoff = f(); hx = f(); hy = f(); bx = f(); by = f(); isB = f(); ph = f(); sp = f(); dxp = f(); dyp = f(); dvx = f(); dvy = f();
      sx0 = f(); sy0 = f(); base = f(); col = new Float32Array(N * 4); pos = new Float32Array(N * 2); siz = f();
      const span = Math.min(W * 0.8, 900), rise = span * 0.24, baseY = H * 0.8;
      for (let i = 0; i < N; i++) {
        ph[i] = Math.random() * 6.283; sp[i] = 0.5 + Math.random() * 1.2; u[i] = Math.random();
        if (Math.random() < 0.7) { band[i] = Math.floor(Math.random() * 3); yoff[i] = gauss() * H * (band[i] === 1 ? 0.07 : 0.045); }
        else { band[i] = -1; hx[i] = Math.random() * W; hy[i] = Math.random() * H; }
        isB[i] = Math.random() < 0.16 ? 1 : 0;
        if (isB[i]) {
          const t = Math.random();
          if (Math.random() < 0.62) { bx[i] = W / 2 + (t - 0.5) * span; by[i] = baseY - Math.sin(Math.PI * t) * rise + gauss() * 1.5; }
          else if (Math.random() < 0.5) { bx[i] = W / 2 + (t - 0.5) * span; by[i] = baseY + gauss() * 1.5; }
          else { const k = Math.round((t - 0.5) * 8) / 8; bx[i] = W / 2 + k * span + gauss(); by[i] = baseY - rise * Math.sin(Math.PI * (k + 0.5)) * Math.random(); }
        }
        let c = band[i] >= 0 ? mixc(BLUE, GOLD, Math.min(1, Math.max(0, u[i] + gauss() * 0.25))) : (Math.random() < 0.5 ? WHT : mixc(TEAL, BLUE, Math.random()));
        if (band[i] === 0) c = mixc(c, WHT, 0.25);
        col.set([c[0], c[1], c[2], 1], i * 4);
        base[i] = (Math.random() < 0.06 ? 3 + Math.random() * 3 : 1.1 + Math.pow(Math.random(), 3) * 2.4) * dpr;
        sx0[i] = (Math.random() - 0.5) * W * 2.4 + W / 2; sy0[i] = (Math.random() - 0.5) * H * 2.4 + H / 2;
      }
    }
    setup();

    const ptr = { x: -9999, y: -9999, px: 0, py: 0, vx: 0, vy: 0, on: false, nx: 0, ny: 0 };
    function mv(e: PointerEvent) {
      const r = canvas!.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (!ptr.on) { ptr.px = x; ptr.py = y; }
      ptr.x = x; ptr.y = y; ptr.on = true; ptr.nx = x / W - 0.5; ptr.ny = y / H - 0.5;
    }
    const off = () => { ptr.on = false; };
    window.addEventListener('pointermove', mv, { passive: true });
    window.addEventListener('pointerdown', mv, { passive: true });
    window.addEventListener('pointerup', off, { passive: true });
    window.addEventListener('pointercancel', off, { passive: true });
    document.addEventListener('pointerleave', off);
    const ro = new ResizeObserver(setup);
    ro.observe(canvas);

    let raf = 0, last = performance.now(), t = 0, appear = 0, bridge = 0, zoom = 1, zoomV = 0, camX = 0, camY = 0, dim = dimRef.current, visible = true;
    const onVis = () => { visible = !document.hidden; if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    document.addEventListener('visibilitychange', onVis);

    function frame(now: number) {
      if (!visible) return;
      const dt = Math.min(0.04, (now - last) / 1000); last = now; t += dt;
      const m = modeRef.current, fly = m === 'fly';
      appear = Math.min(1, appear + dt / 2.2); const g = 1 - Math.pow(1 - appear, 3);
      bridge += ((m === 'bridge' || fly ? 1 : 0) - bridge) * Math.min(1, dt * 1.6);
      dim += (dimRef.current - dim) * Math.min(1, dt * 2);
      if (fly) { zoomV += dt * 5; zoom += zoomV * dt * 1.2; } else if (zoom > 1) { zoom = Math.max(1, zoom - dt * 4); zoomV = 0; }
      camX += (ptr.nx * 30 - camX) * Math.min(1, dt * 2.5); camY += (ptr.ny * 20 - camY) * Math.min(1, dt * 2.5);
      if (ptr.on) { ptr.vx += ((ptr.x - ptr.px) / Math.max(dt, 0.001) - ptr.vx) * Math.min(1, dt * 10); ptr.vy += ((ptr.y - ptr.py) / Math.max(dt, 0.001) - ptr.vy) * Math.min(1, dt * 10); }
      else { ptr.vx *= 0.9; ptr.vy *= 0.9; }
      ptr.px = ptr.x; ptr.py = ptr.y;
      const R = Math.max(130, Math.min(220, W * 0.17)), cx = W / 2, cy = H / 2, damp = Math.pow(0.06, dt);
      for (let i = 0; i < N; i++) {
        let X: number, Y: number;
        if (band[i] >= 0) {
          const flow = (((u[i] + t * 0.012 * sp[i]) % 1) + 1) % 1; X = flow * (W * 1.3) - W * 0.15;
          const cyb = H * (0.26 + 0.24 * band[i]);
          Y = cyb + yoff[i] + Math.sin(X * 0.0035 + t * 0.35 + band[i] * 2) * H * 0.05 + Math.sin(X * 0.011 - t * 0.5 + ph[i] * 0.2) * H * 0.012;
        } else { X = hx[i] + Math.sin(t * 0.2 * sp[i] + ph[i]) * 22; Y = hy[i] + Math.cos(t * 0.17 * sp[i] + ph[i] * 1.7) * 18; }
        if (isB[i]) { X += (bx[i] - X) * bridge; Y += (by[i] - Y) * bridge; }
        X = sx0[i] + (X - sx0[i]) * g; Y = sy0[i] + (Y - sy0[i]) * g;
        const par = 0.4 + base[i] / (6 * dpr); X -= camX * par; Y -= camY * par;
        if (ptr.on && !fly) {
          const ex = X + dxp[i] - ptr.x, ey = Y + dyp[i] - ptr.y, d2 = ex * ex + ey * ey;
          if (d2 < R * R) {
            const dd = Math.sqrt(d2) + 0.01, f = 1 - dd / R, f2 = f * f * (3 - 2 * f);
            dvx[i] += (ex / dd * f2 * 2600 - ey / dd * f2 * 900 + ptr.vx * f2 * 0.9) * dt;
            dvy[i] += (ey / dd * f2 * 2600 + ex / dd * f2 * 900 + ptr.vy * f2 * 0.9) * dt;
          }
        }
        dvx[i] += -dxp[i] * 2.4 * dt; dvy[i] += -dyp[i] * 2.4 * dt; dvx[i] *= damp; dvy[i] *= damp; dxp[i] += dvx[i] * dt; dyp[i] += dvy[i] * dt;
        let px = X + dxp[i], py = Y + dyp[i];
        if (zoom > 1) { px = cx + (px - cx) * zoom; py = cy + (py - cy) * zoom; }
        pos[i * 2] = px; pos[i * 2 + 1] = py;
        const tw = 0.62 + 0.38 * Math.sin(t * sp[i] * 1.6 + ph[i]);
        const near = ptr.on ? Math.max(0, 1 - Math.hypot(px - ptr.x, py - ptr.y) / (R * 1.4)) : 0;
        col[i * 4 + 3] = Math.min(1, tw * dim * (1 + near * 0.9)) * (fly ? Math.max(0, 1 - (zoom - 1) / 1.6) : 1);
        siz[i] = base[i] * (isB[i] && bridge > 0.5 ? 1.5 : 1) * (zoom > 1 ? 1 + (zoom - 1) * 0.6 : 1) * (1 + near * 0.35);
      }
      gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.uniform2f(locRes, W, H);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, posBuf); gl!.bufferData(gl!.ARRAY_BUFFER, pos, gl!.DYNAMIC_DRAW); gl!.enableVertexAttribArray(locP); gl!.vertexAttribPointer(locP, 2, gl!.FLOAT, false, 0, 0);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, colBuf); gl!.bufferData(gl!.ARRAY_BUFFER, col, gl!.DYNAMIC_DRAW); gl!.enableVertexAttribArray(locC); gl!.vertexAttribPointer(locC, 4, gl!.FLOAT, false, 0, 0);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, sizeBuf); gl!.bufferData(gl!.ARRAY_BUFFER, siz, gl!.DYNAMIC_DRAW); gl!.enableVertexAttribArray(locS); gl!.vertexAttribPointer(locS, 1, gl!.FLOAT, false, 0, 0);
      gl!.drawArrays(gl!.POINTS, 0, N);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerdown', mv);
      window.removeEventListener('pointerup', off);
      window.removeEventListener('pointercancel', off);
      document.removeEventListener('pointerleave', off);
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
