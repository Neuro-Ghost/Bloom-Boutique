/**
 * Hangs photos as silk. Each photo is a small cloth of points held together by
 * threads and pinned along its top, drawn with WebGL over the place where the
 * ordinary photo sits. They hang calmly: a light breeze stirs them, and
 * they trail a little when the line moves.
 *
 * The canvas lies inside the line and only covers what is on screen, so the browser
 * moves it together with the pegs while someone swipes.
 */

const COLS = 12;
const ROWS = 18;
const ACROSS = COLS + 1;
const POINTS = ACROSS * (ROWS + 1);
const PASSES = 5;
/** How much of its speed the silk keeps each step. Higher swings for longer. */
const DRAG = 0.9;
/** Room around the silk for swings and shadows, in pixels. */
const ABOVE = 44;
const BELOW = 44;
const BESIDE = 64;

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

const VERTEX = `#version 300 es
in vec3 place;
in vec3 normal;
in vec2 uv;
uniform vec2 screen;
uniform vec2 middle;
uniform vec2 origin;
uniform vec3 drop;
out vec2 at;
out vec2 spot;
out vec3 facing;
void main() {
  at = uv;
  spot = vec2(gl_VertexID % ${ACROSS}, gl_VertexID / ${ACROSS}) / vec2(${COLS}, ${ROWS});
  facing = normal;
  float near = 1.0 / (1.0 - place.z / 1300.0);
  vec2 p = origin + place.xy + drop.xy + drop.z * place.z * vec2(0.35, 0.45);
  p = middle + (p - middle) * mix(near, 1.0, step(0.001, drop.z));
  gl_Position = vec4(p.x / screen.x * 2.0 - 1.0, 1.0 - p.y / screen.y * 2.0, drop.z * 0.5, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec4 flat_color;
uniform float softness;
in vec2 at;
in vec2 spot;
in vec3 facing;
out vec4 result;
void main() {
  // Fades over the last pixels before the edge, so it is smooth, or soft for shadows.
  vec2 inside = min(spot, 1.0 - spot) / fwidth(spot);
  float cover = clamp(min(inside.x, inside.y) / softness, 0.0, 1.0);
  if (flat_color.a > 0.0) {
    result = vec4(flat_color.rgb, 1.0) * flat_color.a * cover;
    return;
  }
  vec3 n = normalize(facing);
  float light = dot(n, vec3(-0.45, -0.5, 0.74));
  float shine = pow(max(dot(n, vec3(-0.241, -0.268, 0.933)), 0.0), 36.0);
  vec3 color = texture(photo, at).rgb * (0.6 + 0.538 * light);
  color += vec3(1.0, 0.95, 0.88) * (shine - 0.08) * 0.2;
  result = vec4(color, 1.0) * cover;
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
      const speed = (now[at + axis] - before[at + axis]) * DRAG;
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

/** Where the points are between two steps, shared by every cloth. */
const between = new Float32Array(POINTS * 3);

/** Writes the cloth as it is `share` of the way from the last step to this one. */
function writeMesh({ now: next, before, mesh }: Cloth, share: number) {
  const now = between;
  for (let i = 0; i < now.length; i++) now[i] = before[i] + (next[i] - before[i]) * share;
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
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: true });
  const program = gl && buildProgram(gl);
  if (!gl || !program) return null;

  const place = gl.getAttribLocation(program, "place");
  const normal = gl.getAttribLocation(program, "normal");
  const uv = gl.getAttribLocation(program, "uv");
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const screen = uniform("screen");
  const middle = uniform("middle");
  const origin = uniform("origin");
  const drop = uniform("drop");
  const flatColor = uniform("flat_color");
  const softness = uniform("softness");
  const faces = triangles();

  gl.useProgram(program);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  // Shadows lie behind, so nothing is painted under the silk or twice on the wall.
  gl.enable(gl.DEPTH_TEST);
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

  let quality = Math.min(window.devicePixelRatio, 2);
  /** The visible width, and the canvas's place and size inside the track. */
  let view = 0;
  let at: number | null = null;
  let wide = 0;
  let tall = 0;
  let trackWidth = 0;

  const size = () => {
    canvas.width = Math.round(wide * quality);
    canvas.height = Math.round(tall * quality);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const measure = () => {
    const from = track.getBoundingClientRect();
    let lowest = 0;
    for (const cloth of cloths) {
      const box = cloth.frame.getBoundingClientRect();
      const resized = cloth.width !== box.width || cloth.height !== box.height;
      cloth.left = box.left - from.left;
      cloth.top = box.top - from.top;
      cloth.width = box.width;
      cloth.height = box.height;
      lowest = Math.max(lowest, cloth.top + cloth.height);
      if (resized) drape(cloth);
    }
    view = stage.clientWidth;
    trackWidth = from.width;
    wide = Math.min(view + BESIDE * 2, trackWidth);
    tall = Math.min(ABOVE + lowest + BELOW, ABOVE + from.height);
    at = null;
    canvas.style.top = `${-ABOVE}px`;
    canvas.style.width = `${wide}px`;
    canvas.style.height = `${tall}px`;
    size();
  };

  // A device that cannot keep up gets a slightly softer picture instead of a slow one.
  let slowest = 0;
  let counted = 0;
  let spent = 0;
  let settled = false;
  const keepUp = (took: number) => {
    if (settled || took > 250) return;
    spent += took;
    if (++counted < 30) return;
    const usual = spent / counted;
    counted = spent = 0;
    // Drawing less did not help, so something else sets the pace.
    if (slowest && usual > slowest * 0.95) settled = true;
    else if (usual > 20 && quality > 1) {
      slowest = usual;
      quality = Math.max(1, quality * 0.75);
      size();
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
    // Unpacked away from the page, so a swipe does not wait for it.
    const photo = await createImageBitmap(cloth.img).catch(() => null);
    if (stopped || !photo) return;
    cloth.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, cloth.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo);
    photo.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // Crop the same way object-fit: cover does.
    const fit = cloth.width / cloth.height / (naturalWidth / naturalHeight);
    const shareX = Math.min(1, fit);
    const shareY = Math.min(1, 1 / fit);
    const map = new Float32Array(POINTS * 2);
    for (let i = 0; i < POINTS; i++) {
      map[i * 2] = 0.5 + ((i % ACROSS) / COLS - 0.5) * shareX;
      map[i * 2 + 1] = 0.5 + (Math.floor(i / ACROSS) / ROWS - 0.5) * shareY;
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
  let busyUntil = 0;
  let movedAt = 0;
  let hanging = false;

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    // Only the breeze moves it, which half the frames show just as well.
    if (last && now > busyUntil && now - last < 30) return;
    if (last && now < busyUntil) keepUp(now - last);
    // The cloth moves in 60ths of a second whatever the screen's own rate.
    owed = last ? Math.min(owed + (now - last) * 0.06, 4) : 1;
    last = now;
    const ticks = Math.floor(owed);
    owed -= ticks;

    // Everything is measured inside the track; x is where the view starts.
    const x = stage.getBoundingClientRect().left - track.getBoundingClientRect().left;
    // The line moved and the cloth has not caught up yet.
    const moved = Math.max(-30, Math.min(30, lineX === null ? 0 : lineX - x));
    lineX = x;
    gust += Math.max(-9, Math.min(9, (window.scrollY - pageY) * 0.04));
    gust = Math.max(-4, Math.min(4, gust));
    pageY = window.scrollY;
    if (moved) movedAt = now;
    if (moved || Math.abs(gust) > 0.2) busyUntil = now + 1500;

    const wanted = Math.max(0, Math.min(trackWidth - wide, x - BESIDE));
    if (at === null || Math.abs(wanted - at) > BESIDE / 3) {
      at = wanted;
      canvas.style.transform = `translateX(${at}px)`;
    }

    // Fetch the next photos along the line, and hang them one at a time, before
    // they come into view. While the line moves, only what is on screen is hung.
    for (const cloth of cloths) {
      if (cloth.texture || cloth.loading || cloth.left > x + view * 3) continue;
      if (cloth.img.loading !== "eager") cloth.img.loading = "eager";
      if (now - movedAt < 200 && cloth.left > x + view) continue;
      if (!hanging && cloth.img.complete && cloth.img.naturalWidth) {
        hanging = true;
        load(cloth).finally(() => {
          hanging = false;
        });
      }
    }
    const shown = cloths.filter(
      (c) => c.left < x + view + BESIDE && c.left + c.width > x - BESIDE
    );
    for (const cloth of shown) {
      if (!cloth.texture) continue;
      if (moved) {
        for (let i = ACROSS; i < POINTS; i++) {
          const lag = moved * 0.035 * (Math.floor(i / ACROSS) / ROWS);
          cloth.now[i * 3] -= lag;
          cloth.before[i * 3] -= lag;
        }
      }
      for (let i = 0; i < ticks; i++) stepCloth(cloth, time + i / 60, gust);
      writeMesh(cloth, owed);
    }
    time += ticks / 60;
    gust *= 0.9 ** ticks;

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(screen, wide, tall);
    gl.uniform2f(middle, x + view / 2 - at, tall / 2);
    const paint = (cloth: Cloth, fresh: boolean) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, cloth.uv);
      gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, cloth.buffer);
      if (fresh) gl.bufferData(gl.ARRAY_BUFFER, cloth.mesh, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(place, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 24, 12);
      gl.bindTexture(gl.TEXTURE_2D, cloth.texture);
      gl.uniform2f(origin, cloth.left - (at ?? 0), cloth.top + ABOVE);
      gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
    };
    const hung = shown.filter((cloth) => cloth.texture);
    gl.depthFunc(gl.LEQUAL);
    gl.uniform3f(drop, 0, 0, 0);
    gl.uniform4f(flatColor, 0, 0, 0, 0);
    gl.uniform1f(softness, 1.5);
    for (const cloth of hung) paint(cloth, true);
    gl.depthFunc(gl.LESS);
    gl.uniform3f(drop, 16, 20, 1);
    gl.uniform4f(flatColor, 0.36, 0.16, 0.08, 0.2);
    gl.uniform1f(softness, 9 * quality);
    for (const cloth of hung) paint(cloth, false);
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
  resize.observe(stage);
  canvas.addEventListener("webglcontextlost", stop);
  return stop;
}
