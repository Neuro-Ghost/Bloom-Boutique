/**
 * Hangs photos as silk. Each photo is a small cloth of points held together by
 * threads and pinned along its top, drawn with WebGL over the place where the
 * ordinary photo sits. Moving the line swings them, and a pointer brushes them.
 */

const COLS = 12;
const ROWS = 18;
const ACROSS = COLS + 1;
const POINTS = ACROSS * (ROWS + 1);
const PASSES = 5;

interface Cloth {
  frame: HTMLElement;
  img: HTMLImageElement;
  /** Where it hangs inside the track. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** x, y, z of every point, now and one step ago. */
  now: Float32Array;
  before: Float32Array;
  /** x, y, z, normal x, y, z for drawing. */
  mesh: Float32Array;
  buffer: WebGLBuffer;
  uv: WebGLBuffer;
  texture: WebGLTexture | null;
  loading: boolean;
}

const VERTEX = `
attribute vec3 place;
attribute vec3 normal;
attribute vec2 uv;
uniform vec2 screen;
uniform vec2 origin;
uniform vec3 drop;
varying vec2 at;
varying vec3 facing;
void main() {
  at = uv;
  facing = normal;
  float near = 1.0 / (1.0 - place.z / 1300.0);
  vec2 p = origin + place.xy + drop.xy + drop.z * place.z * vec2(0.35, 0.45);
  vec2 middle = screen * 0.5;
  p = middle + (p - middle) * mix(near, 1.0, step(0.001, drop.z));
  gl_Position = vec4(p.x / screen.x * 2.0 - 1.0, 1.0 - p.y / screen.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D photo;
uniform vec4 flat_color;
varying vec2 at;
varying vec3 facing;
void main() {
  if (flat_color.a > 0.0) {
    gl_FragColor = vec4(flat_color.rgb * flat_color.a, flat_color.a);
    return;
  }
  vec3 n = normalize(facing);
  float light = dot(n, vec3(-0.45, -0.5, 0.74));
  float shine = pow(max(dot(n, vec3(-0.241, -0.268, 0.933)), 0.0), 36.0);
  vec3 color = texture2D(photo, at).rgb * (0.6 + 0.538 * light);
  gl_FragColor = vec4(color + vec3(1.0, 0.95, 0.88) * (shine - 0.08) * 0.2, 1.0);
}`;

function buildProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** Two triangles for every square of the cloth. */
function triangles(): Uint16Array {
  const list: number[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const a = row * ACROSS + col;
      list.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
    }
  }
  return new Uint16Array(list);
}

/** Pins sit a little closer than the cloth is wide, so it falls in folds. */
const pinX = (width: number, col: number) => width * (0.008 + (0.984 * col) / COLS);

function drape(cloth: Cloth) {
  for (let i = 0; i < POINTS; i++) {
    const col = i % ACROSS;
    const row = (i - col) / ACROSS;
    cloth.now[i * 3] = pinX(cloth.width, col);
    cloth.now[i * 3 + 1] = (row / ROWS) * cloth.height;
    cloth.now[i * 3 + 2] =
      Math.sin(col * 1.6 + cloth.left) * 5 * Math.min(1, row / 4);
  }
  cloth.before.set(cloth.now);
}

/** Pulls two points back to the length of the thread between them. */
function tie(p: Float32Array, a: number, b: number, length: number, aHeld: boolean, bHeld: boolean) {
  const x = p[b * 3] - p[a * 3];
  const y = p[b * 3 + 1] - p[a * 3 + 1];
  const z = p[b * 3 + 2] - p[a * 3 + 2];
  const distance = Math.sqrt(x * x + y * y + z * z) || 1;
  const pull = (distance - length) / distance;
  const forA = aHeld ? 0 : bHeld ? pull : pull / 2;
  const forB = bHeld ? 0 : aHeld ? pull : pull / 2;
  p[a * 3] += x * forA;
  p[a * 3 + 1] += y * forA;
  p[a * 3 + 2] += z * forA;
  p[b * 3] -= x * forB;
  p[b * 3 + 1] -= y * forB;
  p[b * 3 + 2] -= z * forB;
}

