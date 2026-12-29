import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, BufferGeometry, CircleGeometry, Color,
  CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog, Group, HemisphereLight,
  IcosahedronGeometry, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Raycaster, RingGeometry, Scene,
  SphereGeometry, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { formatRange } from "../lib/format";
import { arrangeProjects } from "./content";
import { createCharacter, createRobot } from "./figures";
import {
  certificateTexture, contactTexture, labelTexture, leetcodeTexture, nameTexture, plaqueTexture, projectTexture,
  rugTexture, signTexture, skylineTexture, woodTexture,
} from "./textures";

const HALF_W = 13; // room half width (x)
const HALF_D = 12; // room half depth (z)
const WALL_H = 6.2;
const RADIUS = 0.42; // character collision radius
const WALK = 4.4;
const RUN = 7.2;
const HEADER = 72; // height of the menu bar in px; the picture is centred below it
const ACCENTS = ["#22d3ee", "#a78bfa", "#ffb454", "#5eead4", "#f472b6", "#93c5fd", "#fca5a5"];

// Where the character stands for each menu entry. yaw 0 looks north, -PI/2 east, PI/2 west, PI south.
const SPOTS = {
  intro: { x: 0, z: 3.6, yaw: 0, distance: 7.6, pitch: 0.2, r: 2.6 },
  projects: { x: -4.4, z: -6.4, yaw: 0, distance: 8.6 },
  skills: { x: 8.3, z: -5, yaw: -Math.PI / 2, distance: 7.4, r: 3 },
  stats: { x: 8, z: 4.4, yaw: -Math.PI / 2, distance: 7.2, r: 2.7 },
  journey: { x: -8.2, z: -4, yaw: Math.PI / 2, distance: 8.4, r: 4 },
  contact: { x: 6.6, z: 8.6, yaw: Math.PI, distance: 7, r: 2.3 },
  ai: { x: -7.2, z: 6.8, yaw: Math.PI / 2, distance: 5.6, r: 2.6 },
};

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Build the room and run it. The engine knows nothing about React:
 * `calm` (reduced motion) replaces camera glides and idle movement with instant cuts.
 * it reports `onNear(id|null)`, `onPick(id)`, `onMove()` and `onLook()` and is driven by the returned methods.
 */
