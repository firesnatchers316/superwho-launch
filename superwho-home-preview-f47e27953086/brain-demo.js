// SuperWho glass brain + neural galaxy.
// Brain mesh: Anatomical Human Brain, CC0 1.0, https://mint.gg/free-3d-models/anatomical-human-brain
// Renderer: Three.js, MIT, https://github.com/mrdoob/three.js
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

var MODEL_LOCAL = "brain.glb";
var MODEL_B64 = "brain.glb.b64";
var MODEL_CDN = "https://cdn.mint.gg/owned-artifacts/3d9baedfa0048146c5822d10afe9e1b92935e15fc7d230970c889ad32eab848c";

var state = { speaking: false, thinking: false, listening: false };
var views = [];
var sharedMesh = null;
var started = false;
var lastT = 0;

function prefersReduce() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
}

function hasWebGL() {
  try {
    var c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl") || c.getContext("experimental-webgl"));
  } catch (e) { return false; }
}

function glassMaterial(normalMap) {
  var mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#f7f1e0"),
    metalness: 0.02,
    roughness: 0.1,
    transmission: 0.94,
    thickness: 1.55,
    ior: 1.42,
    attenuationColor: new THREE.Color("#e8c56a"),
    attenuationDistance: 0.55,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    specularIntensity: 1,
    iridescence: 0.18,
    iridescenceIOR: 1.3,
    envMapIntensity: 1.55,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide
  });
  if (normalMap) {
    mat.normalMap = normalMap;
    mat.normalScale = new THREE.Vector2(0.7, 0.7);
  }
  return mat;
}

function proceduralBrain() {
  var group = new THREE.Group();
  var mat = glassMaterial();
  function hemi(sign) {
    var geo = new THREE.SphereGeometry(0.72, 48, 36);
    var pos = geo.attributes.position;
    var v = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      var folds = Math.sin(v.x * 14) * Math.sin(v.y * 16) * 0.045 + Math.sin(v.z * 18 + v.y * 8) * 0.03;
      v.multiplyScalar(1 + folds);
      if (sign < 0 && v.x > 0.02) v.x = 0.02 - (v.x - 0.02) * 0.15;
      if (sign > 0 && v.x < -0.02) v.x = -0.02 - (v.x + 0.02) * 0.15;
      v.x += sign * 0.08;
      v.y += 0.08;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }
  group.add(hemi(-1));
  group.add(hemi(1));
  var cere = new THREE.SphereGeometry(0.32, 32, 24);
  var cpos = cere.attributes.position;
  var cv = new THREE.Vector3();
  for (var j = 0; j < cpos.count; j++) {
    cv.fromBufferAttribute(cpos, j);
    cv.y *= 0.7;
    cv.z *= 0.9;
    var ridges = Math.sin(cv.x * 28) * Math.sin(cv.z * 22) * 0.03;
    cv.multiplyScalar(1 + ridges);
    cpos.setXYZ(j, cv.x, cv.y - 0.42, cv.z - 0.35);
  }
  cere.computeVertexNormals();
  group.add(new THREE.Mesh(cere, mat));
  var curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.55, -0.05),
    new THREE.Vector3(0, -0.85, 0.05),
    new THREE.Vector3(0.02, -1.15, 0.12),
    new THREE.Vector3(-0.04, -1.45, 0.02),
    new THREE.Vector3(-0.02, -1.85, -0.16)
  ]);
  var stem = new THREE.TubeGeometry(curve, 48, 0.11, 16, false);
  group.add(new THREE.Mesh(stem, mat));
  return group;
}

function fitGroup(group) {
  // Center the mesh upright (stem down as authored), same framing as the dashboard orb.
  var box = new THREE.Box3().setFromObject(group);
  var size = box.getSize(new THREE.Vector3());
  var center = box.getCenter(new THREE.Vector3());
  group.position.sub(center);
  var max = Math.max(size.x, size.y, size.z) || 1;
  group.scale.setScalar(1.4 / max);
  group.position.set(0, 0, 0);
}

