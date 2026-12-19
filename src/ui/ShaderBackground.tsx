import { useEffect, useRef } from "react";

// uTime at wall-clock speed reads as jittery; slows the motion without touching the noise math
const TIME_SCALE = 0.2;

const MIN_FRAME_INTERVAL_MS = 1000 / 30;
const BUFFER_SCALE = 0.5;
// No input for this long and the animation eases to a stop, freeing the GPU
const IDLE_TIMEOUT_MS = 30_000;
const EASE_DURATION_MS = 2_000;
const ACTIVITY_EVENTS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
// Safari drops the context on sleep/wake, GPU switches and memory pressure; past this many losses the canvas is hidden for good
const MAX_CONTEXT_LOSSES = 5;

// One oversized triangle over the viewport, generated from gl_VertexID; no vertex buffer.
const VERTEX_SHADER = `#version 300 es
out vec2 vUv;

void main() {
  vec2 position = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform float uTime;
uniform float uTimeSin;
uniform float uScrollProgress;
uniform vec3 uStops[4];
uniform float uUvScale;
uniform float uUvDistortionIterations;
uniform float uUvDistortionIntensity;

in vec2 vUv;
out vec4 fragColor;

vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
  return mod289(((x * 34.0) + 1.0) * x);
}

vec4 taylorInvSqrt(vec4 r) {
  return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

void main() {
  vec2 uv = vUv;
  uv.x += uScrollProgress;
  uv *= uUvScale;
  uv.x /= 1.2;

  for (float i = 0.0; i < uUvDistortionIterations; i++) {
    uv += snoise(vec3(uv - i * 0.2, uTime + i * 32.0)) * uUvDistortionIntensity;
  }

  float colourInput = snoise(vec3(uv, uTimeSin)) * 0.5 + 0.5;
  // the four stops spread evenly over the noise, eased between neighbours
  float s = smoothstep(0.0, 1.0, colourInput) * 3.0;
  vec3 colour = mix(uStops[0], uStops[1], clamp(s, 0.0, 1.0));
  colour = mix(colour, uStops[2], clamp(s - 1.0, 0.0, 1.0));
  colour = mix(colour, uStops[3], clamp(s - 2.0, 0.0, 1.0));
  fragColor = vec4(colour, 1.0);
}
`;

function compileProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader); // only flagged, freed with the program
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.error("ShaderBackground: shader link failed", gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
  return null;
}


type Uniforms = {
  uTime: number;
  uTimeSin: number;
  uScrollProgress: number;
  uStops: Float32Array;
  uUvScale: number;
  uUvDistortionIterations: number;
  uUvDistortionIntensity: number;
};

const toFloats = (stops: string[]) => new Float32Array(stops.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)));

/**
 * The cabinet's noise-gradient background on one full-viewport canvas, in four colors (base, then three tones); without
 * WebGL2 the page's own colour shows. still: one frame, redrawn only when the colors or the size change.
 */