/** Every third thread along the top is pinned to the line. */
const held = (i: number) => i < ACROSS && i % 3 === 0;

function stepCloth(cloth: Cloth, time: number, gust: number) {
  const { now, before, width, height } = cloth;
  const gravity = height / 520;
  const air = (width / 280) * (0.05 + Math.abs(gust) * 0.03);
  for (let i = 0; i < POINTS; i++) {
    if (held(i)) continue;
    const at = i * 3;
    const u = (i % ACROSS) / COLS;
    const v = Math.floor(i / ACROSS) / ROWS;
    const breeze =
      Math.sin(time * 1.3 + u * 3.4 + v * 2.2 + cloth.left * 0.01) +
      0.6 * Math.sin(time * 2.1 - u * 5 + v * 3.7);
    for (let axis = 0; axis < 3; axis++) {
      const speed = (now[at + axis] - before[at + axis]) * 0.968;
      before[at + axis] = now[at + axis];
      now[at + axis] += speed;
    }
    now[at] += Math.sin(time * 0.8 + cloth.left * 0.004) * 0.03;
    now[at + 1] += gravity;
    now[at + 2] += breeze * air + gust * v * 0.09;
  }

  const across = width / COLS;
  const down = height / ROWS;
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < POINTS; i++) {
      const col = i % ACROSS;
      if (col < COLS) tie(now, i, i + 1, across, held(i), held(i + 1));
      if (i + ACROSS < POINTS) tie(now, i, i + ACROSS, down, held(i), false);
    }
  }
  // Nothing falls further from the line than the silk is long.
  for (let i = ACROSS; i < POINTS; i++) {
    const col = i % ACROSS;
    const length = down * ((i - col) / ACROSS) * 1.01;
    const x = now[i * 3] - pinX(width, col);
    const y = now[i * 3 + 1];
    const z = now[i * 3 + 2];
    const distance = Math.sqrt(x * x + y * y + z * z);
    if (distance <= length) continue;
    const back = length / distance;
    now[i * 3] = pinX(width, col) + x * back;
    now[i * 3 + 1] = y * back;
    now[i * 3 + 2] = z * back;
  }
}

/** Brushes the cloth where the pointer is, dragging it along and pushing it in. */
function brush(cloth: Cloth, x: number, y: number, dx: number, dy: number, push: number) {
  const reach = cloth.width * 0.36;
  for (let i = ACROSS; i < POINTS; i++) {
    const at = i * 3;
    const near = 1 - Math.hypot(cloth.now[at] - x, cloth.now[at + 1] - y) / reach;
    if (near <= 0) continue;
    const soft = near * near * (3 - 2 * near);
    cloth.now[at] += dx * soft * 0.16;
    cloth.now[at + 1] += dy * soft * 0.12;
    cloth.now[at + 2] -= push * soft;
  }
}

function writeMesh({ now, mesh }: Cloth) {
  for (let i = 0; i < POINTS; i++) {
    const col = i % ACROSS;
    const l = (col > 0 ? i - 1 : i) * 3;
    const r = (col < COLS ? i + 1 : i) * 3;
    const u = (i >= ACROSS ? i - ACROSS : i) * 3;
    const d = (i + ACROSS < POINTS ? i + ACROSS : i) * 3;
    const ax = now[r] - now[l];
    const ay = now[r + 1] - now[l + 1];
    const az = (now[r + 2] - now[l + 2]) * 1.2;
    const bx = now[d] - now[u];
    const by = now[d + 1] - now[u + 1];
    const bz = (now[d + 2] - now[u + 2]) * 1.2;
    const to = i * 6;
    mesh[to] = now[i * 3];
    mesh[to + 1] = now[i * 3 + 1];
    mesh[to + 2] = now[i * 3 + 2];
    mesh[to + 3] = ay * bz - az * by;
    mesh[to + 4] = az * bx - ax * bz;
    mesh[to + 5] = ax * by - ay * bx;
  }
}

