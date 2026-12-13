// The hero's 3D logo: a glossy blue glass tile with the R, hanging on a string.
// It swings like a pendulum, turns slowly to show both faces, leans toward the pointer,
// and can be grabbed and thrown. Phones render it at a lower resolution.
// Without WebGL the flat CSS tile (.hero__rope) stays; under reduced motion it rests still.
// three.js is fetched after the page has loaded (and the browser is idle), so it never delays first paint
let THREE, RoundedBoxGeometry, RoomEnvironment, SVGLoader;
async function loadThree() {
  [THREE, { RoundedBoxGeometry }, { RoomEnvironment }, { SVGLoader }] = await Promise.all([
    import("three"),
    import("three/addons/geometries/RoundedBoxGeometry.js"),
    import("three/addons/environments/RoomEnvironment.js"),
    import("three/addons/loaders/SVGLoader.js"),
  ]);
}
function whenSettled(fn) {
  const go = () => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600));
  if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });
}

const host = document.querySelector("[data-logo3d]");
const hero = document.querySelector(".hero");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = matchMedia("(max-width: 899px)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

// the R from the logo (static/img/logo.svg), 64x64 units
const R_PATH = "M20 48V16h13.5c7 0 11 3.8 11 9.6 0 4.3-2.3 7.4-6.2 8.7L46 48h-8.4l-6.9-12.8H27.6V48zm7.6-19h5.3c3 0 4.6-1.3 4.6-3.6s-1.6-3.6-4.6-3.6h-5.3z";

function webgl() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch (e) { return false; }
}

const slowData = (() => { const c = navigator.connection; return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))); })();
if (host && hero && webgl() && !slowData) whenSettled(() => loadThree().then(init).catch(() => {}));

function letterR(material, depth) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${R_PATH}"/></svg>`;
  const data = new SVGLoader().parse(svg);
  const shapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.6, bevelSegments: phone ? 2 : 4, curveSegments: phone ? 6 : 12,
  });
  geo.translate(-33, -32, 0);          // centre the letter on the tile
  geo.scale(0.026, -0.026, -0.026);    // 64 svg units -> tile units, y up (two flips keep the faces outward)
  return new THREE.Mesh(geo, material);
}

function init() {
  const canvas = host.querySelector("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 9);

  // pivot at the top of the canvas; the string and the tile hang from it
  const pivot = new THREE.Group();
  scene.add(pivot);
  const STRING = 0.95, SIZE = 1.6, DEPTH = 0.42;

  const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#111111";
  const stringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ink), transparent: true, opacity: 0.7 });
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, STRING, 8), stringMat);
  string.position.y = -STRING / 2;
  pivot.add(string);

  const tile = new THREE.Group();
  tile.position.y = -STRING - SIZE / 2 + 0.04;
  pivot.add(tile);

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x2f3ce6, metalness: 0.05, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06,
    transmission: phone ? 0 : 0.28, thickness: 0.8, ior: 1.45, envMapIntensity: 1.25,
    attenuationColor: new THREE.Color(0x2635d9), attenuationDistance: 1.4,
  });
  const body = new THREE.Mesh(new RoundedBoxGeometry(SIZE, SIZE, DEPTH, phone ? 3 : 6, 0.26), glass);
  tile.add(body);

  const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0, clearcoat: 0.6, emissive: 0xffffff, emissiveIntensity: 0.18 });
  const front = letterR(white, 6);
  front.position.z = DEPTH / 2 + 0.1;
  tile.add(front);
  const back = letterR(white, 6);
  back.rotation.y = Math.PI;           // the R reads correctly from behind too
  back.position.z = -DEPTH / 2 - 0.1;
  tile.add(back);

  // a small metal loop where the string meets the tile
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 24), new THREE.MeshStandardMaterial({ color: 0xc9ccd6, metalness: 1, roughness: 0.25 }));
  loop.position.y = SIZE / 2 + 0.02;
  tile.add(loop);

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2.5, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc8d4ff, 0.9); rim.position.set(-3, -1, -2); scene.add(rim);

  // size: the pivot sits on the canvas's top edge
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    pivot.position.y = halfH - 0.02;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // pendulum state (radians), same feel as the old CSS tile
  let angle = reduced ? 0 : 0.5, vel = 0, dragging = false;
  let yaw = 0, pitch = 0, tYaw = 0, tPitch = 0;

  // pointer: lean toward it over the hero; grab the tile to swing it
  hero.addEventListener("pointermove", (e) => {
    if (!finePointer) return;
    tYaw = ((e.clientX / innerWidth) - 0.5) * 0.9;
    tPitch = ((e.clientY / innerHeight) - 0.5) * 0.35;
  });
  const pivotScreen = () => {
    const r = canvas.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top };
  };
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing";
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) { if (finePointer && Math.abs(e.movementX) > 2) vel += e.movementX * 0.012; return; }
    const p = pivotScreen();
    const a = Math.max(-1.1, Math.min(1.1, Math.atan2(e.clientX - p.x, e.clientY - p.y)));
    vel = (a - angle) * 18; angle = a;
  });
  const release = () => { dragging = false; canvas.style.cursor = ""; vel = Math.max(-3, Math.min(3, vel / 5)); };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  let visible = true;
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(host);

  const clock = new THREE.Clock();
  let last = 0;
  function frame() {
    requestAnimationFrame(frame);
    const t = clock.getElapsedTime();
    const dt = Math.min(0.033, t - last); last = t;
    if (!visible || document.hidden) return;
    if (!reduced) {
      if (!dragging) {
        vel += -9.5 * Math.sin(angle) * dt * 2.1;   // gravity
        vel *= Math.pow(0.6, dt);                     // air
        angle += vel * dt * 2.1;
      }
      yaw += ((tYaw + Math.sin(t * 0.55) * 0.55) - yaw) * 0.05;  // slow turn shows both faces
      pitch += (tPitch - pitch) * 0.05;
    }
    pivot.rotation.z = angle;
    tile.rotation.set(pitch, yaw, -angle * 0.15);
    renderer.render(scene, camera);
  }
  frame();
  hero.classList.add("logo3d-ready");

  document.addEventListener("themechange", () => {
    const c = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();
    if (c) stringMat.color.set(c);
  });
}