export function ShaderBackground({ stops, still = false }: { stops: string[]; still?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // the running loop's uniforms: new colors (a fresh look over a remembered one) apply on the next frame
  const uniformsRef = useRef<Uniforms | null>(null);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let gl: WebGL2RenderingContext | null;
    try {
      gl = canvas.getContext("webgl2");
    } catch {
      gl = null;
    }
    // Safari hands out an already-lost context once it has blocked WebGL for the site
    if (!gl || gl.isContextLost()) return;
    const context = gl;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // half a CSS pixel per buffer pixel: a low-frequency gradient has no detail to lose
    const resize = () => {
      canvas.width = Math.ceil(window.innerWidth * BUFFER_SCALE);
      canvas.height = Math.ceil(window.innerHeight * BUFFER_SCALE);
      context.viewport(0, 0, canvas.width, canvas.height);
    };

    const uniforms: Uniforms = {
      uTime: 0,
      uTimeSin: 0,
      uScrollProgress: 0,
      uStops: toFloats(stops),
      uUvScale: 1,
      uUvDistortionIterations: 3,
      uUvDistortionIntensity: 0.15,
    };

    let program: WebGLProgram | null = null;
    const locations = {} as Record<keyof Uniforms, WebGLUniformLocation | null>;
    // every GL object dies with the context, so a restored one needs all of this again
    function setup(): boolean {
      program = compileProgram(context);
      if (!program) return false;
      for (const name of Object.keys(uniforms) as (keyof Uniforms)[]) locations[name] = context.getUniformLocation(program, name);
      context.useProgram(program);
      resize();
      return true;
    }
    if (!setup()) return;
    uniformsRef.current = uniforms;
    canvas.style.opacity = "1";

    function renderFrame() {
      context.uniform1f(locations.uTime, uniforms.uTime);
      context.uniform1f(locations.uTimeSin, uniforms.uTimeSin);
      context.uniform1f(locations.uScrollProgress, uniforms.uScrollProgress);
      context.uniform3fv(locations.uStops, uniforms.uStops);
      context.uniform1f(locations.uUvScale, uniforms.uUvScale);
      context.uniform1f(locations.uUvDistortionIterations, uniforms.uUvDistortionIterations);
      context.uniform1f(locations.uUvDistortionIntensity, uniforms.uUvDistortionIntensity);
      context.drawArrays(context.TRIANGLES, 0, 3);
    }
    renderFrame();
    redrawRef.current = renderFrame;

    const onResize = () => {
      resize();
      renderFrame();
    };
    const onScroll = () => {
      uniforms.uScrollProgress = window.scrollY * 0.0005;
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });

    let frame = 0;
    let contextLosses = 0;
    let running = false;
    // accumulated per frame, so pauses and the idle ease keep uTime continuous
    let elapsed = 0;
    let lastTick = performance.now();
    let lastDraw = 0;
    let lastActivity = lastTick;
    // 0..1 multiplier on animation speed, eased toward 0 while idle
    let motion = 1;

    function render() {
      const now = performance.now();
      if (running) frame = requestAnimationFrame(render);
      if (now - lastDraw < MIN_FRAME_INTERVAL_MS) return;
      lastDraw = now;
      const dt = now - lastTick;
      lastTick = now;
      const idle = now - lastActivity > IDLE_TIMEOUT_MS;
      motion = Math.min(1, Math.max(0, motion + (idle ? -dt : dt) / EASE_DURATION_MS));
      elapsed += (dt / 1000) * TIME_SCALE * motion * motion * (3 - 2 * motion);
      uniforms.uTime = elapsed;
      uniforms.uTimeSin = Math.sin(elapsed);
      renderFrame();
      if (idle && motion === 0) stop();
    }
    function start() {
      if (running || context.isContextLost()) return;
      running = true;
      lastTick = performance.now();
      render();
    }
    function stop() {
      running = false;
      cancelAnimationFrame(frame);
    }
    function onActivity() {
      lastActivity = performance.now();
      start();
    }
    function onContextLost(event: Event) {
      stop();
      // preventDefault() is what asks the browser for a webglcontextrestored
      if (++contextLosses > MAX_CONTEXT_LOSSES) {
        canvas!.style.display = "none";
        return;
      }
      event.preventDefault();
    }
    function onContextRestored() {
      if (!setup()) {
        canvas!.style.display = "none";
        return;
      }
      renderFrame();
      if (!reduceMotion && !still && document.hasFocus()) start();
    }
    canvas.addEventListener("webglcontextlost", onContextLost, false);
    canvas.addEventListener("webglcontextrestored", onContextRestored, false);

    if (reduceMotion || still) {
      render();
    } else {
      start();
      // rAF stops only when the tab is hidden, not on blur
      window.addEventListener("blur", stop);
      window.addEventListener("focus", onActivity);
      for (const event of ACTIVITY_EVENTS) window.addEventListener(event, onActivity, { passive: true });
    }

    return () => {
      uniformsRef.current = null;
      redrawRef.current = null;
      stop();
      window.removeEventListener("blur", stop);
      window.removeEventListener("focus", onActivity);
      for (const event of ACTIVITY_EVENTS) window.removeEventListener(event, onActivity);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      context.deleteProgram(program);
    };
    // one context per mount: App mounts it once the colors are known
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const key = stops.join();
  useEffect(() => {
    if (!uniformsRef.current) return;
    uniformsRef.current.uStops = toFloats(key.split(","));
    redrawRef.current?.();
  }, [key]);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-0" />;
}
