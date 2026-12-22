import { useEffect, useRef, useState } from "react";
import type { Vibe } from "../lib/discipline";
import { cn } from "../utils/cn";

const LOOKS: Record<Vibe, { colors: [string, string, string]; turbulence: number; speed: number }> = {
  calm: { colors: ["#ffab1f", "#ff4f8b", "#6d4bff"], turbulence: 0.18, speed: 1 },
  locked: { colors: ["#ffd23f", "#0fd990", "#2fb8ff"], turbulence: 0.1, speed: 0.8 },
  heated: { colors: ["#ff6a13", "#ff0f66", "#ffbf00"], turbulence: 0.75, speed: 2.1 },
  stop: { colors: ["#ff1744", "#6b0020", "#ff6a3d"], turbulence: 1, speed: 2.6 },
  cooling: { colors: ["#22d3ee", "#4338ca", "#2dd4a7"], turbulence: 0.04, speed: 0.5 },
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const VERTEX = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";

const FRAGMENT = `
precision mediump float;
uniform vec2 res; uniform float t; uniform float turb; uniform vec3 c1, c2, c3;
vec4 permute(vec4 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + 2.0*C.xxx; vec3 x3 = x0 - 1.0 + 3.0*C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  vec3 ns = (1.0/7.0) * D.wyz - D.xzx;
  vec4 j = p - 49.0*floor(p*ns.z*ns.z); vec4 x_ = floor(j*ns.z); vec4 y_ = floor(j - 7.0*x_);
  vec4 x = x_*ns.x + ns.yyyy; vec4 y = y_*ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0; vec4 s1 = floor(b1)*2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = 1.79284291400159 - 0.85373472095314*vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); m = m*m;
  return 42.0*dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*res) / min(res.x, res.y) * 2.0;
  float d = length(uv);
  float r = 0.76 + snoise(vec3(uv*1.4, t*0.35))*(0.022 + 0.085*turb) + snoise(vec3(uv*3.6, t*0.7))*0.05*turb;
  float z = sqrt(max(0.0, r*r - d*d)) / r;
  vec3 n = normalize(vec3(uv / r, z + 0.0001));
  vec3 q = n*1.15 + vec3(0.0, 0.0, t*0.12);
  float warp = snoise(q*1.1 + t*0.14);
  float m1 = snoise(q + warp*(0.7 + turb) + vec3(t*0.1, 0.0, 0.0));
  float m2 = snoise(q*1.5 - warp*0.6 - vec3(0.0, t*0.13, 0.0) + 7.0);
  vec3 col = mix(c1, c2, smoothstep(-0.4, 0.5, m1));
  col = mix(col, c3, smoothstep(0.0, 0.7, m2));
  vec3 light = normalize(vec3(-0.45, 0.65, 0.6));
  col *= 0.74 + 0.42*clamp(dot(n, light), 0.0, 1.0);
  col += mix(c1, vec3(1.0), 0.6)*pow(1.0 - z, 2.4)*0.8;
  col += vec3(1.0)*pow(clamp(dot(reflect(-light, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 22.0)*0.65;
  col += vec3(1.0)*smoothstep(0.6, 0.95, snoise(q*2.3 + warp*1.6 + t*0.22))*0.16;
  float px = 2.0 / min(res.x, res.y);
  float a = 1.0 - smoothstep(r - px*1.5, r + px*1.5, d);
  float glow = exp(-8.0*max(0.0, d - r))*0.45*smoothstep(1.0, 0.72, d);
  gl_FragColor = vec4(col*a + mix(c2, c1, 0.5)*glow*(1.0 - a), a + glow*(1.0 - a));
}`;

/** A living sphere that shows your state of mind. Pure WebGL, with a CSS fallback. */
export function Orb({ vibe, size = 160, className }: { vibe: Vibe; size?: number; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const target = useRef(vibe);
  target.current = vibe;
  const redraw = useRef<() => void>(() => {});
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = document.createElement("canvas");
    el.className = "h-full w-full";
    host.current!.appendChild(el);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = el.height = Math.round(size * dpr);
    const gl = el.getContext("webgl", { premultipliedAlpha: true, antialias: true });
    const fail = () => {
      el.remove();
      setFallback(true);
    };
    if (!gl) return fail();

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fail();
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, el.width, el.height);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const [uRes, uT, uTurb, u1, u2, u3] = ["res", "t", "turb", "c1", "c2", "c3"].map(u);

    const start = LOOKS[target.current];
    const colors = start.colors.map(rgb);
    let turbulence = start.turbulence;
    let time = Math.random() * 40;
    let last = performance.now();
    let frame = 0;
    let visible = true;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = (now: number) => {
      const look = LOOKS[target.current];
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt * look.speed;
      const ease = still ? 1 : 0.04;
      look.colors.map(rgb).forEach((c, i) => c.forEach((v, k) => (colors[i][k] += (v - colors[i][k]) * ease)));
      turbulence += (look.turbulence - turbulence) * ease;
      gl.uniform2f(uRes, el.width, el.height);
      gl.uniform1f(uT, time);
      gl.uniform1f(uTurb, turbulence);
      gl.uniform3fv(u1, colors[0]);
      gl.uniform3fv(u2, colors[1]);
      gl.uniform3fv(u3, colors[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      draw(now);
      if (visible) frame = requestAnimationFrame(loop);
    };
    redraw.current = () => still && draw(performance.now());

    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was && !still) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    });
    io.observe(el);
    if (still) draw(performance.now());
    else frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      visible = false;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      el.remove();
    };
  }, [size]);

  useEffect(() => {
    redraw.current();
  }, [vibe]);

  const [c1, c2, c3] = LOOKS[vibe].colors;
  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }} aria-hidden>
      {fallback && (
        <div
          className="absolute inset-[12%] animate-float rounded-full"
          style={{ background: `radial-gradient(circle at 32% 28%, #fff8, transparent 30%), conic-gradient(from 210deg, ${c1}, ${c2}, ${c3}, ${c1})`, boxShadow: `0 0 60px ${c2}88` }}
        />
      )}
      <div ref={host} className="h-full w-full" />
    </div>
  );
}