function makeNeuralField(isMini, isMobile) {
  var g = new THREE.Group();
  var count = isMini ? 28 : (isMobile ? 56 : 110);
  var radius = isMini ? 1.15 : 1.35;
  var nodes = [];
  var rnd = function (s) {
    var x = Math.sin(s * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  for (var i = 0; i < count; i++) {
    var u = rnd(i + 1);
    var v = rnd(i + 17);
    var th = 2 * Math.PI * u;
    var ph = Math.acos(2 * v - 1);
    var r = radius * (0.82 + 0.22 * rnd(i + 31));
    nodes.push(new THREE.Vector3(
      r * Math.sin(ph) * Math.cos(th),
      r * Math.cos(ph) * 0.9,
      r * Math.sin(ph) * Math.sin(th)
    ));
  }
  var pts = new Float32Array(count * 3);
  var pcols = new Float32Array(count * 3);
  var gold = new THREE.Color("#F0C040");
  var blue = new THREE.Color("#7DD3FC");
  for (var n = 0; n < count; n++) {
    pts[n * 3] = nodes[n].x;
    pts[n * 3 + 1] = nodes[n].y;
    pts[n * 3 + 2] = nodes[n].z;
    var c = (n % 5 === 0) ? blue : gold;
    pcols[n * 3] = c.r; pcols[n * 3 + 1] = c.g; pcols[n * 3 + 2] = c.b;
  }
  var pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
  pgeo.setAttribute("color", new THREE.BufferAttribute(pcols, 3));
  var pmat = new THREE.PointsMaterial({
    size: isMini ? 0.035 : 0.028,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  g.add(new THREE.Points(pgeo, pmat));

  var pairs = [];
  for (var a = 0; a < count; a++) {
    var near = [];
    for (var b = a + 1; b < count; b++) {
      var d = nodes[a].distanceTo(nodes[b]);
      if (d < radius * 0.72) near.push({ b: b, d: d });
    }
    near.sort(function (x, y) { return x.d - y.d; });
    var maxC = isMini ? 2 : 3;
    for (var k = 0; k < Math.min(maxC, near.length); k++) pairs.push([a, near[k].b]);
  }
  var linePos = new Float32Array(pairs.length * 6);
  var lineCol = new Float32Array(pairs.length * 6);
  for (var p = 0; p < pairs.length; p++) {
    var na = nodes[pairs[p][0]], nb = nodes[pairs[p][1]];
    linePos[p * 6] = na.x; linePos[p * 6 + 1] = na.y; linePos[p * 6 + 2] = na.z;
    linePos[p * 6 + 3] = nb.x; linePos[p * 6 + 4] = nb.y; linePos[p * 6 + 5] = nb.z;
    var lc = (p % 4 === 0) ? blue : gold;
    for (var t = 0; t < 2; t++) {
      lineCol[p * 6 + t * 3] = lc.r;
      lineCol[p * 6 + t * 3 + 1] = lc.g;
      lineCol[p * 6 + t * 3 + 2] = lc.b;
    }
  }
  var lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
  lgeo.setAttribute("color", new THREE.BufferAttribute(lineCol, 3));
  var lmat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  var lines = new THREE.LineSegments(lgeo, lmat);
  g.add(lines);
  g.userData.lineMat = lmat;
  g.userData.pointMat = pmat;
  g.userData.nodes = nodes;
  g.userData.pairs = pairs;

  var travelers = isMini ? 8 : (isMobile ? 14 : 22);
  var tPos = new Float32Array(travelers * 3);
  var tCol = new Float32Array(travelers * 3);
  var tState = [];
  for (var tr = 0; tr < travelers; tr++) {
    var pair = pairs[tr % pairs.length] || [0, 1];
    tState.push({ i: pair[0], j: pair[1], u: rnd(tr + 9), speed: 0.18 + rnd(tr + 4) * 0.28 });
    var tc = (tr % 3 === 0) ? blue : gold;
    tCol[tr * 3] = tc.r; tCol[tr * 3 + 1] = tc.g; tCol[tr * 3 + 2] = tc.b;
  }
  var tgeo = new THREE.BufferGeometry();
  tgeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  tgeo.setAttribute("color", new THREE.BufferAttribute(tCol, 3));
  var tmat = new THREE.PointsMaterial({
    size: isMini ? 0.05 : 0.045,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  var tpoints = new THREE.Points(tgeo, tmat);
  tpoints.userData.state = tState;
  tpoints.userData.nodes = nodes;
  g.add(tpoints);
  g.userData.travelers = tpoints;
  return g;
}

function updateTravelers(field, dt, boost) {
  var pts = field.userData.travelers;
  if (!pts) return;
  var st = pts.userData.state;
  var nodes = pts.userData.nodes;
  var pos = pts.geometry.attributes.position;
  for (var i = 0; i < st.length; i++) {
    st[i].u += dt * st[i].speed * (1 + boost);
    if (st[i].u >= 1) {
      st[i].u = 0;
      var pair = field.userData.pairs[Math.floor(Math.random() * field.userData.pairs.length)];
      if (pair) { st[i].i = pair[0]; st[i].j = pair[1]; }
    }
    var a = nodes[st[i].i], b = nodes[st[i].j];
    pos.setXYZ(i, a.x + (b.x - a.x) * st[i].u, a.y + (b.y - a.y) * st[i].u, a.z + (b.z - a.z) * st[i].u);
  }
  pos.needsUpdate = true;
}

function frameCamera(camera, cw, ch) {
  // Pull the camera back so the full side-view brain (cerebrum, cerebellum, short stem)
  // and the neural galaxy fit with margin. Matches the dashboard orb.
  var aspect = (cw || 1) / Math.max(ch || 1, 1);
  camera.aspect = aspect;
  var radius = 1.55;
  var vFov = (camera.fov * Math.PI) / 180;
  var distV = (radius * 1.12) / Math.tan(vFov / 2);
  var hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  var distH = (radius * 1.12) / Math.tan(hFov / 2);
  var dist = Math.max(distV, distH);
  camera.position.set(0, 0.02, dist);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
}

function makeView(canvas, opts) {
  var view = {
    canvas: canvas,
    isMini: !!opts.mini,
    visible: true,
    renderer: null,
    scene: null,
    camera: null,
    root: null,
    field: null
  };
  var w = canvas.clientWidth || opts.size || 80;
  var h = canvas.clientHeight || opts.size || 80;
  var renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: !opts.mini,
    alpha: true,
    powerPreference: opts.mini ? "low-power" : "default"
  });
  var dpr = Math.min(window.devicePixelRatio || 1, opts.mini ? 1.25 : (opts.mobile ? 1.35 : 1.6));
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(32, w / Math.max(h, 1), 0.1, 40);
  frameCamera(camera, w, h);

  var pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  scene.add(new THREE.AmbientLight(0x9fb6d4, 0.35));
  var key = new THREE.DirectionalLight(0xffe2a3, 1.35);
  key.position.set(2.2, 1.4, 2.4);
  scene.add(key);
  var rim = new THREE.DirectionalLight(0x7dd3fc, 0.55);
  rim.position.set(-2.4, 0.4, -1.4);
  scene.add(rim);
  var fill = new THREE.DirectionalLight(0xf0c040, 0.25);
  fill.position.set(0, -2, 1);
  scene.add(fill);

  var root = new THREE.Group();
  scene.add(root);
  view.renderer = renderer;
  view.scene = scene;
  view.camera = camera;
  view.root = root;
  view.field = makeNeuralField(opts.mini, opts.mobile);
  scene.add(view.field);
  view.resize = function () {
    var cw = canvas.clientWidth || opts.size || 80;
    var ch = canvas.clientHeight || opts.size || 80;
    if (cw < 2 || ch < 2) return;
    frameCamera(camera, cw, ch);
    renderer.setSize(cw, ch, false);
  };
  return view;
}

function attachMesh(view, source) {
  if (view.brain) view.root.remove(view.brain);
  var clone = source.clone(true);
  clone.traverse(function (o) {
    if (o.isMesh) {
      var normal = o.material && o.material.normalMap ? o.material.normalMap : null;
      o.material = glassMaterial(normal);
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  view.root.add(clone);
  view.brain = clone;
}

async function loadSourceMesh() {
  var loader = new GLTFLoader();
  function fromURL(url) {
    return new Promise(function (resolve, reject) {
      loader.load(url, resolve, undefined, reject);
    });
  }
  function fromBuf(buf) {
    return new Promise(function (resolve, reject) {
      loader.parse(buf, "", resolve, reject);
    });
  }
  async function tryLocal() {
    var r = await fetch(MODEL_LOCAL, { method: "HEAD" });
    if (!r.ok) throw new Error("no local");
    var ct = (r.headers.get("content-type") || "").toLowerCase();
    if (ct && ct.indexOf("gltf") === -1 && ct.indexOf("octet") === -1 && ct.indexOf("model") === -1) throw new Error("not glb");
    return fromURL(MODEL_LOCAL);
  }
  async function tryCdn() {
    return fromURL(MODEL_CDN);
  }
  async function tryB64() {
    var r = await fetch(MODEL_B64);
    if (!r.ok) throw new Error("no b64");
    var text = await r.text();
    var bin = atob(text.replace(/\s/g, ""));
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return fromBuf(arr.buffer);
  }
  var gltf = null;
  try { gltf = await tryLocal(); } catch (e1) {
    try { gltf = await tryCdn(); } catch (e2) {
      try { gltf = await tryB64(); } catch (e3) { gltf = null; }
    }
  }
  var group = new THREE.Group();
  if (gltf && gltf.scene) {
    group.add(gltf.scene);
  } else {
    group.add(proceduralBrain());
  }
  fitGroup(group);
  return group;
}

function loop(now) {
  var t = now * 0.001;
  var dt = Math.min(0.05, lastT ? (t - lastT) : 0.016);
  lastT = t;
  var boost = state.speaking ? 1.15 : (state.thinking ? 0.45 : (state.listening ? 0.25 : 0));
  var spin = (Math.PI * 2) / 26;
  var reduce = prefersReduce();
  for (var i = 0; i < views.length; i++) {
    var v = views[i];
    if (!v.visible || !v.renderer) continue;
    if (!reduce) {
      // In-place spin on the vertical axis, one full turn about every 26s.
      // Upright anatomical brain, no tilt or drift, same as the dashboard orb.
      v.root.rotation.y += dt * spin;
      v.root.rotation.x = 0;
      v.root.rotation.z = 0;
      v.root.position.set(0, 0, 0);
      if (v.field) {
        v.field.rotation.y -= dt * spin * 0.18;
        var pulse = 0.28 + 0.16 * Math.sin(t * 1.6) + boost * 0.28;
        if (v.field.userData.lineMat) v.field.userData.lineMat.opacity = pulse;
        if (v.field.userData.pointMat) v.field.userData.pointMat.opacity = 0.7 + boost * 0.25 + 0.1 * Math.sin(t * 2.1);
        updateTravelers(v.field, dt, boost);
      }
    }
    if (v.brain) {
      var em = state.speaking ? 0.55 + 0.25 * Math.sin(t * 5) : (state.thinking ? 0.22 : 0.04);
      v.brain.traverse(function (o) {
        if (o.isMesh && o.material) {
          if (!o.material.emissive) o.material.emissive = new THREE.Color("#F0C040");
          o.material.emissive.set("#F0C040");
          o.material.emissiveIntensity = em;
        }
      });
    }
    v.renderer.render(v.scene, v.camera);
  }
  requestAnimationFrame(loop);
}

function showFallback() {
  document.documentElement.classList.add("brain-static");
}

async function init() {
  var stage = document.getElementById("liveDemoStage");
  var fab = document.getElementById("sw-brain-fab");
  if (!hasWebGL() || prefersReduce()) {
    showFallback();
    return;
  }
  if (!stage && !fab) return;
  var mobile = window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
  try {
    if (stage) views.push(makeView(stage, { mini: false, mobile: mobile }));
    if (fab) views.push(makeView(fab, { mini: true, mobile: true, size: 80 }));
    sharedMesh = await loadSourceMesh();
    for (var i = 0; i < views.length; i++) attachMesh(views[i], sharedMesh);
    for (var j = 0; j < views.length; j++) views[j].resize();
    window.addEventListener("resize", function () {
      for (var k = 0; k < views.length; k++) views[k].resize();
    });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          for (var v = 0; v < views.length; v++) {
            if (views[v].canvas === en.target) views[v].visible = en.isIntersecting;
          }
        });
      }, { threshold: 0.01 });
      views.forEach(function (v) { io.observe(v.canvas); });
    }
    document.addEventListener("visibilitychange", function () {
      var on = document.visibilityState !== "hidden";
      views.forEach(function (v) { if (on) v.visible = true; });
    });
    started = true;
    document.documentElement.classList.add("brain-ready");
    requestAnimationFrame(loop);
  } catch (err) {
    showFallback();
  }
}

window.SuperWhoBrain = {
  setState: function (next) {
    if (!next) return;
    if (typeof next.speaking === "boolean") state.speaking = next.speaking;
    if (typeof next.thinking === "boolean") state.thinking = next.thinking;
    if (typeof next.listening === "boolean") state.listening = next.listening;
  }
};

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
