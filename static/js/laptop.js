// Glass laptop — Three.js. Desktop + WebGL only; phones keep the light CSS version.
// three.js is fetched only when this laptop is about to draw (desktop, WebGL, section near the screen)
let THREE, RoundedBoxGeometry, RoomEnvironment;
async function loadThree() {
  [THREE, { RoundedBoxGeometry }, { RoomEnvironment }] = await Promise.all([
    import("three"),
    import("three/addons/geometries/RoundedBoxGeometry.js"),
    import("three/addons/environments/RoomEnvironment.js"),
  ]);
}

const section = document.querySelector("[data-laptop-section]");
const canvas = section && section.querySelector(".laptop-canvas");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wide = matchMedia("(min-width: 900px)").matches;

function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch (e) { return false; }
}

if (canvas && wide && hasWebGL()) {
  const io = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) { io.disconnect(); loadThree().then(init).catch(() => {}); }
  }, { rootMargin: "300px" });
  io.observe(section);
}

function codeTexture() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 640;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 1024, 640);
  grad.addColorStop(0, "rgba(59,70,242,0.55)");
  grad.addColorStop(1, "rgba(27,36,82,0.35)");
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 640);
  const rows = [
    [0, 260, "#ffffff"], [0, 420, "#9AA2FF"], [60, 300, "#ffffff"], [60, 520, "#ffffff"],
    [120, 220, "#9AA2FF"], [120, 380, "#ffffff"], [60, 160, "#ffffff"], [0, 120, "#9AA2FF"],
    [0, 480, "#ffffff"], [60, 340, "#9AA2FF"], [60, 260, "#ffffff"], [0, 90, "#ffffff"],
  ];
  rows.forEach(([x, w, col], i) => {
    g.fillStyle = col; g.globalAlpha = col === "#ffffff" ? 0.75 : 0.95;
    roundRect(g, 70 + x, 70 + i * 42, w, 16, 8);
  });
  g.globalAlpha = 1;
  g.font = "bold 120px Archivo, Arial Black, sans-serif";
  g.fillStyle = "rgba(255,255,255,0.9)";
  g.textAlign = "right";
  g.fillText("R", 960, 590);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill();
}

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 2.6, 11.5);
  camera.lookAt(0, 0.9, 0);

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdfe3ff, metalness: 0, roughness: 0.08, transmission: 1, thickness: 0.6, ior: 1.45,
    clearcoat: 1, clearcoatRoughness: 0.05, attenuationColor: new THREE.Color(0x3b46f2), attenuationDistance: 3.5,
    specularIntensity: 1, envMapIntensity: 1.2,
  });
  const edge = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.9, roughness: 0.2 });

  const laptop = new THREE.Group();
  scene.add(laptop);

  // base
  const base = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.16, 2.8, 4, 0.08), glass);
  laptop.add(base);
  // keys (instanced)
  const keyGeo = new RoundedBoxGeometry(0.24, 0.05, 0.24, 2, 0.04);
  const keyMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.6, roughness: 0.25, thickness: 0.1 });
  const cols = 13, rowsN = 4;
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, cols * rowsN);
  const m = new THREE.Matrix4(); let k = 0;
  for (let r = 0; r < rowsN; r++) for (let c = 0; c < cols; c++) {
    m.makeTranslation(-1.68 + c * 0.28, 0.1, -1.05 + r * 0.29); keys.setMatrixAt(k++, m);
  }
  laptop.add(keys);
  // trackpad
  const pad = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.02, 0.7, 2, 0.01), keyMat);
  pad.position.set(0, 0.085, 0.85);
  laptop.add(pad);

  // lid hinged at the back edge
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.08, -1.4);
  laptop.add(hinge);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(4.2, 2.75, 0.1, 4, 0.05), glass);
  lid.position.set(0, 1.375, 0);
  hinge.add(lid);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.86, 2.4),
    new THREE.MeshBasicMaterial({ map: codeTexture(), transparent: true, opacity: 0.95, toneMapped: false })
  );
  screen.position.set(0, 1.375, 0.056);
  hinge.add(screen);
  const hingeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 16), edge);
  hingeBar.rotation.z = Math.PI / 2;
  hinge.add(hingeBar);

  // glowing ring behind — gives the glass something to bend
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.9, 0.07, 24, 160),
    new THREE.MeshBasicMaterial({ color: 0x6f78ff, toneMapped: false })
  );
  ring.position.set(0, 1.3, -2.6);
  scene.add(ring);
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.025, 16, 160),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, toneMapped: false })
  );
  ring2.position.copy(ring.position);
  scene.add(ring2);

  const light = new THREE.DirectionalLight(0xffffff, 1.4);
  light.position.set(3, 6, 4);
  scene.add(light);

  laptop.position.y = -0.4;
  laptop.rotation.set(0.15, -0.5, 0);

  // pointer follow
  let tx = 0, ty = 0;
  section.addEventListener("pointermove", (e) => {
    const r = section.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(section);

  let open = 0;       // lid opens as the section scrolls into view
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    const r = section.getBoundingClientRect();
    const target = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * 0.8)));
    open += (target - open) * 0.06;
    hinge.rotation.x = Math.PI / 2 - open * (Math.PI / 2 + 0.26);
    const idle = reduced ? 0 : 1;
    laptop.rotation.y += ((-0.5 + tx * 0.35 + Math.sin(t * 0.4) * 0.08 * idle) - laptop.rotation.y) * 0.05;
    laptop.rotation.x += ((0.15 + ty * 0.12) - laptop.rotation.x) * 0.05;
    laptop.position.y = -0.4 + Math.sin(t * 1.1) * 0.08 * idle;
    ring.rotation.z = t * 0.15 * idle;
    ring2.rotation.z = -t * 0.1 * idle;
    renderer.render(scene, camera);
  }
  frame();
  section.classList.add("laptop-ready");
}