export function createWorld(canvas, { touch, calm, startAt, onNear, onPick, onMove, onLook }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  let pixelRatio = Math.min(window.devicePixelRatio, touch ? 1.6 : 2);
  renderer.setPixelRatio(pixelRatio);

  const scene = new Scene();
  scene.background = new Color("#0a0d1c");
  scene.fog = new Fog("#0a0d1c", 26, 46);
  const camera = new PerspectiveCamera(50, 1, 0.1, 80);

  const colliders = []; // { minX, maxX, minZ, maxZ }
  const zones = []; // { id, x, z, r }
  const pickables = [];
  const spots = { ...SPOTS };

  // ---------- helpers ----------
  const standard = (color, options) => new MeshStandardMaterial({ color, roughness: 0.8, ...options });
  const screenMaterial = (map) => new MeshBasicMaterial({ map, toneMapped: false });
  const glass = (map) => new MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false });

  function add(parent, geometry, mat, x, y, z, { cast = true, receive = true, id } = {}) {
    const mesh = new Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    if (id) {
      mesh.userData.id = id;
      pickables.push(mesh);
    }
    return mesh;
  }
  const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
  const flat = { cast: false, receive: false };

  function collide(x, z, halfX, halfZ) {
    colliders.push({ minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ });
  }

  // ---------- lights ----------
  scene.add(new HemisphereLight("#b9c6ff", "#5a3d2a", 1.25));
  const sun = new DirectionalLight("#ffe3c0", 1.9);
  sun.position.set(6, 15, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 40 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const lamp = (color, power, x, y, z) => {
    const light = new PointLight(color, power, 14, 1.6);
    light.position.set(x, y, z);
    scene.add(light);
  };
  lamp("#38dcf5", 34, 0, 4, -9);
  lamp("#ffb066", 34, 10, 4, -4);
  lamp("#9d84ff", 34, -10, 4, 5.5);
  lamp("#ff8d6b", 26, 7, 4, 9);

  // ---------- shell ----------
  const wood = woodTexture();
  wood.repeat.set(4, 4);
  const floor = add(scene, new BoxGeometry(HALF_W * 2 + 0.6, 0.4, HALF_D * 2 + 0.6), standard("#ffffff", { map: wood, roughness: 0.55 }), 0, -0.2, 0, { cast: false });
  floor.receiveShadow = true;

  // Each wall is a group: local x runs along the wall (to the right when facing it), local z into the room.
  function makeWall(x, z, rotation, width, color) {
    const group = new Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotation;
    scene.add(group);
    add(group, new BoxGeometry(width, WALL_H, 0.3), standard(color, { roughness: 0.95 }), 0, WALL_H / 2, -0.15, { cast: false });
    add(group, new BoxGeometry(width, 0.9, 0.08), standard("#2a2350"), 0, 0.45, 0.04, { cast: false });
    add(group, new BoxGeometry(width, 0.06, 0.1), new MeshBasicMaterial({ color: "#7fe9f7", toneMapped: false }), 0, 0.93, 0.06, flat);
    group.updateMatrixWorld();
    return group;
  }
  const walls = {
    north: makeWall(0, -HALF_D, 0, HALF_W * 2, "#28305f"),
    east: makeWall(HALF_W, 0, -Math.PI / 2, HALF_D * 2, "#34295f"),
    west: makeWall(-HALF_W, 0, Math.PI / 2, HALF_D * 2, "#223a63"),
    south: makeWall(0, HALF_D, Math.PI, HALF_W * 2, "#2c2c5c"),
  };

  function sign(wall, text, color, x) {
    add(wall, new PlaneGeometry(5.4, 1.01), glass(signTexture(text, color)), x, 5.3, 0.12, flat);
  }
  function rug(x, z, size, inner, outer) {
    const mesh = add(scene, new CircleGeometry(size, 48), standard("#ffffff", { map: rugTexture(inner, outer), roughness: 1 }), x, 0.012, z, { cast: false });
    mesh.rotation.x = -Math.PI / 2;
  }
  function plant(x, z, scale = 1) {
    const group = new Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);
    scene.add(group);
    add(group, new CylinderGeometry(0.38, 0.28, 0.62, 20), standard("#e8dcc6"), 0, 0.31, 0);
    const leaf = standard("#3f9d6a", { roughness: 0.7 });
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const blade = add(group, new SphereGeometry(0.2, 10, 8), leaf, Math.cos(angle) * 0.34, 1.15 + (i % 3) * 0.28, Math.sin(angle) * 0.34);
      blade.scale.set(0.6, 2.1, 0.32);
      blade.rotation.set(Math.sin(angle) * 0.6, -angle, -Math.cos(angle) * 0.6);
    }
    collide(x, z, 0.4 * scale, 0.4 * scale);
    return group;
  }
  plant(-11.9, -10.9, 1.2);
  plant(11.9, -10.9, 1.2);
  plant(11.8, 10.9, 1.05);
  walls.south.attach(plant(-0.7, 11, 1.05)); // hides with the wall, so it never blocks the opening view

  // ---------- intro: hologram in the middle ----------
  rug(0, 2.6, 3.3, "#3a2c74", "#6b57c9");
  const pedestal = standard("#1a2148", { roughness: 0.4 });
  add(scene, new CylinderGeometry(1.15, 1.35, 0.42, 48), pedestal, 0, 0.21, 0.4, { id: "intro" });
  const halo = add(scene, new TorusGeometry(1.16, 0.035, 10, 64), new MeshBasicMaterial({ color: "#67e8f9", toneMapped: false }), 0, 0.43, 0.4, flat);
  halo.rotation.x = Math.PI / 2;
  collide(0, 0.4, 1.2, 1.2);
  const core = add(scene, new IcosahedronGeometry(0.62, 1), new MeshBasicMaterial({ color: "#67e8f9", wireframe: true, toneMapped: false }), 0, 1.5, 0.4, flat);
  const coreInner = add(scene, new IcosahedronGeometry(0.34, 0), new MeshStandardMaterial({ color: "#a78bfa", emissive: "#6d4df0", emissiveIntensity: 0.9, flatShading: true }), 0, 1.5, 0.4);
  const banner = new Group();
  banner.position.set(0, 3.5, 0.4);
  scene.add(banner);
  const bannerBack = new MeshBasicMaterial({ color: "#0b1130", transparent: true, opacity: 0.94 });

  // Floating dust
  const dust = new BufferGeometry();
  dust.setAttribute("position", new Float32BufferAttribute(Array.from({ length: 360 }, (_, i) =>
    i % 3 === 0 ? MathUtils.randFloatSpread(HALF_W * 2) : i % 3 === 1 ? MathUtils.randFloat(0.5, 6) : MathUtils.randFloatSpread(HALF_D * 2)), 3));
  const dustPoints = new Points(dust, new PointsMaterial({ color: "#bdeeff", size: 0.045, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }));
  scene.add(dustPoints);

  // ---------- chatbot robot ----------
  const robot = createRobot();
  robot.root.position.set(-10.2, 0, 6.8);
  robot.root.traverse((child) => {
    if (child.isMesh) {
      child.userData.id = "ai";
      pickables.push(child);
    }
  });
  scene.add(robot.root);
  rug(-10, 6.8, 1.7, "#2c2158", "#a78bfa");
  collide(-10.2, 6.8, 0.6, 0.6);
  sign(walls.west, "Ask my AI", "#a78bfa", -6.8);

  // ---------- south wall: window and sofa ----------
  add(walls.south, box(6.8, 3.5, 0.16, 0.08), standard("#e8dcc6"), 6.6, 3.1, 0.06);
  add(walls.south, new PlaneGeometry(6.4, 3.1), screenMaterial(skylineTexture()), 6.6, 3.1, 0.15, flat);
  add(walls.south, new BoxGeometry(0.1, 3.1, 0.06), standard("#e8dcc6"), 6.6, 3.1, 0.17);
  const sofa = standard("#d2693f", { roughness: 0.95 });
  add(walls.south, box(4.4, 0.55, 1.3, 0.16), sofa, 6.6, 0.42, 1.1);
  add(walls.south, box(4.4, 0.95, 0.42, 0.18), sofa, 6.6, 0.95, 0.6);
  for (const side of [-1, 1]) add(walls.south, box(0.42, 0.85, 1.3, 0.16), sofa, 6.6 + side * 2.2, 0.6, 1.1);
  add(walls.south, box(0.7, 0.6, 0.22, 0.1), standard("#5fd6e6"), 5.2, 0.98, 0.98).rotation.x = -0.25;
  collide(-6.6, HALF_D - 1.1, 2.5, 0.75);

  // ---------- contact: post box on the south wall ----------
  sign(walls.south, "Contact", "#ff8d6b", -6.6);
  const red = standard("#d5342c", { roughness: 0.45 });
  const post = new Group();
  post.position.set(-8.7, 0, 1.4);
  walls.south.add(post);
  add(post, new CylinderGeometry(0.56, 0.6, 0.3, 32), standard("#17161d"), 0, 0.15, 0, { id: "contact" });
  add(post, new CylinderGeometry(0.5, 0.5, 1.6, 32), red, 0, 1.1, 0, { id: "contact" });
  add(post, new CylinderGeometry(0.6, 0.6, 0.12, 32), red, 0, 1.94, 0, { id: "contact" });
  add(post, new SphereGeometry(0.55, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 2.0, 0, { id: "contact" }).scale.y = 0.45;
  add(post, box(0.52, 0.1, 0.12, 0.03), standard("#17161d"), 0, 1.58, 0.47, { id: "contact" });
  add(post, box(0.36, 0.42, 0.05, 0.02), standard("#f6efdf"), 0, 1.15, 0.49, { id: "contact" });
  add(walls.south, box(4, 2.3, 0.12, 0.05), standard("#5b3d2a"), -5.7, 2.75, 0.06, { id: "contact" });
  add(walls.south, new PlaneGeometry(3.8, 2.1), screenMaterial(contactTexture()), -5.7, 2.75, 0.14, { ...flat, id: "contact" });
  collide(8.7, HALF_D - 1.4, 0.6, 0.6);

  // ---------- floor markers and wall signs ----------
  const markers = [];
  function marker(id, x, z, color, r) {
    const ring = new Mesh(new RingGeometry(0.62, 0.74, 48), new MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: DoubleSide, toneMapped: false, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.03, z);
    scene.add(ring);
    markers.push({ id, ring });
    zones.push({ id, x, z, r });
  }
  zones.push({ id: "intro", ...SPOTS.intro });
  marker("skills", SPOTS.skills.x, SPOTS.skills.z, "#ffb454", SPOTS.skills.r);
  marker("stats", SPOTS.stats.x, SPOTS.stats.z, "#5eead4", SPOTS.stats.r);
  marker("journey", SPOTS.journey.x, SPOTS.journey.z, "#93c5fd", SPOTS.journey.r);
  marker("contact", SPOTS.contact.x, SPOTS.contact.z, "#ff8d6b", SPOTS.contact.r);
  marker("ai", SPOTS.ai.x, SPOTS.ai.z, "#a78bfa", SPOTS.ai.r);
  sign(walls.north, "Projects", "#22d3ee", 0);
  sign(walls.east, "Skills", "#ffb454", -5);
  sign(walls.east, "Live stats", "#5eead4", 4.4);
  sign(walls.west, "Journey", "#93c5fd", 4);

  // ---------- data-driven exhibits ----------
  function setSite(site) {
    const profile = site?.profile;
    add(banner, box(6.1, 1.6, 0.1, 0.05), bannerBack, 0, 0, -0.08, flat);
    const nameSign = add(banner, new PlaneGeometry(5.9, 1.475), glass(nameTexture(
      profile?.full_name ?? "Rakesh Prajapati",
      profile?.headline ?? "AI Engineer and Full-Stack Developer",
    )), 0, 0, 0, flat);
    nameSign.renderOrder = 2;
    if (!site) return;

    // Projects: six screens over a long console
    const { wall } = arrangeProjects(site.projects);
    const step = 3.35;
    const span = step * wall.length;
    add(walls.north, box(span, 0.8, 0.8, 0.08), standard("#4a3226"), 0, 0.4, 0.55);
    add(walls.north, box(span + 0.1, 0.08, 0.9, 0.03), standard("#7a5540"), 0, 0.84, 0.55);
    collide(0, -HALF_D + 0.55, span / 2, 0.5);
    wall.forEach((project, i) => {
      const x = (i - (wall.length - 1) / 2) * step;
      const accent = ACCENTS[i % ACCENTS.length];
      const id = `projects/${project.slug}`;
      add(walls.north, box(3.06, 2.1, 0.14, 0.06), standard("#0c0f1d", { roughness: 0.35 }), x, 2.75, 0.14, { id });
      add(walls.north, new PlaneGeometry(2.9, 1.93), screenMaterial(projectTexture(project, i, accent)), x, 2.75, 0.22, { ...flat, id });
      add(walls.north, box(0.9, 0.1, 0.4, 0.04), standard("#20263f"), x, 0.94, 0.62, { id });
      add(walls.north, new CylinderGeometry(0.1, 0.1, 0.06, 20), new MeshBasicMaterial({ color: accent, toneMapped: false }), x, 1.01, 0.62, { ...flat, id });
      spots[id] = { x, z: -9, yaw: 0, distance: 5.2 };
      marker(id, x, -9, accent, 1.75);
    });

    // Skills: a shelf with one cubby per category, one block per skill
    const categories = Object.entries(site.skills ?? {}).slice(0, 8);
    const columns = 4;
    const cell = { w: 1.95, h: 1.75 };
    const frame = standard("#7a5540");
    const shelf = new Group();
    shelf.position.set(-5, 0, 0);
    walls.east.add(shelf);
    add(shelf, box(columns * cell.w + 0.2, 0.3, 1.0, 0.04), frame, 0, 0.4, 0.5, { id: "skills" });
    add(shelf, box(columns * cell.w + 0.2, cell.h * 2 + 0.2, 0.08, 0.02), standard("#40291c"), 0, 0.5 + cell.h, 0.06, { id: "skills" });
    for (let row = 0; row <= 2; row++) add(shelf, box(columns * cell.w + 0.2, 0.1, 0.95, 0.03), frame, 0, 0.55 + row * cell.h, 0.5, { id: "skills" });
    for (let col = 0; col <= columns; col++) add(shelf, box(0.1, cell.h * 2, 0.95, 0.03), frame, (col - columns / 2) * cell.w, 0.55 + cell.h, 0.5, { id: "skills" });
    const cube = box(0.32, 0.32, 0.32, 0.06);
    categories.forEach(([category, names], i) => {
      const accent = ACCENTS[i % ACCENTS.length];
      const x = ((i % columns) - (columns - 1) / 2) * cell.w;
      const base = 0.6 + (i < columns ? cell.h : 0);
      add(shelf, new PlaneGeometry(1.7, 0.32), screenMaterial(labelTexture(category, accent)), x, base - 0.05, 1.04, { ...flat, id: "skills" });
      const blocks = standard(accent, { roughness: 0.4 });
      names.slice(0, 10).forEach((_, n) => {
        const block = add(shelf, cube, blocks, x + ((n % 4) - 1.5) * 0.4, base + 0.3 + Math.floor(n / 4) * 0.33, 0.5, { id: "skills" });
        block.rotation.y = ((n * 7) % 5) * 0.09 - 0.18;
      });
    });
    collide(HALF_W - 0.5, -5, 0.6, (columns * cell.w) / 2 + 0.1);

    // Journey: timeline of plaques, oldest first, with certificates underneath
    const items = [
      { when: "Aug 2023 – May 2027", title: "B.E. CSE (Cyber Security)", place: "Thakur College of Engg. & Technology" },
      ...[...(site.experience ?? [])].reverse().map((job) => ({
        when: formatRange(job.start_month, job.end_month), title: job.role, place: job.organization,
      })),
    ].slice(0, 5);
    const gap = 2.55;
    add(walls.west, new BoxGeometry(items.length * gap, 0.05, 0.05), new MeshBasicMaterial({ color: "#93c5fd", toneMapped: false }), 4, 4.45, 0.1, flat);
    items.forEach((item, i) => {
      const x = 4 + (i - (items.length - 1) / 2) * gap;
      add(walls.west, new SphereGeometry(0.11, 16, 12), new MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), x, 4.45, 0.12, flat);
      add(walls.west, box(2.3, 1.82, 0.1, 0.04), standard("#5b3d2a"), x, 3.25, 0.06, { id: "journey" });
      add(walls.west, new PlaneGeometry(2.14, 1.66), screenMaterial(plaqueTexture(item, ACCENTS[i % ACCENTS.length])), x, 3.25, 0.13, { ...flat, id: "journey" });
    });
    (site.certifications ?? []).filter((c) => c.kind === "certification").slice(0, 6).forEach((cert, i, list) => {
      const x = 4 + (i - (list.length - 1) / 2) * 1.8;
      add(walls.west, box(1.4, 1.02, 0.08, 0.03), standard("#c79a3b", { metalness: 0.4, roughness: 0.4 }), x, 1.62, 0.05, { id: "journey" });
      add(walls.west, new PlaneGeometry(1.28, 0.9), screenMaterial(certificateTexture(cert.name, cert.issuer)), x, 1.62, 0.11, { ...flat, id: "journey" });
    });
  }

  function setStats(stats) {
    const stand = new Group();
    stand.position.set(4.4, 0, 0);
    walls.east.add(stand);
    add(stand, box(3.9, 2.5, 0.14, 0.06), standard("#0c0f1d", { roughness: 0.35 }), 0, 3.3, 0.1, { id: "stats" });
    add(stand, new PlaneGeometry(3.7, 2.31), screenMaterial(leetcodeTexture(stats?.leetcode)), 0, 3.3, 0.18, { ...flat, id: "stats" });
    add(stand, box(5.2, 0.12, 1.5, 0.05), standard("#7a5540"), 0, 1.05, 1.5, { id: "stats" });
    for (const side of [-1, 1]) add(stand, box(0.16, 1, 1.2, 0.04), standard("#4a3226"), side * 2.3, 0.5, 1.5);
    collide(HALF_W - 1.5, 4.4, 0.85, 2.65);

    // GitHub contributions as a tiny city: one tower per day
    const days = stats?.github?.calendar?.days ?? [];
    if (!days.length) return;
    const city = new InstancedMesh(new BoxGeometry(0.075, 1, 0.13), new MeshStandardMaterial({ roughness: 0.4 }), days.length);
    const dummy = new Object3D();
    const [y, m, d] = days[0].date.split("-").map(Number);
    const offset = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const tones = ["#39406b", "#1fa9bf", "#22d3ee", "#a78bfa", "#ffb454"].map((c) => new Color(c));
    days.forEach((day, i) => {
      const slot = i + offset;
      const height = 0.05 + Math.min(day.count, 14) * 0.085;
      dummy.position.set((Math.floor(slot / 7) - 26) * 0.093, 1.12 + height / 2, 1.5 + ((slot % 7) - 3) * 0.17);
      dummy.scale.set(1, height, 1);
      dummy.updateMatrix();
      city.setMatrixAt(i, dummy.matrix);
      city.setColorAt(i, tones[day.count === 0 ? 0 : day.count <= 2 ? 1 : day.count <= 5 ? 2 : day.count <= 9 ? 3 : 4]);
    });
    city.castShadow = true;
    city.userData.id = "stats";
    pickables.push(city);
    stand.add(city);
  }

  // ---------- character ----------
  const character = createCharacter();
  scene.add(character.root);
  const position = new Vector3(SPOTS.intro.x, 0, SPOTS.intro.z);
  const focus = position.clone();
  let heading = 0; // faces the camera at the start
  let speed = 0;
  let waving = true;
  let yaw = SPOTS.intro.yaw;
  let yawTarget = yaw;
  let pitch = 0.5;
  let pitchTarget = SPOTS.intro.pitch;
  let distance = 12;
  let distanceTarget = SPOTS.intro.distance;
  if (startAt !== "intro") place(spots[startAt]);
  let near = null;
  let warp = null; // { spot, t }
  let squeeze = 0; // 0 to 1: a panel covers the bottom, so step back to keep the exhibit in view

  const blocked = (x, z) =>
    Math.abs(x) > HALF_W - RADIUS - 0.1 ||
    Math.abs(z) > HALF_D - RADIUS - 0.1 ||
    colliders.some((c) => x > c.minX - RADIUS && x < c.maxX + RADIUS && z > c.minZ - RADIUS && z < c.maxZ + RADIUS);

  // ---------- input ----------
  const keys = new Set();
  const stick = new Vector2();
  const inset = { side: 0, bottom: 0, x: 0, y: 0 };
  const pointers = new Map();
  let pinch = 0;
  let travelled = 0;
  let lookedAt = -10; // when the visitor last turned the view by hand
  const raycaster = new Raycaster();

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const ndc = new Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const isShown = (object) => {
      for (let o = object; o; o = o.parent) if (!o.visible) return false;
      return true;
    };
    return raycaster.intersectObjects(pickables, false).find((hit) => isShown(hit.object))?.object.userData.id ?? null;
  }
  function onPointerDown(event) {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    travelled = 0;
    pinch = 0;
  }
  function onPointerMove(event) {
    const last = pointers.get(event.pointerId);
    if (!last) {
      if (event.pointerType === "mouse") canvas.style.cursor = pick(event) ? "pointer" : "grab";
      return;
    }
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    travelled += Math.abs(dx) + Math.abs(dy);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) distanceTarget = MathUtils.clamp(distanceTarget * (pinch / gap), 4, 12);
      pinch = gap;
      return;
    }
    if (travelled < 6) return; // a tap, not a drag
    // Same swipe turns the view by the same amount on a small phone and a large monitor.
    const turn = (event.pointerType === "touch" ? 3.6 : 4.2) / Math.min(Math.max(width, 420), 1100);
    yawTarget -= dx * turn;
    pitchTarget = MathUtils.clamp(pitchTarget + dy * turn * 0.6, -0.1, 1.15);
    lookedAt = time;
    canvas.style.cursor = "grabbing";
    onLook();
  }
  function onPointerUp(event) {
    if (!pointers.delete(event.pointerId)) return;
    canvas.style.cursor = "grab";
    if (event.type === "pointerup" && travelled < 8 && pointers.size === 0) {
      const id = pick(event);
      if (id) onPick(id);
    }
  }
  function onWheel(event) {
    event.preventDefault();
    distanceTarget = MathUtils.clamp(distanceTarget + event.deltaY * 0.006, 4, 12);
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  const onContextMenu = (event) => event.preventDefault(); // right-button drag also looks around
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  // ---------- resize ----------
  let width = 1;
  let height = 1;
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.8 ? 66 : 50; // portrait phones need a wider view
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // ---------- frame ----------
  function place(spot) {
    position.set(spot.x, 0, spot.z);
    yawTarget = yaw + wrapAngle(spot.yaw - yaw);
    heading = spot === spots.intro ? 0 : spot.yaw + Math.PI;
    waving = spot === spots.intro;
    distanceTarget = spot.distance;
    pitchTarget = spot.pitch ?? 0.3;
  }

  function moveCharacter(dt) {
    let ix = stick.x + (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
    let iy = stick.y + (keys.has("up") ? 1 : 0) - (keys.has("down") ? 1 : 0);
    const size = Math.hypot(ix, iy);
    const wants = size > 0.12 && !warp;
    if (size > 1) {
      ix /= size;
      iy /= size;
    }
    const top = keys.has("run") || stick.length() > 0.96 ? RUN : WALK;
    speed += ((wants ? Math.min(size, 1) * top : 0) - speed) * Math.min(1, dt * 12);
    if (!wants) return;

    if (waving) {
      waving = false;
      pitchTarget = 0.36;
      distanceTarget = 7.4;
    }
    onMove();
    // Turn the camera gently while strafing, unless the visitor is steering it by hand.
    if (pointers.size === 0 && time - lookedAt > 1.2) yawTarget -= ix * dt * 1.15;
    const dx = -Math.sin(yaw) * iy + Math.cos(yaw) * ix;
    const dz = -Math.cos(yaw) * iy - Math.sin(yaw) * ix;
    heading += wrapAngle(Math.atan2(dx, dz) - heading) * Math.min(1, dt * 12);
    const length = Math.hypot(dx, dz) || 1;
    const nx = position.x + (dx / length) * speed * dt;
    const nz = position.z + (dz / length) * speed * dt;
    if (!blocked(nx, position.z)) position.x = nx;
    if (!blocked(position.x, nz)) position.z = nz;
  }

  const lookAt = new Vector3();
  function updateCamera(dt) {
    const ease = (rate) => (calm ? 1 : 1 - Math.exp(-rate * dt));
    yaw += (yawTarget - yaw) * ease(pointers.size ? 18 : 6);
    distance += (distanceTarget - distance) * ease(3.5);
    pitch += (pitchTarget - pitch) * ease(pointers.size ? 18 : 5);
    focus.lerp(position, ease(7));
    squeeze += (Math.min(inset.bottom / height / 0.6, 1) - squeeze) * ease(6);
    const reach = distance * (1 + squeeze * 0.7);
    const flatDistance = Math.cos(pitch) * reach;
    camera.position.set(focus.x + Math.sin(yaw) * flatDistance, 1.5 + Math.sin(pitch) * reach, focus.z + Math.cos(yaw) * flatDistance);
    lookAt.set(focus.x, 1.95 + squeeze * 0.75, focus.z);
    camera.lookAt(lookAt);

    // Slide the picture so an open panel never covers the character.
    inset.x += (inset.side / 2 - inset.x) * ease(6);
    inset.y += (inset.bottom / 2 - inset.y) * ease(6);
    camera.setViewOffset(width, height, inset.x, inset.y - HEADER / 2, width, height);

    // Doll-house view: hide any wall the camera is behind.
    walls.north.visible = camera.position.z > -HALF_D + 1.1;
    walls.south.visible = camera.position.z < HALF_D - 2;
    walls.east.visible = camera.position.x < HALF_W - 2.4;
    walls.west.visible = camera.position.x > -HALF_W + 0.6;
  }

  function findNear() {
    let best = null;
    let bestDistance = Infinity;
    for (const zone of zones) {
      const d = Math.hypot(zone.x - position.x, zone.z - position.z);
      if (d < zone.r && d < bestDistance) {
        best = zone.id;
        bestDistance = d;
      }
    }
    if (best !== near) {
      near = best;
      onNear(near);
    }
  }

  let previous = performance.now();
  let time = 0;
  let slowFrames = 0;
  let frames = 0;
  function frame(now) {
    const raw = (now - previous) / 1000;
    previous = now;
    const dt = MathUtils.clamp(raw, 0, 0.05);
    if (!calm) time += dt;

    // Lower the resolution once or twice if the device cannot keep up.
    frames += 1;
    if (raw > 0.03 && raw < 0.5 && !document.hidden) slowFrames += 1;
    if (frames === 90) {
      if (slowFrames > 50 && pixelRatio > 0.8) {
        pixelRatio = Math.max(0.75, pixelRatio * 0.75);
        renderer.setPixelRatio(pixelRatio);
        resize();
      }
      frames = 0;
      slowFrames = 0;
    }

    if (warp) {
      warp.t += dt * 4.5;
      if (warp.t >= 1 && warp.spot) {
        place(warp.spot);
        warp.spot = null;
      }
      const scale = Math.abs(1 - warp.t);
      character.root.scale.set(Math.max(scale, 0.02), 1 + (1 - Math.min(scale, 1)) * 0.5, Math.max(scale, 0.02));
      if (warp.t >= 2) {
        warp = null;
        character.root.scale.setScalar(1);
      }
    }

    moveCharacter(dt);
    character.root.position.copy(position);
    character.root.rotation.y = heading;
    character.update(dt, time, speed, waving);

    findNear();
    robot.update(time, near === "ai");
    const toPlayer = Math.atan2(position.x - robot.root.position.x, position.z - robot.root.position.z);
    robot.root.rotation.y += wrapAngle(toPlayer - robot.root.rotation.y) * Math.min(1, dt * 3);

    core.rotation.y = time * 0.5;
    core.rotation.x = time * 0.2;
    coreInner.rotation.y = -time * 0.8;
    coreInner.position.y = 1.5 + Math.sin(time * 1.6) * 0.06;
    dustPoints.rotation.y = time * 0.01;
    for (const { id, ring } of markers) {
      const active = id === near;
      ring.scale.setScalar(active ? 1.15 + Math.sin(time * 5) * 0.08 : 1);
      ring.material.opacity = active ? 1 : 0.6;
    }

    updateCamera(dt);
    // The name board greets visitors, then folds away so it never blocks the view of the walls.
    banner.rotation.y = yaw;
    const greet = near === "intro" && camera.position.distanceTo(banner.position) > 4 ? 1 : 0;
    const boardScale = banner.scale.x + (greet - banner.scale.x) * (1 - Math.exp(-(greet ? 6 : 16) * dt));
    banner.scale.setScalar(Math.max(boardScale, 0.001));
    banner.visible = boardScale > 0.02;
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);

  return {
    setSite,
    setStats,
    setKey(name, down) {
      if (down) keys.add(name);
      else keys.delete(name);
    },
    releaseKeys: () => keys.clear(),
    setStick: (x, y) => stick.set(x, y),
    /** Pixels covered by a panel: side > 0 on the right, side < 0 on the left. */
    setInset(side, bottom) {
      inset.side = side;
      inset.bottom = bottom;
    },
    goTo(id) {
      const spot = spots[id];
      if (!spot) return;
      if (Math.hypot(spot.x - position.x, spot.z - position.z) < 1.2) {
        yawTarget = yaw + wrapAngle(spot.yaw - yaw);
        distanceTarget = spot.distance;
        pitchTarget = spot.pitch ?? 0.3;
        return;
      }
      if (calm) place(spot);
      else warp = { spot, t: 0 };
    },
    getState: () => ({ x: position.x, z: position.z, yaw, near, pixelRatio, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    /** Run the simulation ahead without waiting for the screen (used by tests). */
    advance(seconds) {
      for (let t = 0; t < seconds; t += 0.033) frame(previous + 33);
      previous = performance.now();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("wheel", onWheel);
      scene.traverse((object) => {
        object.geometry?.dispose();
        for (const mat of [object.material].flat()) {
          mat?.map?.dispose();
          mat?.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
