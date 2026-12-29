import {
  CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const material = (color, roughness = 0.75) => new MeshStandardMaterial({ color, roughness });

function part(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** The visitor's character. Faces +z; `update` animates walking, idling and waving. */
export function createCharacter() {
  const root = new Group();
  const body = new Group();
  root.add(body);

  const skin = material("#b97f58");
  const hoodie = material("#16a5bd");
  const hoodieDark = material("#0d7f93");
  const jeans = material("#2b3560");
  const shoe = material("#f4f4f6", 0.5);
  const hair = material("#17120f", 0.6);
  const dark = material("#11131c", 0.4);

  // Torso, hood and pocket
  part(body, new RoundedBoxGeometry(0.62, 0.66, 0.4, 4, 0.15), hoodie, 0, 1.0, 0);
  part(body, new TorusGeometry(0.2, 0.085, 10, 20), hoodieDark, 0, 1.33, -0.03).rotation.x = Math.PI / 2;
  part(body, new RoundedBoxGeometry(0.36, 0.17, 0.06, 3, 0.03), hoodieDark, 0, 0.86, 0.2);

  // Backpack
  part(body, new RoundedBoxGeometry(0.44, 0.5, 0.2, 4, 0.08), material("#7c5cff"), 0, 1.03, -0.29);
  part(body, new RoundedBoxGeometry(0.3, 0.2, 0.08, 3, 0.03), material("#5d42cc"), 0, 0.92, -0.4);

  // Head
  const head = new Group();
  head.position.y = 1.4;
  body.add(head);
  part(head, new RoundedBoxGeometry(0.56, 0.54, 0.52, 6, 0.21), skin, 0, 0.27, 0);
  part(head, new RoundedBoxGeometry(0.62, 0.28, 0.58, 5, 0.13), hair, 0, 0.47, -0.03);
  part(head, new RoundedBoxGeometry(0.6, 0.4, 0.2, 4, 0.09), hair, 0, 0.33, -0.2);
  part(head, new RoundedBoxGeometry(0.42, 0.14, 0.16, 4, 0.06), hair, -0.07, 0.51, 0.23).rotation.z = 0.12;
  for (const side of [-1, 1]) {
    part(head, new SphereGeometry(0.037, 12, 10), dark, side * 0.12, 0.26, 0.255);
    part(head, new TorusGeometry(0.085, 0.013, 8, 22), dark, side * 0.12, 0.26, 0.268);
    part(head, new SphereGeometry(0.06, 10, 10), skin, side * 0.285, 0.25, 0);
  }
  part(head, new RoundedBoxGeometry(0.08, 0.016, 0.016, 2, 0.006), dark, 0, 0.27, 0.27);
  const smile = part(head, new TorusGeometry(0.065, 0.012, 6, 14, Math.PI), dark, 0, 0.145, 0.255);
  smile.rotation.z = Math.PI;

  const limb = (x, y) => {
    const pivot = new Group();
    pivot.position.set(x, y, 0);
    body.add(pivot);
    return pivot;
  };
  const arms = [-1, 1].map((side) => {
    const pivot = limb(side * 0.38, 1.24);
    part(pivot, new CapsuleGeometry(0.095, 0.36, 5, 12), hoodie, 0, -0.22, 0);
    part(pivot, new SphereGeometry(0.095, 12, 10), skin, 0, -0.5, 0);
    return pivot;
  });
  const legs = [-1, 1].map((side) => {
    const pivot = limb(side * 0.16, 0.7);
    part(pivot, new CapsuleGeometry(0.12, 0.34, 5, 12), jeans, 0, -0.28, 0);
    part(pivot, new RoundedBoxGeometry(0.23, 0.16, 0.37, 4, 0.07), shoe, 0, -0.61, 0.06);
    return pivot;
  });

  let phase = 0;
  let blend = 0;
  return {
    root,
    update(dt, time, speed, waving) {
      const moving = Math.min(speed / 4.2, 1.4);
      blend += (moving - blend) * Math.min(1, dt * 10);
      phase += dt * (5 + speed * 1.45);
      const swing = Math.sin(phase) * 0.75 * blend;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      arms[0].rotation.set(-swing * 0.85, 0, -0.1);
      arms[1].rotation.set(swing * 0.85, 0, 0.1);
      if (waving) {
        arms[1].rotation.set(0, 0, 2.55 + Math.sin(time * 7) * 0.28);
        head.rotation.z = Math.sin(time * 2) * 0.05;
      } else {
        head.rotation.z = 0;
      }
      body.position.y = Math.abs(Math.cos(phase)) * 0.07 * blend + Math.sin(time * 2) * 0.012 * (1 - Math.min(blend, 1));
      body.rotation.x = 0.07 * blend;
    },
  };
}

/** Hovering robot that stands for the AI chatbot. */
export function createRobot() {
  const root = new Group();
  const float = new Group();
  root.add(float);
  const white = material("#eef1fa", 0.35);
  const violet = material("#8b6cf6", 0.45);
  const glow = new MeshBasicMaterial({ color: "#7df3ff", toneMapped: false });

  part(float, new RoundedBoxGeometry(1.1, 0.86, 0.8, 6, 0.28), white, 0, 2.0, 0);
  part(float, new RoundedBoxGeometry(0.88, 0.56, 0.1, 5, 0.05), material("#0b1020", 0.2), 0, 2.0, 0.38);
  const eyes = [-1, 1].map((side) => part(float, new CapsuleGeometry(0.065, 0.1, 4, 12), glow, side * 0.2, 2.05, 0.44));
  const mouth = part(float, new TorusGeometry(0.09, 0.02, 6, 16, Math.PI), glow, 0, 1.87, 0.44);
  mouth.rotation.z = Math.PI;
  part(float, new CylinderGeometry(0.025, 0.025, 0.26, 8), violet, 0, 2.54, 0);
  part(float, new SphereGeometry(0.08, 14, 12), glow, 0, 2.7, 0);
  part(float, new RoundedBoxGeometry(0.8, 0.8, 0.6, 6, 0.27), white, 0, 1.12, 0);
  part(float, new RoundedBoxGeometry(0.32, 0.26, 0.06, 4, 0.03), violet, 0, 1.18, 0.3);
  part(float, new CylinderGeometry(0.22, 0.08, 0.2, 18), violet, 0, 0.64, 0);
  const arms = [-1, 1].map((side) => {
    const pivot = new Group();
    pivot.position.set(side * 0.5, 1.36, 0);
    float.add(pivot);
    part(pivot, new CapsuleGeometry(0.09, 0.34, 5, 12), violet, side * 0.05, -0.24, 0);
    return pivot;
  });

  return {
    root,
    update(time, near) {
      float.position.y = Math.sin(time * 1.8) * 0.09;
      const blink = time % 3.7 < 0.12 ? 0.12 : 1;
      for (const eye of eyes) eye.scale.y = blink;
      arms[0].rotation.z = -0.2;
      arms[1].rotation.z = near ? 2.5 + Math.sin(time * 8) * 0.3 : 0.2;
    },
  };
}
