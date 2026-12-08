// Wellington Avalanche (1 March 1910): two Great Northern trains trapped
// at Wellington, Washington, below Windy Mountain; nine days of snow,
// warm rain and thunder, then a slab swept both trains 150 feet into
// the Tye River gorge. 96 died, 23 pulled out alive. Respectful
// memorial: no bodies, no people shown in the avalanche or the wreck;
// rescuers, candles, flowers and the Iron Goat Trail carry the end.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 42 }, 2: { az: 42 }, 3: { az: 42 }, 4: { az: 42 }, 5: { az: 42 },
  6: { az: 165, el: 18 }, 7: { az: 42 }, 8: { az: 42 }, 9: { az: 165, el: 18 },
  10: { az: 165, el: 18 }, 11: { az: 42 }, 12: { az: 42 },
  13: { az: 165, el: 18 }, 14: { az: 42 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private mountain = new THREE.Group(); private analogy = new THREE.Group();
  private gorge = new THREE.Group(); private rescue = new THREE.Group();
  private memorial = new THREE.Group(); private shed = new THREE.Group();
  private trail = new THREE.Group();
  private trainA: THREE.Group | null = null; private trainB: THREE.Group | null = null;
  private trainC: THREE.Group | null = null; private plowWheel: THREE.Group | null = null;
  private slab: THREE.Group | null = null; private blanket: THREE.Group | null = null;
  private lightning: THREE.Group | null = null;
  private snowPts: THREE.Mesh[] = []; private rainPts: THREE.Mesh[] = [];
  private puffs: THREE.Mesh[] = []; private flames: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a");
    const brickM = M("brickRed", "#a85a48"), brickD = M("brickDark", "#8c4a3e");
    const pileM = M("fertPile", "#e6ddc8"), pileD = M("fertPileDark", "#cfc2a4");
    const sackM = M("sack", "#c9b183"), grassM = M("grassPlain", "#6aab4f");
    const dirtM = M("dirtPlain", "#8a6a4a"), ashM = M("ash", "#6e6a66"), craterM = M("craterDark", "#4e463e");
    const amber = new THREE.MeshBasicMaterial({ color: "#ffb84a" });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.0, 0.9) });

    const house = (G: THREE.Group, x: number, z: number, h: number, col: string, roofCol: string, broken = false) => {
      const hg = new THREE.Group(); hg.position.set(x, 0, z);
      hg.add(bx(M("house" + col, col), -2.4, 0, -2.0, 2.4, h, 2.0));
      const rf = mesh(new THREE.ConeGeometry(3.5, 2.0, 4), lam("roof" + roofCol, () => ({ map: roofHD(roofCol, false) })), 0, h + 1.0, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.1, 1, 0.85);
      if (broken) { rf.rotation.z = 0.28; rf.position.y = h + 0.45; rf.position.x = 0.7; }
      hg.add(rf);
      for (const wx of [-1.25, 1.25]) for (const wy of [0.35, 0.68])
        hg.add(bx(broken && wy > 0.5 ? black : glassSolid, wx - 0.45, h * wy, 2.0, wx + 0.45, h * wy + 1.1, 2.12));
      hg.add(bx(wood, -0.5, 0, 2.0, 0.5, 1.9, 2.12));
      G.add(hg); return hg;
    };
    const tree = (G: THREE.Group, x: number, z: number, s = 1) => {
      const tg = new THREE.Group(); tg.position.set(x, 0, z); tg.scale.setScalar(s);
      tg.add(cyl(M("trunk", "#7a5236"), 0.16, 0.24, 1.8, 0, 0.9, 0, 8));
      tg.add(sph(M("leafA", "#5d9c48"), 1.25, 0, 2.7, 0, 1, 1.1, 1));
      tg.add(sph(M("leafB", "#6cae52"), 0.9, 0.75, 2.1, 0.3));
      tg.add(sph(M("leafC", "#4f8c42"), 0.85, -0.75, 2.2, -0.25));
      G.add(tg);
    };
    const ground = (G: THREE.Group, mat: THREE.Material, y = -0.02) => {
      const g = mesh(new THREE.PlaneGeometry(240, 140), mat, 0, y, -25);
      g.rotation.x = -Math.PI / 2; g.castShadow = false; G.add(g);
    };
    const flowers = (G: THREE.Group, cx: number, cz: number, n = 22) => {
      const cols = ["#e8762a", "#e8b93a", "#c25a7a", "#f7f2e4", "#b54a52"];
      for (let i = 0; i < n; i++) {
        const fx = cx + ((i * 53) % 70) / 10 - 3.5, fz = cz + ((i * 37) % 30) / 10 - 1.5;
        G.add(cyl(M("stem", "#4f8c42"), 0.03, 0.03, 0.5, fx, 0.25, fz, 6));
        G.add(sph(M("flower" + (i % 5), cols[i % 5]), 0.17, fx, 0.58, fz));
      }
    };

    // ---------- Wellington mountain, depot, two trains (shots 1-7, 9, 10) ----------
    const snowM = M("snow", "#f4f7fb"), snowB = M("snowBlue", "#d7e4f2"), snowD = M("snowShade", "#b9cce4");
    const pineM = M("pine", "#2e5d46"), pineD = M("pineDark", "#234a38"), rockM = M("rock", "#7d7a72");
    const trainG = M("trainGreen", "#2e4a3e"), trainR = M("trainRed", "#7a3a34"), roofD = M("roofDark", "#3a3f47");
    const warmWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.45, 0.65) });
    const concrete = M("concrete", "#b5aca0"), riverM = M("river", "#4a7d9c");
    const pineTree = (G: THREE.Group, x: number, y: number, z: number, s = 1) => {
      const tg = new THREE.Group(); tg.position.set(x, y, z); tg.scale.setScalar(s);
      tg.add(cyl(M("trunk2", "#6a4a32"), 0.13, 0.2, 1.5, 0, 0.75, 0, 8));
      for (let i = 0; i < 3; i++) {
        const cone = mesh(new THREE.ConeGeometry(1.25 - i * 0.32, 1.9, 12), i % 2 ? pineD : pineM, 0, 1.9 + i * 1.05, 0);
        tg.add(cone);
        tg.add(sph(snowM, 0.55 - i * 0.1, 0.25, 2.45 + i * 1.05, 0.35, 1.2, 0.32, 1));
      }
      G.add(tg); return tg;
    };
    const track = (G: THREE.Group, z: number, y = 0) => {
      G.add(bx(M("ballast", "#8a8578"), -26, y, z - 0.95, 26, y + 0.22, z + 0.95));
      for (let i = 0; i < 34; i++) G.add(bx(wood, -25 + i * 1.5, y + 0.22, z - 0.85, -24.55 + i * 1.5, y + 0.36, z + 0.85));
      for (const rz of [-0.62, 0.62]) G.add(bx(steel, -26, y + 0.36, z + rz - 0.07, 26, y + 0.5, z + rz + 0.07));
      G.add(bx(snowM, -26, y + 0.05, z + 0.95, 26, y + 0.3, z + 1.5));
    };
    const wheel = (G: THREE.Group, x: number, y: number, z: number, r: number) => {
      const w = cyl(black, r, r, 0.18, x, y, z, 18); w.rotation.x = Math.PI / 2; G.add(w);
      const hub = cyl(red, r * 0.32, r * 0.32, 0.22, x, y, z, 12); hub.rotation.x = Math.PI / 2; G.add(hub);
    };
    const train = (G: THREE.Group, x: number, z: number, body: THREE.Material, cars: number, plow = false) => {
      const tg = new THREE.Group(); tg.position.set(x, 0.5, z);
      // locomotive
      tg.add(bx(black, -2.6, 0.55, -0.95, 2.6, 1.05, 0.95));
      const boiler = cyl(steelD, 0.78, 0.78, 3.4, -0.7, 1.85, 0, 18); boiler.rotation.z = Math.PI / 2; tg.add(boiler);
      tg.add(cyl(black, 0.3, 0.42, 1.15, -2.05, 3.0, 0, 12));
      tg.add(sph(steel, 0.42, -0.9, 2.72, 0));
      tg.add(bx(body, 1.15, 1.0, -1.05, 2.7, 3.35, 1.05));
      tg.add(bx(roofD, 1.0, 3.35, -1.2, 2.85, 3.62, 1.2));
      tg.add(bx(warmWin, 1.55, 2.35, 1.05, 2.3, 3.05, 1.14));
      tg.add(bx(snowM, -2.6, 2.58, -0.7, 0.9, 2.78, 0.7));
      const lamp = sph(glowMat, 0.3, -2.72, 1.95, 0); lamp.castShadow = false; tg.add(lamp);
      for (const wx of [-1.9, -0.4, 1.1, 2.25]) wheel(tg, wx, 0.55, 0.98, wx < 0 ? 0.62 : 0.5);
      if (plow) {
        const pw = new THREE.Group(); pw.position.set(-3.55, 1.35, 0);
        const disc = cyl(red, 1.25, 1.25, 0.35, 0, 0, 0, 24); disc.rotation.z = Math.PI / 2; pw.add(disc);
        for (let i = 0; i < 8; i++) {
          const blade = bx(steel, -0.22, -0.14, -0.14, 0.22, 1.18, 0.14);
          blade.position.set(0, 0, 0); blade.rotation.x = (i / 8) * Math.PI * 2;
          const holder = new THREE.Group(); holder.rotation.x = (i / 8) * Math.PI * 2;
          blade.position.y = 0.58; holder.add(blade); pw.add(holder);
        }
        tg.add(pw); this.plowWheel = pw;
        tg.add(bx(black, -3.1, 0.8, -0.8, -2.55, 1.9, 0.8));
      }
      // cars behind (to the right)
      for (let c = 0; c < cars; c++) {
        const cx = 5.0 + c * 4.35;
        tg.add(bx(body, cx - 2.0, 0.75, -1.02, cx + 2.0, 3.05, 1.02));
        const rf = mesh(new THREE.ConeGeometry(2.35, 0.85, 4), roofD, cx, 3.45, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.28, 1, 0.62); tg.add(rf);
        tg.add(bx(snowM, cx - 1.9, 3.62, -0.75, cx + 1.9, 3.82, 0.75));
        for (let wi = 0; wi < 4; wi++) tg.add(bx(warmWin, cx - 1.55 + wi * 0.92, 1.85, 1.02, cx - 0.95 + wi * 0.92, 2.6, 1.11));
        tg.add(bx(cream, cx - 2.0, 1.45, 1.02, cx + 2.0, 1.62, 1.09));
        for (const wx of [cx - 1.4, cx + 1.4]) wheel(tg, wx, 0.5, 1.0, 0.48);
      }
      G.add(tg); return tg;
    };
    {
      const G = this.mountain;
      ground(G, snowB);
      // Windy Mountain slope behind the depot
      const slope = mesh(new THREE.BoxGeometry(56, 1.4, 24), snowM, 0, 6.2, -14.5);
      slope.rotation.x = 0.60; G.add(slope);
      const slope2 = mesh(new THREE.BoxGeometry(56, 1.2, 18), snowB, -16, 4.2, -13);
      slope2.rotation.x = 0.52; slope2.rotation.z = 0.08; G.add(slope2);
      for (let i = 0; i < 9; i++) {
        const rx = -20 + i * 5.1, rz = -11 - (i % 3) * 2.6;
        G.add(sph(rockM, 0.9 + (i % 3) * 0.35, rx, 6.2 - (rz + 14.5) * 0.68, rz, 1.4, 0.55, 1));
      }
      for (let i = 0; i < 16; i++) {
        const px = -23 + i * 3.05 + (i % 2) * 0.8, pz = -9.5 - (i % 4) * 2.2;
        if (Math.abs(px) < 6.5 && pz > -13) continue; // keep slab face clear
        pineTree(G, px, Math.max(0.4, 6.2 - (pz + 14.5) * 0.68 - 0.4), pz, 0.95 + (i % 3) * 0.28);
      }
      // the slab: a distinct snow layer on the slope, cracks along its top
      const slab = new THREE.Group(); slab.position.set(0, 5.6, -12.6); slab.rotation.x = 0.60;
      slab.add(bx(snowM, -5.8, 0, -3.4, 5.8, 0.85, 3.4));
      slab.add(bx(snowD, -5.8, -0.4, 3.0, 5.8, 0.5, 3.7));
      for (let i = 0; i < 7; i++) {
        const cr = bx(M("slabCrack", "#5d7d9f"), -4.8 + i * 1.65, 0.86, -3.3, -4.58 + i * 1.65, 1.0, -1.4 + (i % 3) * 0.5);
        cr.rotation.y = (i % 2 ? 1 : -1) * 0.3; slab.add(cr);
      }
      G.add(slab); this.slab = slab;
      // depot + hotel + houses at the sides
      const depot = new THREE.Group(); depot.position.set(10.5, 0, -5.2);
      depot.add(bx(M("depotWall", "#a85a48"), -3.4, 0, -2.0, 3.4, 4.4, 2.0));
      const drf = mesh(new THREE.ConeGeometry(4.4, 2.0, 4), roofD, 0, 5.4, 0);
      drf.rotation.y = Math.PI / 4; drf.scale.set(1.12, 1, 0.72); depot.add(drf);
      depot.add(bx(snowM, -3.2, 5.9, -1.3, 3.2, 6.15, 1.3));
      for (const wx of [-2.2, 0, 2.2]) depot.add(bx(warmWin, wx - 0.55, 1.7, 2.0, wx + 0.55, 3.1, 2.1));
      depot.add(bx(wood, -3.9, 0.15, 2.0, 3.9, 0.45, 3.6)); // platform
      G.add(depot);
      house(G, -11.5, -5.5, 5.2, "#e8d9b8", "#8f4a3a");
      house(G, 16.5, -6.5, 5.8, "#d9c8a8", "#5a6a7a");
      house(G, -17, -6.8, 4.8, "#c9d4dc", "#8f4a3a");
      // snow caps on side houses
      G.add(bx(snowM, -13.6, 6.9, -6.9, -9.4, 7.15, -4.1));
      G.add(bx(snowM, 14.4, 7.5, -7.9, 18.6, 7.75, -5.1));
      track(G, -3.4); track(G, -0.6);
      // slide piles blocking both ends of the track
      for (const sx of [-13.5, 13.5]) for (const sz of [-3.4, -0.6]) {
        G.add(sph(snowM, 2.1, sx, 0.5, sz, 1.5, 0.75, 1.1));
        G.add(sph(snowB, 1.4, sx + (sx < 0 ? 1.6 : -1.6), 0.35, sz + 0.4, 1.3, 0.6, 1));
        const trunk = cyl(M("trunk3", "#6a4a32"), 0.14, 0.18, 3.4, sx, 1.0, sz - 0.5, 8);
        trunk.rotation.z = sx < 0 ? 1.15 : -1.15; G.add(trunk);
      }
      this.trainA = train(G, -3.6, -3.4, trainG, 3);
      this.trainB = train(G, -6.4, -0.6, trainR, 2, true);
      pineTree(G, -9.5, 0, 4.6, 1.15); pineTree(G, 9.8, 0, 4.8, 1.05);
      pineTree(G, -14, 0, 1.5, 1.3); pineTree(G, 14.5, 0, 1.2, 1.25);
      // falling snow + rain + avalanche puffs + lightning
      for (let i = 0; i < 70; i++) {
        const fl = sph(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9 }),
          0.07 + ((i * 37) % 10) / 90, 0, 0, 0);
        fl.castShadow = false; fl.layers.set(NOINK); this.snowPts.push(fl); G.add(fl);
      }
      for (let i = 0; i < 42; i++) {
        const dr = cyl(new THREE.MeshBasicMaterial({ color: "#9fd4f2", transparent: true, opacity: 0.75 }),
          0.025, 0.025, 0.85, 0, 0, 0, 5);
        dr.castShadow = false; dr.layers.set(NOINK); dr.rotation.z = 0.22; this.rainPts.push(dr); G.add(dr);
      }
      for (let i = 0; i < 20; i++) {
        const puff = sph(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.65 }), 0.6, 0, 0, 0);
        puff.castShadow = false; puff.layers.set(NOINK); this.puffs.push(puff); G.add(puff);
      }
      const bolt = new THREE.Group(); bolt.position.set(-6.5, 10.5, -13);
      for (let i = 0; i < 4; i++) {
        const seg = bx(glowMat, -0.14, -1.5, -0.14, 0.14, 0, 0.14);
        seg.position.set((i % 2 ? 0.55 : -0.2), -i * 1.35, 0); seg.rotation.z = i % 2 ? -0.5 : 0.42;
        seg.castShadow = false; bolt.add(seg);
      }
      bolt.visible = false; G.add(bolt); this.lightning = bolt;
      R.add(G);
    }

    // ---------- wet-blanket analogy: house roof (shot 8) ----------
    {
      const G = this.analogy;
      ground(G, snowB);
      G.add(bx(M("anaWall", "#f2dfc0"), -6.5, 0, -5.5, 6.5, 5.2, -1.5));
      const roof = mesh(new THREE.ConeGeometry(6.4, 3.6, 4), M("anaRoof", "#8f4a3a"), 0, 7.0, -3.5);
      roof.rotation.y = Math.PI / 4; roof.scale.set(1.22, 1, 0.78); G.add(roof);
      for (const wx of [-3.6, 3.6]) G.add(bx(warmWin, wx - 0.8, 2.0, -1.5, wx + 0.8, 3.7, -1.38));
      G.add(bx(wood, -0.65, 0, -1.5, 0.65, 2.6, -1.36));
      G.add(cyl(brickD, 0.55, 0.7, 2.6, 4.3, 8.0, -4.2, 12));
      // the wet blanket: heavy blue-grey slab lying on the steep roof face
      const blanket = new THREE.Group(); blanket.position.set(-0.6, 6.55, -0.55); blanket.rotation.x = 0.72;
      blanket.add(bx(M("blanket", "#5a7d9c"), -3.4, 0, -2.1, 3.4, 0.5, 2.1));
      blanket.add(bx(M("blanketStripe", "#c25a4a"), -3.4, 0.5, 1.45, 3.4, 0.62, 1.95));
      blanket.add(bx(M("blanketStripe2", "#e8d9b8"), -3.4, 0.5, 0.95, 3.4, 0.62, 1.3));
      for (let i = 0; i < 6; i++) blanket.add(sph(snowM, 0.5, -2.8 + i * 1.12, 0.62, -0.9 + (i % 2) * 0.8, 1.3, 0.4, 1));
      G.add(blanket); this.blanket = blanket;
      pineTree(G, -8.5, 0, 0.5, 1.25); pineTree(G, 8.5, 0, 0.5, 1.15);
      G.add(sph(snowM, 1.6, -5.5, 0.3, 2.2, 1.5, 0.55, 1));
      G.add(sph(snowM, 1.4, 5.8, 0.25, 2.4, 1.4, 0.5, 1));
      R.add(G);
    }

    // ---------- Tye River gorge: buried roofs only, no people (shot 11) ----------
    {
      const G = this.gorge;
      ground(G, snowB);
      const gslope = mesh(new THREE.BoxGeometry(54, 1.4, 20), snowM, 0, 6.0, -15);
      gslope.rotation.x = 0.58; G.add(gslope);
      for (let i = 0; i < 10; i++) {
        const px = -20 + i * 4.4, pz = -10 - (i % 3) * 2.4;
        pineTree(G, px, Math.max(0.3, 6.0 - (pz + 15) * 0.65 - 0.4), pz, 1.05 + (i % 3) * 0.28);
      }
      G.add(bx(riverM, -1.7, 0.02, -12, 1.7, 0.22, 9));
      G.add(bx(M("riverFoam", "#cfe6f2"), -1.7, 0.22, -7, -0.9, 0.32, 7));
      G.add(bx(M("riverFoam2", "#cfe6f2"), 0.9, 0.22, -10, 1.7, 0.32, 4));
      pineTree(G, -8.6, 0, 2.6, 1.25); pineTree(G, 8.8, 0, 2.2, 1.15);
      // deep snow mounds with train roofs just showing
      const buried = (x: number, z: number, body: THREE.Material, tilt: number) => {
        const bg = new THREE.Group(); bg.position.set(x, 0.55, z); bg.rotation.z = tilt;
        bg.add(bx(body, -2.6, -0.4, -1.05, 2.6, 1.15, 1.05));
        const rf = mesh(new THREE.ConeGeometry(2.9, 0.95, 4), roofD, 0, 1.55, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.25, 1, 0.62); bg.add(rf);
        bg.add(bx(snowM, -2.5, 1.75, -0.85, 2.5, 2.05, 0.85));
        for (let wi = 0; wi < 3; wi++) bg.add(bx(black, -1.7 + wi * 1.5, 0.35, 1.05, -0.95 + wi * 1.5, 1.0, 1.13));
        G.add(bg);
        G.add(sph(snowM, 2.6, x, -0.15, z + 1.6, 1.6, 0.62, 1.1));
        G.add(sph(snowB, 2.0, x - 2.4, -0.2, z + 0.8, 1.4, 0.55, 1));
      };
      buried(-4.9, -3.4, trainG, 0.10);
      buried(4.9, -5.4, trainR, -0.13);
      buried(0.4, -8.6, trainG, 0.05);
      for (let i = 0; i < 12; i++) {
        const px = -9 + ((i * 61) % 180) / 10, pz = -1 - ((i * 37) % 70) / 10;
        const plank = bx(wood, px - 0.9, 0.12, pz, px + 0.9, 0.3, pz + 0.35);
        plank.rotation.y = i * 1.13; G.add(plank);
        G.add(sph(snowM, 0.8 + (i % 3) * 0.3, px + 1.2, 0.05, pz + 0.7, 1.4, 0.45, 1));
      }
      pineTree(G, -10.5, 2.2, -6, 1.3); pineTree(G, 10.5, 2.2, -6.5, 1.25);
      pineTree(G, -13, 3.4, -10, 1.45); pineTree(G, 13, 3.4, -10.5, 1.4);
      R.add(G);
    }

    // ---------- rescue in the storm (shot 12) ----------
    {
      const G = this.rescue;
      ground(G, snowB);
      const slope = mesh(new THREE.BoxGeometry(52, 1.3, 20), snowM, 0, 5.6, -14);
      slope.rotation.x = 0.56; G.add(slope);
      for (let i = 0; i < 10; i++) {
        const px = -20 + i * 4.4, pz = -9.5 - (i % 3) * 2.4;
        pineTree(G, px, Math.max(0.3, 5.6 - (pz + 14) * 0.62 - 0.4), pz, 1.0 + (i % 3) * 0.25);
      }
      G.add(sph(snowM, 3.2, -5.6, 0.1, -3.4, 1.7, 0.7, 1.15));
      G.add(sph(snowM, 2.8, 5.8, 0.05, -3.8, 1.6, 0.65, 1.1));
      G.add(sph(snowB, 2.2, 0, -0.1, -5.2, 1.8, 0.6, 1));
      // a train roof edge showing through the snow behind the rescuers
      G.add(bx(trainG, -3.4, 0.5, -5.6, 3.4, 1.7, -4.2));
      G.add(bx(snowM, -3.5, 1.7, -5.7, 3.5, 2.05, -4.1));
      // sled with blankets + lanterns + shovels
      const sled = new THREE.Group(); sled.position.set(3.9, 0.18, 1.8); sled.rotation.y = -0.35;
      sled.add(bx(wood, -1.7, 0.28, -0.75, 1.7, 0.5, 0.75));
      for (const rz of [-0.62, 0.62]) sled.add(bx(steelD, -1.95, 0, rz - 0.07, 1.95, 0.16, rz + 0.07));
      sled.add(sph(M("blanketRed", "#b54a52"), 0.85, -0.5, 0.72, 0, 1.5, 0.55, 0.95));
      sled.add(sph(M("blanketBlue", "#5a7d9c"), 0.8, 0.75, 0.68, 0.1, 1.35, 0.5, 0.9));
      G.add(sled);
      for (const [lx, lz] of [[-4.4, 1.6], [0.2, 2.6], [5.6, 0.6]] as const) {
        G.add(bx(black, lx - 0.22, 0, lz - 0.22, lx + 0.22, 0.85, lz + 0.22));
        const fl = sph(glowMat, 0.2, lx, 0.48, lz); fl.castShadow = false; G.add(fl);
        G.add(bx(black, lx - 0.3, 0.85, lz - 0.3, lx + 0.3, 1.0, lz + 0.3));
      }
      for (const sx of [-6.2, -2.2, 6.4]) {
        const handle = cyl(wood, 0.06, 0.06, 2.2, sx, 0.95, 0.9, 8); handle.rotation.z = sx < 0 ? 0.42 : -0.42; G.add(handle);
        G.add(bx(steel, sx + (sx < 0 ? -0.5 : 0.5) - 0.34, 0.05, 0.78, sx + (sx < 0 ? -0.5 : 0.5) + 0.34, 0.62, 1.02));
      }
      pineTree(G, -9.5, 0, 3.2, 1.15); pineTree(G, 9.8, 0, 3.4, 1.05);
      R.add(G);
    }

    // ---------- memorial (shot 13) ----------
    {
      const G = this.memorial;
      ground(G, snowB);
      G.add(bx(M("memPath2", "#d7e4f2"), -2.6, 0, -4, 2.6, 0.14, 12));
      G.add(bx(stone, -3.2, 0, -5.2, 3.2, 0.7, -1.4));
      G.add(bx(cream, -2.5, 0.7, -4.7, 2.5, 1.25, -1.9));
      const ob = cyl(M("obelisk2", "#9a9284"), 0.55, 1.05, 6.4, 0, 4.45, -3.3, 4);
      ob.rotation.y = Math.PI / 4; G.add(ob);
      const obTip = mesh(new THREE.ConeGeometry(0.78, 1.15, 4), M("obeliskTip2", "#8a8274"), 0, 8.2, -3.3);
      obTip.rotation.y = Math.PI / 4; G.add(obTip);
      G.add(bx(snowM, -0.55, 8.62, -3.85, 0.55, 8.82, -2.75));
      G.add(bx(M("plaque2", "#5a5148"), -0.85, 1.55, -2.28, 0.85, 2.75, -2.12));
      const wreath = mesh(new THREE.TorusGeometry(0.72, 0.24, 10, 24), pineM, 0, 1.35, -1.55);
      wreath.rotation.x = 0.5; G.add(wreath);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        G.add(sph(M("wreathFlowerB" + (i % 3), ["#e8762a", "#f7f2e4", "#c25a7a"][i % 3]), 0.17,
          Math.cos(a) * 0.72, 1.35 + Math.sin(a) * 0.62, -1.38));
      }
      for (let i = 0; i < 10; i++) {
        const cx = (i % 2 ? 1 : -1) * (1.7 + (i % 3) * 0.5), cz = 0.5 + Math.floor(i / 2) * 1.5;
        G.add(cyl(glassSolid, 0.2, 0.22, 0.55, cx, 0.28, cz, 10));
        const flame = sph(glowMat, 0.13, cx, 0.64, cz, 0.8, 1.4, 0.8);
        flame.castShadow = false; this.flames.push(flame); G.add(flame);
      }
      flowers(G, -4.6, 0.5, 20); flowers(G, 4.6, 0.5, 20); flowers(G, 0, -0.6, 16);
      const slope = mesh(new THREE.BoxGeometry(52, 1.3, 18), snowM, 0, 5.2, -15);
      slope.rotation.x = 0.54; G.add(slope);
      for (let i = 0; i < 9; i++) {
        const px = -19 + i * 4.7, pz = -10 - (i % 3) * 2.2;
        pineTree(G, px, Math.max(0.3, 5.2 - (pz + 15) * 0.6 - 0.4), pz, 1.05 + (i % 3) * 0.25);
      }
      pineTree(G, -7.5, 0, -2.5, 1.2); pineTree(G, 7.5, 0, -2.5, 1.15);
      R.add(G);
    }

    // ---------- snowsheds + new Cascade Tunnel (shot 14) ----------
    {
      const G = this.shed;
      ground(G, snowB);
      const slope = mesh(new THREE.BoxGeometry(54, 1.4, 22), snowM, 0, 6.4, -15);
      slope.rotation.x = 0.58; G.add(slope);
      for (let i = 0; i < 11; i++) {
        const px = -21 + i * 4.2, pz = -10.5 - (i % 3) * 2.4;
        pineTree(G, px, Math.max(0.3, 6.4 - (pz + 15) * 0.65 - 0.4), pz, 1.0 + (i % 3) * 0.28);
      }
      track(G, 0.6);
      // concrete snowshed: heavy roof on pillars carrying slides over the rails
      const shedG = new THREE.Group(); shedG.position.set(-8.8, 0, 0.6);
      for (let i = 0; i < 5; i++) shedG.add(bx(concrete, -6 + i * 3 - 0.32, 0, 2.3, -6 + i * 3 + 0.32, 4.6, 2.9));
      shedG.add(bx(concrete, -7.6, 0, -3.1, 7.6, 5.2, -2.3));
      const shedRoof = bx(concrete, -7.9, 4.6, -3.2, 7.9, 5.5, 3.2);
      shedRoof.rotation.x = 0.10; shedG.add(shedRoof);
      shedG.add(bx(snowM, -7.9, 5.5, -3.0, 7.9, 6.05, 2.6));
      G.add(shedG);
      // tunnel portal in the mountain face, train emerging
      const portal = new THREE.Group(); portal.position.set(10.8, 0, -3.4);
      portal.add(bx(rockM, -4.6, 0, -1.6, 4.6, 8.6, 0.4));
      portal.add(bx(concrete, -3.1, 0, 0.4, 3.1, 6.4, 1.0));
      portal.add(bx(black, -2.15, 0, 0.95, 2.15, 4.9, 1.15));
      const arch = cyl(black, 2.15, 2.15, 0.25, 0, 4.9, 1.05, 24);
      arch.rotation.x = Math.PI / 2; portal.add(arch);
      portal.add(bx(snowM, -4.6, 8.6, -1.4, 4.6, 9.05, 0.5));
      G.add(portal);
      this.trainC = train(G, 1.8, 0.6, trainG, 2);
      pineTree(G, -13.5, 0, 3.6, 1.2); pineTree(G, 14.5, 0, 3.2, 1.1);
      R.add(G);
    }

    // ---------- Iron Goat Trail today (shot 15) ----------
    {
      const G = this.trail;
      ground(G, grassM);
      G.add(bx(M("trailPath", "#b3a284"), -2.4, 0, -12, 2.4, 0.16, 13));
      for (let i = 0; i < 9; i++) G.add(bx(wood, -1.9, 0.16, -10 + i * 2.6, 1.9, 0.3, -9.55 + i * 2.6));
      const slope = mesh(new THREE.BoxGeometry(54, 1.4, 22), M("trailHill", "#6e9c5a"), 0, 6.0, -16);
      slope.rotation.x = 0.56; G.add(slope);
      G.add(sph(snowM, 7, -8, 9.6, -19, 1.7, 0.42, 1));
      G.add(sph(snowM, 6, 9, 10.2, -20, 1.6, 0.4, 1));
      for (let i = 0; i < 12; i++) {
        const px = -21 + i * 3.9, pz = -9.5 - (i % 3) * 2.6;
        pineTree(G, px, Math.max(0.3, 6.0 - (pz + 16) * 0.62 - 0.4), pz, 1.1 + (i % 3) * 0.3);
      }
      // old snowshed ruin: concrete pillars and a fallen roof slab
      for (let i = 0; i < 4; i++) G.add(bx(concrete, -9.5 + i * 2.8, 0, -4.6, -8.6 + i * 2.8, 3.9 - (i === 3 ? 1.1 : 0), -3.8));
      const fallen = bx(concrete, -10.2, 0.25, -2.6, -2.2, 0.95, -0.9);
      fallen.rotation.z = 0.07; G.add(fallen);
      // memorial marker with candles and flowers beside the trail
      G.add(bx(stone, 1.9, 0, -3.4, 4.1, 0.6, -1.8));
      const marker = cyl(M("marker", "#9a9284"), 0.42, 0.8, 3.6, 3.0, 2.4, -2.6, 4);
      marker.rotation.y = Math.PI / 4; G.add(marker);
      G.add(bx(M("plaque3", "#5a5148"), 2.45, 1.15, -1.95, 3.55, 2.05, -1.82));
      const wreath2 = mesh(new THREE.TorusGeometry(0.55, 0.19, 10, 24), pineM, 3.0, 0.95, -1.6);
      wreath2.rotation.x = 0.5; G.add(wreath2);
      for (let i = 0; i < 6; i++) {
        const cx = 1.9 + (i % 3) * 1.1, cz = -0.6 + Math.floor(i / 3) * 1.3;
        G.add(cyl(glassSolid, 0.18, 0.2, 0.5, cx, 0.25, cz, 10));
        const flame = sph(glowMat, 0.12, cx, 0.58, cz, 0.8, 1.4, 0.8);
        flame.castShadow = false; this.flames.push(flame); G.add(flame);
      }
      flowers(G, 3.0, 0.9, 18); flowers(G, -4.8, 1.2, 16);
      pineTree(G, -7.8, 0, 2.8, 1.3); pineTree(G, 8.6, 0, 2.4, 1.2);
      pineTree(G, -11, 0, -1, 1.4); pineTree(G, 11.5, 0, -1.5, 1.35);
      const b = new Batch();
      for (let i = 0; i < 8; i++) prop(b, kit, i % 3 ? "tree_cone" : "tree_oak", -24 + i * 6.8, 0, -14 - (i % 3) * 3, 7 + (i % 4));
      b.build(G, false);
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = true;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.mountain.visible = id <= 7 || id === 9 || id === 10;
    this.analogy.visible = id === 8;
    this.gorge.visible = id === 11;
    this.rescue.visible = id === 12;
    this.memorial.visible = id === 13;
    this.shed.visible = id === 14;
    this.trail.visible = id === 15;
    // slab: still in the hook, creeps on "Unluckily", breaks loose on "slab" (33.674)
    if (this.slab) {
      const creep = id === 7 ? smooth((tau - 22.156) / 2.2) * 0.35 : 0;
      const slide = id === 10 ? smooth((tau - 33.674) / 2.6) : 0;
      const d = creep + slide * 7.5;
      this.slab.position.set(0, 5.6 - d * 0.68, -12.6 + d * 0.82);
      this.slab.rotation.x = 0.60 - slide * 0.22;
      this.slab.visible = id !== 10 || slide < 0.98;
    }
    // trains: held fast, then swept toward the gorge in shot 10 (distant, no people shown)
    const swept = id === 10 ? smooth((tau - 34.767) / 2.4) : 0;
    if (this.trainA) {
      this.trainA.position.set(-3.6 - swept * 2.2, 0.5 - swept * 2.6, -3.4 + swept * 3.6);
      this.trainA.rotation.z = swept * 0.16; this.trainA.rotation.x = swept * 0.10;
      this.trainA.visible = swept < 0.96;
    }
    if (this.trainB) {
      this.trainB.position.set(-6.4 - swept * 1.6, 0.5 - swept * 2.9, -0.6 + swept * 3.8);
      this.trainB.rotation.z = -swept * 0.13; this.trainB.rotation.x = swept * 0.12;
      this.trainB.visible = swept < 0.96;
    }
    if (this.plowWheel) this.plowWheel.rotation.x = id === 5 ? t * 7.5 : id === 1 ? t * 2.0 : 0;
    // wet blanket slips slowly down the roof in shot 8
    if (this.blanket) {
      const slip = id === 8 ? smooth((tau - 26.986) / 1.15) : 0;
      this.blanket.position.set(-0.6, 6.55 - slip * 1.55, -0.55 + slip * 1.35);
      this.blanket.rotation.x = 0.72 - slip * 0.30;
    }
    // falling snow (blizzard shots), rain (warm storm), avalanche/plow puffs
    const snowing = id <= 6 || id === 12;
    this.snowPts.forEach((fl, i) => {
      fl.visible = snowing && this.mountain.visible;
      if (!fl.visible) return;
      const cyc = (t * (0.16 + (i % 5) * 0.035) + i / 70) % 1;
      fl.position.set(-13 + ((i * 53) % 260) / 10 + Math.sin(t * 1.7 + i) * 0.55, 11.5 - cyc * 11.5, -7 + ((i * 37) % 110) / 10);
      (fl.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.sin(cyc * Math.PI);
    });
    const raining = (id === 7 && tau > 22.156) || id === 9;
    this.rainPts.forEach((dr, i) => {
      dr.visible = raining;
      if (!dr.visible) return;
      const cyc = (t * 0.85 + i / 42) % 1;
      dr.position.set(-12 + ((i * 61) % 240) / 10, 10.5 - cyc * 10.5, -6 + ((i * 41) % 100) / 10);
      (dr.material as THREE.MeshBasicMaterial).opacity = 0.75 * Math.sin(cyc * Math.PI);
    });
    this.puffs.forEach((puff, i) => {
      const t0 = id === 10 ? 33.674 : id === 5 ? 12.768 : id === 1 ? 1.75 : -99;
      const dur = id === 10 ? 3.6 : 2.2;
      const u = (tau - t0) / dur;
      puff.visible = u >= 0 && u < 1 && this.mountain.visible;
      if (!puff.visible) return;
      const a = (i / 20) * Math.PI * 2;
      const baseY = id === 10 ? 4.6 - u * 3.4 : 1.6;
      const baseZ = id === 10 ? -9.5 + u * 8.5 : id === 5 ? 1.2 : -3.5;
      puff.position.set(Math.cos(a) * (1.2 + u * (id === 10 ? 7.5 : 3.2)), baseY + u * 1.8 + Math.sin(i * 2.1) * 0.6,
        baseZ + Math.sin(a) * (0.7 + u * 2.2));
      puff.scale.setScalar(0.7 + u * (id === 10 ? 3.4 : 1.8));
      (puff.material as THREE.MeshBasicMaterial).opacity = 0.68 * (1 - u * 0.75);
    });
    // lightning on "thunder" and as the slab breaks
    if (this.lightning) {
      const flashAt = (t0: number) => tau >= t0 && tau < t0 + 0.34 && Math.floor((tau - t0) * 30) % 2 === 0;
      this.lightning.visible = (id === 9 && flashAt(29.841)) || (id === 10 && flashAt(33.674));
    }
    // candle flames at the memorial and on the trail
    this.flames.forEach((fl, i) => {
      fl.visible = id === 13 || id === 15;
      if (fl.visible) fl.scale.set(0.8, 1.4 + Math.sin(t * 9 + i * 2.6) * 0.28, 0.8);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