/** Starts the silk and returns how to take it down, or null without WebGL. */
export function hangSilk(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  track: HTMLElement
): (() => void) | null {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  const program = gl && buildProgram(gl);
  if (!gl || !program) return null;

  const place = gl.getAttribLocation(program, "place");
  const normal = gl.getAttribLocation(program, "normal");
  const uv = gl.getAttribLocation(program, "uv");
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const screen = uniform("screen");
  const origin = uniform("origin");
  const drop = uniform("drop");
  const flatColor = uniform("flat_color");
  const faces = triangles();

  gl.useProgram(program);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const attribute of [place, normal, uv]) gl.enableVertexAttribArray(attribute);

  const cloths: Cloth[] = [...track.querySelectorAll<HTMLElement>("[data-silk]")].flatMap(
    (frame) => {
      const img = frame.querySelector("img");
      if (!img) return [];
      return [
        {
          frame,
          img,
          left: 0,
          top: 0,
          width: 0,
          height: 0,
          now: new Float32Array(POINTS * 3),
          before: new Float32Array(POINTS * 3),
          mesh: new Float32Array(POINTS * 6),
          buffer: gl.createBuffer(),
          uv: gl.createBuffer(),
          texture: null,
          loading: false,
        },
      ];
    }
  );

  const measure = () => {
    const ratio = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const from = track.getBoundingClientRect();
    for (const cloth of cloths) {
      const box = cloth.frame.getBoundingClientRect();
      const resized = cloth.width !== box.width || cloth.height !== box.height;
      cloth.left = box.left - from.left;
      cloth.top = box.top - from.top;
      cloth.width = box.width;
      cloth.height = box.height;
      if (resized) drape(cloth);
    }
  };

  const load = async (cloth: Cloth) => {
    cloth.loading = true;
    try {
      await cloth.img.decode();
    } catch {
      return; // The ordinary photo stays.
    }
    if (stopped) return;
    const { naturalWidth, naturalHeight } = cloth.img;
    cloth.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, cloth.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cloth.img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Crop the same way object-fit: cover does.
    const fit = cloth.width / cloth.height / (naturalWidth / naturalHeight);
    const wide = Math.min(1, fit);
    const tall = Math.min(1, 1 / fit);
    const map = new Float32Array(POINTS * 2);
    for (let i = 0; i < POINTS; i++) {
      map[i * 2] = 0.5 + ((i % ACROSS) / COLS - 0.5) * wide;
      map[i * 2 + 1] = 0.5 + (Math.floor(i / ACROSS) / ROWS - 0.5) * tall;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, cloth.uv);
    gl.bufferData(gl.ARRAY_BUFFER, map, gl.STATIC_DRAW);
    cloth.frame.dataset.silk = "hung";
  };

  let stopped = false;
  let frame = 0;
  let last = 0;
  let owed = 0;
  let time = 0;
  let gust = 0;
  let lineX: number | null = null;
  let pageY = window.scrollY;

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    // The cloth moves in 60ths of a second whatever the screen's own rate.
    owed = last ? Math.min(owed + (now - last) * 0.06, 3) : 1;
    last = now;
    const ticks = Math.floor(owed);
    owed -= ticks;

    const line = track.getBoundingClientRect();
    const window_ = canvas.getBoundingClientRect();
    const x = line.left - window_.left;
    const y = line.top - window_.top;
    // The line moved and the cloth has not caught up yet.
    const moved = Math.max(-60, Math.min(60, lineX === null ? 0 : x - lineX));
    lineX = x;
    gust += Math.max(-9, Math.min(9, (window.scrollY - pageY) * 0.1));
    gust = Math.max(-10, Math.min(10, gust));
    pageY = window.scrollY;

    // Fetch the next photos along the line before they come into view.
    for (const cloth of cloths) {
      if (x + cloth.left < window_.width * 2) cloth.img.loading = "eager";
    }
    const shown = cloths.filter(
      (c) => x + c.left < window_.width + 80 && x + c.left + c.width > -80
    );
    for (const cloth of shown) {
      if (!cloth.texture) {
        if (!cloth.loading && cloth.img.complete && cloth.img.naturalWidth) load(cloth);
        continue;
      }
      if (moved) {
        for (let i = ACROSS; i < POINTS; i++) {
          const lag = moved * 0.26 * (Math.floor(i / ACROSS) / ROWS);
          cloth.now[i * 3] -= lag;
          cloth.before[i * 3] -= lag * 0.8;
        }
      }
      for (let i = 0; i < ticks; i++) stepCloth(cloth, time + i / 60, gust);
      writeMesh(cloth);
    }
    time += ticks / 60;
    gust *= 0.9 ** ticks;

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(screen, window_.width, window_.height);
    for (const cloth of shown) {
      if (!cloth.texture) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, cloth.uv);
      gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, cloth.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, cloth.mesh, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(place, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 24, 12);
      gl.bindTexture(gl.TEXTURE_2D, cloth.texture);
      gl.uniform2f(origin, x + cloth.left, y + cloth.top);
      // Its shadow on the wall first, then the silk.
      gl.uniform3f(drop, 16, 20, 1);
      gl.uniform4f(flatColor, 0.36, 0.16, 0.08, 0.2);
      gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      gl.uniform3f(drop, 0, 0, 0);
      gl.uniform4f(flatColor, 0, 0, 0, 0);
      gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
    }
  };

  let pointer: { x: number; y: number } | null = null;
  const touch = (e: PointerEvent) => {
    const box = track.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const pressed = e.type === "pointerdown";
    const limit = (value: number) => Math.max(-40, Math.min(40, value));
    const dx = pointer ? limit(e.clientX - pointer.x) : 0;
    const dy = pointer ? limit(e.clientY - pointer.y) : 0;
    pointer = { x: e.clientX, y: e.clientY };
    const push = pressed ? 30 : Math.min(7, Math.hypot(dx, dy) * 0.6);
    for (const cloth of cloths) {
      if (cloth.texture) brush(cloth, x - cloth.left, y - cloth.top, dx, dy, push);
    }
  };
  const lift = () => {
    pointer = null;
  };

  const start = () => {
    if (frame) return;
    last = 0;
    lineX = null;
    pageY = window.scrollY;
    frame = requestAnimationFrame(draw);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  // Out of sight, the silk costs nothing.
  const watch = new IntersectionObserver(
    ([entry]) => (entry.isIntersecting && !stopped ? start() : pause()),
    // The header covers the top of the screen.
    { rootMargin: "-68px 0px 0px" }
  );
  const resize = new ResizeObserver(measure);
  const stop = () => {
    if (stopped) return;
    stopped = true;
    pause();
    watch.disconnect();
    resize.disconnect();
    canvas.removeEventListener("webglcontextlost", stop);
    stage.removeEventListener("pointermove", touch);
    stage.removeEventListener("pointerdown", touch);
    stage.removeEventListener("pointerleave", lift);
    stage.removeEventListener("pointercancel", lift);
    for (const cloth of cloths) {
      cloth.frame.dataset.silk = "";
      gl.deleteTexture(cloth.texture);
      gl.deleteBuffer(cloth.buffer);
      gl.deleteBuffer(cloth.uv);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  measure();
  watch.observe(stage);
  resize.observe(canvas);
  canvas.addEventListener("webglcontextlost", stop);
  stage.addEventListener("pointermove", touch, { passive: true });
  stage.addEventListener("pointerdown", touch, { passive: true });
  stage.addEventListener("pointerleave", lift);
  stage.addEventListener("pointercancel", lift);
  return stop;
}
