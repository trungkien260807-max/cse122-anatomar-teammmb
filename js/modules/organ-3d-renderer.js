/**
 * AnatomAR — Hyper-Realistic 3D Anatomy Renderer (Three.js) + Automatic SVG 2D Fallback (TASK-12)
 * Tích hợp trực tiếp Tim 3D siêu thực (3D Simplex noise, GLSL SSS, chu chuyển 2 pha 40–160 BPM,
 * sóng áp lực cung ĐM chủ, Studio HDRI PMREM, chế độ Mặt cắt 4 buồng, chiếu pin 3D & raycast dblclick)
 * cùng 4 mô hình giải phẫu chi tiết (Phổi, Não bộ, Dạ dày, Lồng ngực).
 */
const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

/* --- 3D Simplex Noise cho cơ tim hữu cơ --- */
const F3 = 1.0 / 3.0;
const G3 = 1.0 / 6.0;
const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];
const PERM = new Uint8Array(512);
for (let i = 0; i < 256; i++) {
  const v = (i * 73 + 41) & 255;
  PERM[i] = v;
  PERM[i + 256] = v;
}

function simplex3D(xin, yin, zin) {
  let n0 = 0, n1 = 0, n2 = 0, n3 = 0;
  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
    else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }
  const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
  const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
  const ii = i & 255, jj = j & 255, kk = k & 255;
  const gi0 = PERM[ii + PERM[jj + PERM[kk]]] % 12;
  const gi1 = PERM[ii + i1 + PERM[jj + j1 + PERM[kk + k1]]] % 12;
  const gi2 = PERM[ii + i2 + PERM[jj + j2 + PERM[kk + k2]]] % 12;
  const gi3 = PERM[ii + 1 + PERM[jj + 1 + PERM[kk + 1]]] % 12;

  let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 >= 0) { t0 *= t0; n0 = t0 * t0 * (GRAD3[gi0][0] * x0 + GRAD3[gi0][1] * y0 + GRAD3[gi0][2] * z0); }
  let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 >= 0) { t1 *= t1; n1 = t1 * t1 * (GRAD3[gi1][0] * x1 + GRAD3[gi1][1] * y1 + GRAD3[gi1][2] * z1); }
  let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 >= 0) { t2 *= t2; n2 = t2 * t2 * (GRAD3[gi2][0] * x2 + GRAD3[gi2][1] * y2 + GRAD3[gi2][2] * z2); }
  let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 >= 0) { t3 *= t3; n3 = t3 * t3 * (GRAD3[gi3][0] * x3 + GRAD3[gi3][1] * y3 + GRAD3[gi3][2] * z3); }
  return 32.0 * (n0 + n1 + n2 + n3);
}

function fbmNoise(x, y, z) {
  return (
    simplex3D(x * 1.8, y * 1.8, z * 1.8) * 0.55 +
    simplex3D(x * 3.9, y * 3.9, z * 3.9) * 0.3 +
    simplex3D(x * 8.2, y * 8.2, z * 8.2) * 0.15
  );
}

/* --- Fallback SVG 2D --- */
function getFallbackSvg(modelId, color = "#0f766e") {
  const templates = {
    "mdl-heart": `<svg viewBox="0 0 220 220" width="220" height="220"><path d="M110 190 C55 150 28 112 36 74 C44 42 78 36 102 60 L110 68 L118 60 C142 36 176 42 184 74 C192 112 165 150 110 190 Z" fill="${color}" stroke="#ffffff" stroke-width="4" /></svg>`,
    "mdl-lungs": `<svg viewBox="0 0 220 220" width="220" height="220"><rect x="103" y="20" width="14" height="62" rx="6" fill="#cbd5e1" /><path d="M98 76 C60 80 34 115 38 164 C42 186 78 186 96 170 L98 76 Z" fill="${color}" stroke="#fff" stroke-width="3" /><path d="M122 76 C160 80 186 115 182 164 C178 186 142 186 124 170 L122 76 Z" fill="${color}" stroke="#fff" stroke-width="3" /></svg>`,
    "mdl-brain": `<svg viewBox="0 0 220 220" width="220" height="220"><ellipse cx="86" cy="96" rx="48" ry="56" fill="${color}" stroke="#fff" stroke-width="3" /><ellipse cx="134" cy="96" rx="48" ry="56" fill="${color}" stroke="#fff" stroke-width="3" /><ellipse cx="110" cy="158" rx="34" ry="20" fill="#7c2d12" stroke="#fff" stroke-width="3" /></svg>`,
    "mdl-stomach": `<svg viewBox="0 0 220 220" width="220" height="220"><path d="M96 32 L96 74 C60 86 48 134 72 168 C94 198 156 188 166 146 C174 114 146 102 126 112 C112 118 112 90 112 72 L112 32 Z" fill="${color}" stroke="#fff" stroke-width="4" /></svg>`,
    "mdl-ribcage": `<svg viewBox="0 0 220 220" width="220" height="220"><rect x="103" y="34" width="14" height="128" rx="6" fill="#e2e8f0" /><g fill="none" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round"><path d="M103 52 C56 54 44 82 54 102" /><path d="M117 52 C164 54 176 82 166 102" /></g></svg>`,
  };
  return templates[modelId] || `<svg viewBox="0 0 200 200" width="200" height="200"><circle cx="100" cy="100" r="64" fill="${color}" stroke="#fff" stroke-width="4"/></svg>`;
}

function createStudioEnvironment(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x06070a);

  [
    { pos: [6, 5, 5], rot: [0, -Math.PI / 4, 0], size: [6, 4], color: 0xfff1e6, intensity: 4.0 },
    { pos: [-6, 2, 4], rot: [0, Math.PI / 3, 0], size: [5, 5], color: 0x93c5fd, intensity: 2.2 },
    { pos: [0, 7, -3], rot: [Math.PI / 2.2, 0, 0], size: [8, 3], color: 0xffffff, intensity: 3.4 },
    { pos: [0, -4, -6], rot: [0, 0, 0], size: [7, 4], color: 0xff6b4a, intensity: 2.5 },
  ].forEach((p) => {
    const mat = new THREE.MeshBasicMaterial({ color: p.color });
    mat.color.multiplyScalar(p.intensity);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
  });

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

function createOrganicTexture(THREE, type, baseHex, detailHex) {
  const size = type === "heart" ? 512 : 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (type === "heart" || type === "stomach") {
    const lines = type === "heart" ? 180 : 60;
    for (let i = 0; i < lines; i++) {
      ctx.strokeStyle = i % 3 === 0 ? detailHex : "rgba(255,255,255,0.08)";
      ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.5;
      ctx.beginPath();
      const y = (i / lines) * size;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + Math.sin(i * 0.5) * 20, size * 0.7, y - Math.cos(i * 0.45) * 20, size, y + 12);
      ctx.stroke();
    }
    ctx.strokeStyle = type === "stomach" ? "rgba(255,245,235,0.28)" : "rgba(38,18,42,0.28)";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 30; i++) {
      const sx = (i * 57) % size, sy = (i * 93) % size;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 22, sy + 14, sx + 44, sy - 10);
      ctx.stroke();
    }
  } else if (type === "lung") {
    for (let x = 0; x < size; x += 22) {
      for (let y = 0; y < size; y += 22) {
        ctx.strokeStyle = "rgba(136, 19, 55, 0.14)";
        ctx.beginPath();
        ctx.arc(x + ((y / 22) % 2) * 11, y, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (type === "brain") {
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = i % 2 === 0 ? "rgba(159, 18, 57, 0.22)" : "rgba(255,255,255,0.18)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const sx = (i * 31) % size, sy = (i * 59) % size;
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + 30, sy - 20, sx + 60, sy + 28, sx + 90, sy - 6);
      ctx.stroke();
    }
  } else if (type === "bone") {
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(148, 163, 184, 0.14)" : "rgba(255, 255, 255, 0.2)";
      ctx.fillRect((i * 47) % size, (i * 73) % size, 14, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(2, 2);
  return tex;
}

function sculptVertices(geometry, fn) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [nx, ny, nz] = fn(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, nx, ny, nz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createVariableTube(THREE, points, radiusFn, tubularSegments = 52, radialSegments = 22) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [], indices = [], uvs = [];
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i], B = frames.binormals[i];
    const r = radiusFn(t);
    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v), cos = -Math.cos(v);
      positions.push(
        center.x + r * (cos * N.x + sin * B.x),
        center.y + r * (cos * N.y + sin * B.y),
        center.z + r * (cos * N.z + sin * B.z)
      );
      uvs.push(t, j / radialSegments);
    }
  }
  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addTube(THREE, group, pts, radius, mat, partId = null, segs = 28, openRim = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 16, false), mat);
  if (partId) mesh.userData.partId = partId;
  group.add(mesh);
  if (openRim) {
    const endPt = curve.getPoint(1);
    const endTan = curve.getTangent(1);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, radius * 0.14, 10, 20), mat);
    rim.position.copy(endPt);
    rim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endTan);
    if (partId) rim.userData.partId = partId;
    group.add(rim);
  }
  return mesh;
}

/* ==========================================================================
   1. HYPER-REALISTIC HEART (3D Simplex Noise + GLSL SSS + Dual-Phase Cycle)
   ========================================================================== */
function enhanceHeartMaterial(mat, uniforms, role = "myocardium") {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAtrial = uniforms.uAtrial;
    shader.uniforms.uVentricular = uniforms.uVentricular;
    shader.uniforms.uAorticPulse = uniforms.uAorticPulse;
    shader.uniforms.uCutaway = uniforms.uCutaway;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uAtrial;
         uniform float uVentricular;
         uniform float uAorticPulse;
         varying vec3 vHeartLocalPos;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vHeartLocalPos = position;
         ${
           role === "aorta"
             ? `
         float waveCenter = uAorticPulse * 1.15;
         float pulse = exp(-pow((uv.x - waveCenter) * 5.2, 2.0)) * smoothstep(0.0, 0.12, uAorticPulse) * (1.0 - smoothstep(0.85, 1.0, uAorticPulse));
         transformed += normal * (pulse * 0.028);
         `
             : `
         float atrialMask = smoothstep(0.18, 0.65, position.y);
         transformed.xz *= (1.0 - uAtrial * 0.075 * atrialMask);
         transformed.y -= uAtrial * 0.03 * atrialMask;

         float ventMask = 1.0 - smoothstep(-0.1, 0.45, position.y);
         transformed.xz *= (1.0 - uVentricular * 0.088 * ventMask);

         float twistAngle = uVentricular * 0.14 * ventMask * clamp(-position.y + 0.3, 0.0, 1.4);
         float c = cos(twistAngle);
         float s = sin(twistAngle);
         transformed.xz = mat2(c, -s, s, c) * transformed.xz;

         transformed.y += uVentricular * 0.085 * smoothstep(0.1, -1.1, position.y);
         `
         }`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uCutaway;
         varying vec3 vHeartLocalPos;`
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
         if (uCutaway > 0.5 && vHeartLocalPos.z > 0.16 && vHeartLocalPos.y < 0.55 && vHeartLocalPos.y > -1.05 && abs(vHeartLocalPos.x) < 0.85) {
           discard;
         }`
      )
      .replace(
        "#include <dithering_fragment>",
        `vec3 viewDirW = normalize(vViewPosition);
         float fresnel = pow(1.0 - clamp(abs(dot(normalize(normal), viewDirW)), 0.0, 1.0), 2.6);
         vec3 sssTint = ${role === "aorta" ? "vec3(1.0, 0.55, 0.42)" : "vec3(0.95, 0.24, 0.12)"};
         float vascularVar = 0.88 + 0.12 * sin(vHeartLocalPos.x * 9.0 + vHeartLocalPos.y * 12.0);
         gl_FragColor.rgb *= vascularVar;
         gl_FragColor.rgb += sssTint * fresnel * ${role === "aorta" ? "0.28" : "0.42"};
         #include <dithering_fragment>`
      );
  };
  return mat;
}

function buildHyperRealisticHeart(THREE, uniforms) {
  const group = new THREE.Group();
  const muscleTex = createOrganicTexture(THREE, "heart", "#7a141c", "rgba(55, 8, 12, 0.45)");

  const myocardiumMat = enhanceHeartMaterial(
    new THREE.MeshPhysicalMaterial({
      map: muscleTex,
      bumpMap: muscleTex,
      bumpScale: 0.045,
      color: 0x991b22,
      roughness: 0.35,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.99,
      side: THREE.DoubleSide,
    }),
    uniforms,
    "myocardium"
  );

  const aortaMat = enhanceHeartMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6afa6,
      roughness: 0.28,
      clearcoat: 0.95,
      clearcoatRoughness: 0.14,
      transmission: 0.12,
      thickness: 0.6,
      side: THREE.DoubleSide,
    }),
    uniforms,
    "aorta"
  );

  const veinVesselMat = enhanceHeartMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x45588c,
      roughness: 0.32,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      side: THREE.DoubleSide,
    }),
    uniforms,
    "myocardium"
  );

  const pulmVesselMat = enhanceHeartMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x6c7eb5,
      roughness: 0.3,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide,
    }),
    uniforms,
    "myocardium"
  );

  const corArteryMat = enhanceHeartMaterial(
    new THREE.MeshPhysicalMaterial({ color: 0xe11d48, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.1 }),
    uniforms,
    "myocardium"
  );
  const corVeinMat = enhanceHeartMaterial(
    new THREE.MeshPhysicalMaterial({ color: 0x1e40af, roughness: 0.26, clearcoat: 1.0, clearcoatRoughness: 0.12 }),
    uniforms,
    "myocardium"
  );
  const fatMat = enhanceHeartMaterial(
    new THREE.MeshPhysicalMaterial({ color: 0xeab308, roughness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.22 }),
    uniforms,
    "myocardium"
  );

  // Asymmetrical high-subdivision myocardium sculpted with 3D Simplex noise
  const ventGeo = sculptVertices(new THREE.SphereGeometry(1.0, 80, 64), (x, y, z) => {
    const lowerT = Math.max(0, -y);
    const taper = y < 0 ? 1.0 - lowerT * 0.46 : 1.0 - y * 0.12;
    const apexShiftX = lowerT * 0.42;
    const apexShiftZ = lowerT * 0.14;
    const lvBulge = x > 0 ? 1.08 : 0.95;
    const rvAnteriorBulge = x < 0.1 && z > 0 ? 0.08 * Math.exp(-Math.pow((x + 0.3) * 2.5, 2)) : 0;
    const sulcusLine = x - (0.08 - y * 0.28);
    const sulcusGroove = Math.exp(-Math.pow(sulcusLine * 6.5, 2)) * 0.095;
    const coronaryGroove = Math.exp(-Math.pow((y - 0.34) * 9.0, 2)) * 0.065;
    const organic = fbmNoise(x * 1.15, y * 1.15, z * 1.15) * 0.055;

    let nx = x * 0.95 * lvBulge * taper + apexShiftX;
    let ny = y * 1.18 - 0.22;
    let nz = (z * 0.84 * taper + apexShiftZ + rvAnteriorBulge) - sulcusGroove * Math.sign(z || 1);
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const disp = organic - coronaryGroove;
    return [nx + (nx / len) * disp, ny + (ny / len) * disp, nz + (nz / len) * disp];
  });
  const ventriclesMesh = new THREE.Mesh(ventGeo, myocardiumMat);
  ventriclesMesh.userData.isOuter = true;
  ventriclesMesh.userData.partId = "left-ventricle";
  group.add(ventriclesMesh);

  const rvHit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ visible: false }));
  rvHit.position.set(-0.34, -0.18, 0.52);
  rvHit.userData.partId = "right-ventricle";
  group.add(rvHit);

  // Right & Left Atria with organic Simplex noise
  const makeAtrium = (radius, scale, offset, partId) => {
    const geo = sculptVertices(new THREE.SphereGeometry(radius, 42, 32), (vx, vy, vz) => {
      const n = fbmNoise(vx * 2.4 + offset[0], vy * 2.4, vz * 2.4) * 0.045;
      return [vx * scale[0] + n, vy * scale[1] + n, vz * scale[2] + n];
    });
    const m = new THREE.Mesh(geo, myocardiumMat);
    m.position.set(...offset);
    m.userData.isOuter = true;
    m.userData.partId = partId;
    group.add(m);
  };
  makeAtrium(0.46, [0.92, 1.08, 0.88], [-0.66, 0.36, 0.04], "right-atrium");
  makeAtrium(0.42, [1.08, 0.88, 0.86], [0.44, 0.44, -0.32], "left-atrium");

  // Major Vessels
  addTube(THREE, group, [[-0.04, 0.25, 0.02], [-0.14, 0.86, 0.06], [0.06, 1.32, 0.0], [0.44, 1.18, -0.14], [0.46, 0.55, -0.34], [0.34, -1.02, -0.4]], 0.205, aortaMat, "aortic-arch", 52, true);
  addTube(THREE, group, [[-0.06, 1.24, 0.04], [-0.14, 1.66, 0.06]], 0.078, aortaMat, "aortic-arch", 16, true);
  addTube(THREE, group, [[0.12, 1.31, 0.0], [0.14, 1.72, -0.02]], 0.068, aortaMat, "aortic-arch", 16, true);
  addTube(THREE, group, [[0.29, 1.25, -0.07], [0.36, 1.66, -0.1]], 0.066, aortaMat, "aortic-arch", 16, true);

  addTube(THREE, group, [[-0.56, 0.48, -0.06], [-0.58, 1.42, -0.06]], 0.18, veinVesselMat, "svc", 22, false);
  addTube(THREE, group, [[-0.58, 1.36, -0.06], [-0.8, 1.76, -0.04]], 0.115, veinVesselMat, "svc", 14, true);
  addTube(THREE, group, [[-0.58, 1.36, -0.06], [-0.36, 1.74, -0.04]], 0.115, veinVesselMat, "svc", 14, true);
  addTube(THREE, group, [[-0.48, -0.35, -0.2], [-0.48, -1.32, -0.22]], 0.185, veinVesselMat, "ivc", 18, true);

  addTube(THREE, group, [[-0.18, 0.24, 0.34], [0.06, 0.78, 0.32], [0.44, 0.88, 0.18], [0.88, 0.96, 0.04]], 0.16, pulmVesselMat, "pulmonary-trunk", 34, true);
  addTube(THREE, group, [[0.18, 0.82, 0.22], [-0.28, 0.84, -0.14], [-0.92, 0.78, -0.22]], 0.135, pulmVesselMat, "pulmonary-trunk", 26, true);

  addTube(THREE, group, [[0.42, 0.56, -0.32], [0.96, 0.62, -0.22]], 0.082, aortaMat, "pulmonary-veins", 14, true);
  addTube(THREE, group, [[0.42, 0.38, -0.36], [0.94, 0.34, -0.28]], 0.078, aortaMat, "pulmonary-veins", 14, true);
  addTube(THREE, group, [[0.22, 0.52, -0.44], [-0.32, 0.54, -0.48], [-0.88, 0.5, -0.38]], 0.078, aortaMat, "pulmonary-veins", 16, true);
  addTube(THREE, group, [[0.22, 0.34, -0.46], [-0.34, 0.3, -0.48], [-0.84, 0.26, -0.38]], 0.074, aortaMat, "pulmonary-veins", 16, true);

  // Surface-hugging branching coronary network
  const rc = new THREE.Raycaster();
  ventriclesMesh.updateMatrixWorld(true);
  const hug = (rawPts, lift = 0.022) =>
    rawPts.map(([x, y, z]) => {
      const origin = new THREE.Vector3(x * 2.4, y, z * 2.4);
      const target = new THREE.Vector3(0, y * 0.7, 0);
      rc.set(origin, target.clone().sub(origin).normalize());
      const hits = rc.intersectObject(ventriclesMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point.clone();
        return pt.addScaledVector(pt.clone().sub(target).normalize(), lift).toArray();
      }
      return [x, y, z];
    });

  const ladMain = hug([[0.14, 0.38, 0.72], [0.22, 0.08, 0.84], [0.34, -0.28, 0.8], [0.46, -0.66, 0.64], [0.56, -0.96, 0.42]], 0.024);
  const ladDiag1 = hug([[0.22, 0.08, 0.84], [0.55, -0.06, 0.76], [0.84, -0.32, 0.48]], 0.02);
  const ladDiag2 = hug([[0.34, -0.28, 0.8], [0.66, -0.44, 0.62], [0.86, -0.68, 0.35]], 0.018);
  const ladSeptal = hug([[0.28, -0.1, 0.82], [0.02, -0.32, 0.82], [-0.2, -0.58, 0.7]], 0.018);
  const lcxBack = hug([[0.28, 0.32, 0.58], [0.76, 0.16, 0.25], [0.74, -0.12, -0.45], [0.28, -0.32, -0.68]], 0.022);
  const rcaMain = hug([[-0.16, 0.36, 0.74], [-0.52, 0.14, 0.7], [-0.76, -0.22, 0.56], [-0.66, -0.64, 0.44], [-0.34, -0.88, -0.2]], 0.024);
  const rcaMarg1 = hug([[-0.52, 0.14, 0.7], [-0.32, -0.24, 0.8], [-0.14, -0.66, 0.66]], 0.018);
  const rcaMarg2 = hug([[-0.76, -0.22, 0.56], [-0.88, -0.56, 0.32]], 0.016);

  addTube(THREE, group, ladMain.map(([x, y, z]) => [x, y, z - 0.012]), 0.044, fatMat, "lad-artery", 26);
  addTube(THREE, group, rcaMain.map(([x, y, z]) => [x, y, z - 0.012]), 0.042, fatMat, "rca-veins", 26);

  [
    { pts: ladMain, r: 0.026, id: "lad-artery" },
    { pts: ladDiag1, r: 0.018, id: "lad-artery" },
    { pts: ladDiag2, r: 0.015, id: "lad-artery" },
    { pts: ladSeptal, r: 0.015, id: "lad-artery" },
    { pts: lcxBack, r: 0.022, id: "lad-artery" },
    { pts: rcaMain, r: 0.026, id: "rca-veins" },
    { pts: rcaMarg1, r: 0.017, id: "rca-veins" },
    { pts: rcaMarg2, r: 0.014, id: "rca-veins" },
  ].forEach((b) => {
    addTube(THREE, group, b.pts, b.r, corArteryMat, b.id, 22);
    addTube(THREE, group, b.pts.map(([x, y, z]) => [x - 0.025, y + 0.012, z + 0.008]), b.r * 0.92, corVeinMat, b.id, 20);
  });

  // Internal Cutaway 4-Chamber / 4-Valve Anatomy
  const internalGroup = new THREE.Group();
  internalGroup.visible = false;
  const endoMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  const valveMat = new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, roughness: 0.28, clearcoat: 0.8 });

  const septum = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.72), endoMat);
  septum.position.set(0.06, -0.34, -0.05);
  septum.rotation.z = 0.22;
  septum.userData.partId = "heart-valves";
  internalGroup.add(septum);

  [
    { pos: [0.34, 0.12, -0.05], r: 0.18, rot: [Math.PI / 2.2, 0.2, 0] },
    { pos: [-0.34, 0.08, 0.02], r: 0.2, rot: [Math.PI / 2.2, -0.2, 0] },
    { pos: [0.02, 0.26, 0.0], r: 0.13, rot: [Math.PI / 2, 0, 0] },
    { pos: [-0.14, 0.24, 0.22], r: 0.13, rot: [Math.PI / 2.4, 0.3, 0] },
  ].forEach((v) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(v.r, 0.032, 12, 24), valveMat);
    ring.position.set(...v.pos);
    ring.rotation.set(...v.rot);
    ring.userData.partId = "heart-valves";
    internalGroup.add(ring);
  });

  [
    { base: [0.46, -0.78, -0.08], top: [0.34, 0.06, -0.05] },
    { base: [-0.42, -0.68, 0.02], top: [-0.34, 0.02, 0.02] },
  ].forEach((p) => {
    const mus = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 12), endoMat);
    mus.position.set(...p.base);
    mus.userData.partId = "heart-valves";
    internalGroup.add(mus);
    addTube(THREE, internalGroup, [p.base, p.top], 0.012, valveMat, "heart-valves", 8);
  });

  group.add(internalGroup);
  group.userData.internalGroup = internalGroup;
  group.userData.animType = "cardiac-shader";
  return group;
}

/* ==========================================================================
   2–5. OTHER ORGANS (Phổi, Não bộ, Dạ dày, Lồng ngực)
   ========================================================================== */
function buildRealisticLungs(THREE) {
  const group = new THREE.Group();
  const lungTex = createOrganicTexture(THREE, "lung", "#e9b3b8", "rgba(159, 18, 57, 0.3)");
  const lungMat = new THREE.MeshPhysicalMaterial({ map: lungTex, bumpMap: lungTex, bumpScale: 0.022, color: 0xe6a8b0, roughness: 0.44, clearcoat: 0.25, transparent: true, opacity: 0.94 });
  const tracheaMat = new THREE.MeshPhysicalMaterial({ color: 0x67e8f9, roughness: 0.35, clearcoat: 0.25 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
  const veinMat = new THREE.MeshPhysicalMaterial({ color: 0x475569, roughness: 0.38, clearcoat: 0.3 });
  const arteryMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.34, clearcoat: 0.35 });
  const diaphragmMat = new THREE.MeshPhysicalMaterial({ color: 0x882428, roughness: 0.42, clearcoat: 0.28 });

  const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.95, 22), tracheaMat);
  trachea.position.set(0, 1.05, -0.14);
  group.add(trachea);
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.024, 10, 24), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.68 + i * 0.1, -0.14);
    group.add(ring);
  }
  addTube(THREE, group, [[-0.14, 0.15, 0.18], [-0.14, 0.9, 0.14], [-0.52, 1.22, 0.1]], 0.095, veinMat);
  addTube(THREE, group, [[-0.14, 0.9, 0.14], [0.44, 1.2, 0.1]], 0.09, veinMat);
  addTube(THREE, group, [[0.06, 0.95, -0.02], [0.06, -1.15, -0.12]], 0.11, arteryMat);

  [-1, 1].forEach((side) => {
    const geo = sculptVertices(new THREE.SphereGeometry(0.9, 42, 32), (x, y, z) => {
      const apex = y > 0 ? 1 - y * 0.42 : 1 + y * 0.08;
      const flatBase = y < -0.55 ? -0.55 + (y + 0.55) * 0.18 : y;
      const innerCut = side * x < -0.25 ? side * (-0.25 + (side * x + 0.25) * 0.28) : x;
      const fissure = Math.exp(-Math.pow((y - 0.05 + x * 0.25) * 9, 2)) * 0.06;
      return [innerCut * 0.74 * apex, flatBase * 1.48 + 0.08, z * 0.68 * apex - fissure];
    });
    const m = new THREE.Mesh(geo, lungMat);
    m.position.set(side * 0.84, 0.14, 0);
    m.userData.isOuter = true;
    group.add(m);
  });

  const miniHeart = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), arteryMat);
  miniHeart.scale.set(0.88, 1.12, 0.78);
  miniHeart.position.set(0.14, -0.08, 0.24);
  miniHeart.rotation.z = -0.25;
  group.add(miniHeart);

  const diaGeo = sculptVertices(new THREE.CylinderGeometry(1.42, 1.48, 0.62, 40, 12), (x, y, z) => {
    const dome = Math.cos(Math.min(1, Math.abs(x) / 1.4) * Math.PI * 0.5) * 0.22;
    const dipCenter = Math.exp(-x * x * 4.5) * 0.14;
    return [x, y + (y > 0 ? dome - dipCenter : 0), z * 0.58];
  });
  const dia = new THREE.Mesh(diaGeo, diaphragmMat);
  dia.position.set(0, -1.02, -0.02);
  group.add(dia);

  group.userData.animType = "breathing";
  return group;
}

function buildRealisticBrain(THREE) {
  const group = new THREE.Group();
  const brainTex = createOrganicTexture(THREE, "brain", "#f3a4a8", "rgba(159, 18, 57, 0.22)");
  const cortexMat = new THREE.MeshPhysicalMaterial({ map: brainTex, bumpMap: brainTex, bumpScale: 0.045, color: 0xf4a3a8, roughness: 0.36, clearcoat: 0.42, transparent: true, opacity: 0.98 });
  const gyrusMat = new THREE.MeshPhysicalMaterial({ color: 0xf7b2b7, roughness: 0.34, clearcoat: 0.46, transparent: true, opacity: 0.98 });
  const cerebellumMat = new THREE.MeshPhysicalMaterial({ color: 0x7a2832, roughness: 0.52, clearcoat: 0.18 });
  const stemMat = new THREE.MeshPhysicalMaterial({ color: 0xf1b5b9, roughness: 0.4, clearcoat: 0.28 });

  [-1, 1].forEach((side) => {
    const geo = sculptVertices(new THREE.SphereGeometry(0.84, 52, 40), (x, y, z) => {
      const flatInner = side * x < -0.1 ? side * (-0.1 + (side * x + 0.1) * 0.2) : x;
      const sulci = (Math.sin(x * 13 + z * 9) * Math.cos(y * 12 - z * 7) + Math.sin((y + z) * 16) * 0.45) * 0.055;
      const len = Math.sqrt(x * x + y * y + z * z) || 1;
      return [(flatInner + (x / len) * sulci) * 0.78, (y + (y / len) * sulci) * 0.88, (z + (z / len) * sulci) * 1.24];
    });
    const m = new THREE.Mesh(geo, cortexMat);
    m.position.set(side * 0.44, 0.24, 0);
    m.userData.isOuter = true;
    group.add(m);

    for (let ring = 0; ring < 7; ring++) {
      const pts = [];
      const zOff = -0.82 + ring * 0.27;
      for (let s = 0; s <= 12; s++) {
        const theta = -0.45 + (s / 12) * (Math.PI * 0.88);
        const z = zOff + Math.sin(s * 1.9 + ring * 1.3) * 0.12;
        const zScale = Math.sqrt(Math.max(0.12, 1 - Math.pow(z / 1.12, 2)));
        pts.push([side * (0.44 + 0.66 * Math.sin(theta) * zScale), 0.24 + 0.74 * Math.cos(theta) * zScale, z]);
      }
      const g = addTube(THREE, group, pts, 0.115, gyrusMat, null, 24);
      g.userData.isOuter = true;
    }
  });

  const cereGeo = sculptVertices(new THREE.SphereGeometry(0.46, 40, 32), (x, y, z) => [x * 1.24, y * 0.7, z * 0.88 + Math.sin(y * 46) * 0.026]);
  const cerebellum = new THREE.Mesh(cereGeo, cerebellumMat);
  cerebellum.position.set(0, -0.5, -0.46);
  group.add(cerebellum);
  addTube(THREE, group, [[0, -0.48, -0.02], [0, -0.82, -0.06], [0, -1.16, 0.04]], 0.12, stemMat, null, 14);
  return group;
}

function buildRealisticStomach(THREE) {
  const group = new THREE.Group();
  const stoTex = createOrganicTexture(THREE, "stomach", "#e87860", "rgba(185, 28, 28, 0.3)");
  const stomachMat = new THREE.MeshPhysicalMaterial({ map: stoTex, bumpMap: stoTex, bumpScale: 0.028, color: 0xed826c, roughness: 0.34, clearcoat: 0.45, transparent: true, opacity: 0.97 });
  const mucosaMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.5 });

  const pts = [
    new THREE.Vector3(-0.18, 1.38, 0), new THREE.Vector3(-0.1, 0.92, 0),
    new THREE.Vector3(0.32, 0.72, 0.04), new THREE.Vector3(0.68, 0.2, 0.06),
    new THREE.Vector3(0.46, -0.58, 0.04), new THREE.Vector3(-0.22, -0.82, 0.02),
    new THREE.Vector3(-0.62, -0.56, 0), new THREE.Vector3(-0.98, -0.45, -0.02),
    new THREE.Vector3(-1.12, -0.78, -0.04), new THREE.Vector3(-0.96, -1.16, -0.04),
  ];
  const radiusFn = (t) => (t < 0.14 ? 0.15 : t < 0.22 ? 0.15 + ((t - 0.14) / 0.08) * 0.24 : t < 0.54 ? 0.39 + Math.sin(((t - 0.22) / 0.32) * Math.PI) * 0.34 : t < 0.7 ? 0.39 - ((t - 0.54) / 0.16) * 0.23 : t < 0.76 ? 0.14 : 0.18);
  const pouch = new THREE.Mesh(createVariableTube(THREE, pts, radiusFn, 68, 26), stomachMat);
  pouch.userData.isOuter = true;
  group.add(pouch);

  const fundus = new THREE.Mesh(new THREE.SphereGeometry(0.56, 28, 22), stomachMat);
  fundus.scale.set(0.95, 1.05, 0.85);
  fundus.position.set(0.46, 0.62, 0.03);
  fundus.userData.isOuter = true;
  group.add(fundus);

  const inner = new THREE.Mesh(createVariableTube(THREE, pts.slice(2, 6), () => 0.16, 24, 12), mucosaMat);
  group.add(inner);
  return group;
}

function buildRealisticRibcage(THREE) {
  const group = new THREE.Group();
  const boneTex = createOrganicTexture(THREE, "bone", "#e8eaed", "rgba(100, 116, 139, 0.2)");
  const boneMat = new THREE.MeshPhysicalMaterial({ map: boneTex, bumpMap: boneTex, bumpScale: 0.016, color: 0xf1f5f9, roughness: 0.46, clearcoat: 0.12, transparent: true, opacity: 0.98 });
  const cartilageMat = new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, roughness: 0.34, clearcoat: 0.25, transparent: true, opacity: 0.92 });

  const manubrium = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.34, 6), boneMat);
  manubrium.scale.set(1.15, 1, 0.35);
  manubrium.position.set(0, 0.86, 0.66);
  group.add(manubrium);

  const sternalBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.085), boneMat);
  sternalBody.position.set(0, 0.22, 0.72);
  group.add(sternalBody);

  [-1, 1].forEach((side) => {
    addTube(THREE, group, [[side * 0.18, 0.98, 0.65], [side * 0.62, 1.06, 0.56], [side * 1.08, 1.02, 0.22], [side * 1.38, 0.98, 0.06]], 0.052, boneMat, null, 18);
    const scapula = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.88, 3), boneMat);
    scapula.scale.set(1, 1, 0.16);
    scapula.rotation.z = side * 0.22;
    scapula.rotation.x = Math.PI;
    scapula.position.set(side * 0.88, 0.42, -0.68);
    group.add(scapula);
    addTube(THREE, group, [[side * 1.48, 0.82, -0.02], [side * 1.66, 0.2, -0.06], [side * 1.82, -0.55, -0.08]], 0.085, boneMat, null, 14);
  });

  for (let i = 0; i < 12; i++) {
    const yBack = 1.08 - i * 0.19;
    const yFront = yBack - 0.18;
    const width = 0.56 + Math.sin(((i + 1) / 12) * Math.PI) * 0.52;
    const isFloating = i >= 10;
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.16, 14), boneMat);
    vert.position.set(0, yBack + 0.12, -0.68);
    group.add(vert);

    [-1, 1].forEach((side) => {
      const ribPts = [[side * 0.14, yBack, -0.68], [side * width * 0.84, yBack - 0.04, -0.52], [side * width, yBack - 0.1, 0.06], [side * width * (isFloating ? 0.8 : 0.66), yFront, isFloating ? 0.18 : 0.52]];
      const rib = addTube(THREE, group, ribPts, 0.038, boneMat, null, 22);
      rib.userData.isOuter = true;
      if (!isFloating) {
        const targetY = i < 7 ? Math.max(-0.24, yFront + 0.04) : -0.26;
        const targetX = i < 7 ? side * 0.12 : side * (0.16 + (i - 6) * 0.14);
        addTube(THREE, group, [ribPts[3], [side * width * 0.36, (yFront + targetY) / 2, 0.66], [targetX, targetY, 0.7]], 0.032, cartilageMat, null, 12);
      }
    });
  }
  group.scale.setScalar(0.86);
  return group;
}

export class Organ3DViewer {
  constructor(container) {
    this.container = container;
    this.THREE = null;
    this.mode = "initializing";
    this.zoom = 1;
    this.rotY = 0;
    this.rotX = 0.08;
    this.targetRotY = null;
    this.targetRotX = null;
    this.autoRotate = true;
    this.xray = false;
    this.cutaway = false;
    this.bpm = 72;
    this.cyclePhase = 0;
    this.lastFrame = performance.now();
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.currentModel = null;
    this.onProjectHotspots = null;
    this.onPhaseUpdate = null;

    this.cardiacUniforms = {
      uAtrial: { value: 0 },
      uVentricular: { value: 0 },
      uAorticPulse: { value: 0 },
      uCutaway: { value: 0 },
    };

    this._bindInteractions();
  }

  async init() {
    try {
      const THREE = await import(THREE_CDN);
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;

      const width = this.container.clientWidth || 500;
      const height = this.container.clientHeight || 420;
      renderer.setSize(width, height);

      const scene = new THREE.Scene();
      scene.environment = createStudioEnvironment(THREE, renderer);

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.12, 4.7);

      const keyLight = new THREE.DirectionalLight(0xffeedd, 2.1);
      keyLight.position.set(4.5, 5.5, 5.0);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.0);
      fillLight.position.set(-5.0, 1.0, 3.5);
      scene.add(fillLight);

      const rimLight = new THREE.SpotLight(0xff8a65, 6.0, 18, Math.PI / 3.2, 0.55);
      rimLight.position.set(-2.2, 2.8, -5.2);
      scene.add(rimLight);

      scene.add(new THREE.HemisphereLight(0xf1f5f9, 0x090c14, 0.5));

      this.THREE = THREE;
      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.raycaster = new THREE.Raycaster();
      this.projVec = new THREE.Vector3();
      this.mode = "threejs";

      this.container.innerHTML = "";
      this.container.appendChild(renderer.domElement);

      this._resizeObserver = new ResizeObserver(() => this._handleResize());
      this._resizeObserver.observe(this.container);

      this._animate(performance.now());
      return this.mode;
    } catch {
      this.mode = "svg-fallback";
      return this.mode;
    }
  }

  loadModel(model) {
    this.currentModel = model;
    this.cutaway = false;
    this.cardiacUniforms.uCutaway.value = 0;
    this.resetView();

    if (this.mode === "threejs" && this.scene) {
      if (this.organGroup) this.scene.remove(this.organGroup);
      if (model.id === "mdl-heart") this.organGroup = buildHyperRealisticHeart(this.THREE, this.cardiacUniforms);
      else if (model.id === "mdl-lungs") this.organGroup = buildRealisticLungs(this.THREE);
      else if (model.id === "mdl-brain") this.organGroup = buildRealisticBrain(this.THREE);
      else if (model.id === "mdl-stomach") this.organGroup = buildRealisticStomach(this.THREE);
      else if (model.id === "mdl-ribcage") this.organGroup = buildRealisticRibcage(this.THREE);
      else {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new this.THREE.IcosahedronGeometry(1.05, 3), new this.THREE.MeshPhysicalMaterial({ color: model.color || "#0f766e", roughness: 0.35, clearcoat: 0.35 }));
        m.userData.isOuter = true;
        g.add(m);
        this.organGroup = g;
      }
      this.scene.add(this.organGroup);
      this._applyXray();
    } else {
      this.container.innerHTML = `<div class="svg-fallback-box" id="svg-fallback-inner">${getFallbackSvg(model.id, model.color)}</div>`;
      this._updateFallbackTransform();
    }
  }

  setBpm(val) {
    this.bpm = Math.max(40, Math.min(160, Number(val) || 72));
  }

  setCutaway(enabled) {
    this.cutaway = Boolean(enabled);
    this.cardiacUniforms.uCutaway.value = this.cutaway ? 1.0 : 0.0;
    if (this.organGroup?.userData?.internalGroup) {
      this.organGroup.userData.internalGroup.visible = this.cutaway || this.xray;
    }
  }

  setCameraPreset(preset) {
    this.autoRotate = false;
    if (preset === "anterior") {
      this.targetRotY = 0;
      this.targetRotX = 0.08;
      this.setZoom(1.0);
    } else if (preset === "posterior") {
      this.targetRotY = Math.PI;
      this.targetRotX = 0.08;
      this.setZoom(1.0);
    } else if (preset === "aortic") {
      this.targetRotY = -0.15;
      this.targetRotX = 0.42;
      this.setZoom(1.35);
    }
  }

  setZoom(value) {
    this.zoom = Math.max(0.6, Math.min(2.2, Number(value) || 1));
    if (this.mode === "threejs" && this.camera) {
      this.camera.position.z = 4.7 / this.zoom;
    } else {
      this._updateFallbackTransform();
    }
    return this.zoom;
  }

  rotateBy(deltaY, deltaX = 0) {
    this.targetRotY = null;
    this.targetRotX = null;
    this.rotY += deltaY;
    this.rotX = Math.max(-1.2, Math.min(1.2, this.rotX + deltaX));
    if (this.mode !== "threejs") this._updateFallbackTransform();
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
  }

  setXray(enabled) {
    this.xray = Boolean(enabled);
    if (this.mode === "threejs") {
      this._applyXray();
      if (this.organGroup?.userData?.internalGroup) {
        this.organGroup.userData.internalGroup.visible = this.cutaway || this.xray;
      }
    } else {
      this._updateFallbackTransform();
    }
  }

  resetView() {
    this.zoom = 1;
    this.rotY = 0;
    this.rotX = 0.08;
    this.targetRotY = null;
    this.targetRotX = null;
    if (this.mode === "threejs" && this.camera) {
      this.camera.position.z = 4.7;
    } else {
      this._updateFallbackTransform();
    }
  }

  projectLocalPoint(localPos) {
    if (this.mode !== "threejs" || !this.organGroup || !this.camera) return null;
    this.projVec.set(localPos[0], localPos[1], localPos[2]);
    this.organGroup.localToWorld(this.projVec);
    const worldZ = this.projVec.z;
    this.projVec.project(this.camera);
    return {
      xPct: (this.projVec.x * 0.5 + 0.5) * 100,
      yPct: (-this.projVec.y * 0.5 + 0.5) * 100,
      occluded: worldZ < -0.25,
    };
  }

  _applyXray() {
    if (!this.organGroup) return;
    this.organGroup.traverse((obj) => {
      if (obj.isMesh && obj.userData.isOuter && obj.material) {
        obj.material.opacity = this.xray ? 0.28 : 0.99;
        obj.material.wireframe = this.xray;
        obj.material.needsUpdate = true;
      }
    });
  }

  _updateFallbackTransform() {
    const el = this.container.querySelector("#svg-fallback-inner");
    if (!el) return;
    el.style.transform = `scale(${this.zoom}) rotate(${Math.round((this.rotY * 180) / Math.PI)}deg)`;
    el.style.opacity = this.xray ? "0.55" : "1";
  }

  _handleResize() {
    if (!this.renderer || !this.camera) return;
    const width = this.container.clientWidth || 320;
    const height = this.container.clientHeight || 300;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  _animate(now) {
    this.rafId = requestAnimationFrame((t) => this._animate(t));
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    if (this.organGroup) {
      if (this.targetRotY !== null) {
        this.rotY += (this.targetRotY - this.rotY) * 0.1;
        this.rotX += (this.targetRotX - this.rotX) * 0.1;
        if (Math.abs(this.targetRotY - this.rotY) < 0.01 && Math.abs(this.targetRotX - this.rotX) < 0.01) {
          this.targetRotY = null;
          this.targetRotX = null;
        }
      } else if (this.autoRotate && !this.isDragging) {
        this.rotY += 0.0055;
      }
      this.organGroup.rotation.y = this.rotY;
      this.organGroup.rotation.x = this.rotX;

      if (this.organGroup.userData.animType === "cardiac-shader") {
        this.cyclePhase = (this.cyclePhase + dt * (this.bpm / 60)) % 1.0;
        const ventDelay = Math.min(0.24, 120 / (60000 / this.bpm));
        const atrial = this.cyclePhase < 0.18 ? Math.sin((this.cyclePhase / 0.18) * Math.PI) : 0;
        let vent = 0;
        if (this.cyclePhase >= ventDelay && this.cyclePhase < ventDelay + 0.34) {
          const lt = (this.cyclePhase - ventDelay) / 0.34;
          vent = lt < 0.35 ? Math.sin((lt / 0.35) * (Math.PI / 2)) : Math.cos(((lt - 0.35) / 0.65) * (Math.PI / 2));
        }
        const aStart = ventDelay + 0.07;
        const aortic = this.cyclePhase >= aStart && this.cyclePhase < aStart + 0.42 ? (this.cyclePhase - aStart) / 0.42 : 0;

        this.cardiacUniforms.uAtrial.value = atrial;
        this.cardiacUniforms.uVentricular.value = vent;
        this.cardiacUniforms.uAorticPulse.value = aortic;

        if (this.onPhaseUpdate) {
          const phaseText =
            atrial > 0.25 ? "Pha 1: Tâm nhĩ thu"
            : vent > 0.25 ? "Pha 2: Tâm thất thu (Xoắn & Nâng mỏm)"
            : aortic > 0.1 && aortic < 0.85 ? "Pha 3: Sóng mạch cung ĐM chủ"
            : "Pha 4: Tâm trương";
          this.onPhaseUpdate(this.bpm, phaseText);
        }
      } else if (this.organGroup.userData.animType === "breathing") {
        const breath = Math.sin(now * 0.0014) * 0.028;
        this.organGroup.scale.set(1 + breath, 1 + breath * 0.45, 1 + breath);
      }

      this.organGroup.updateMatrixWorld();
      if (this.onProjectHotspots) this.onProjectHotspots();
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _bindInteractions() {
    this.container.addEventListener("pointerdown", (e) => {
      this.isDragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.container.setPointerCapture?.(e.pointerId);
    });

    this.container.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.rotateBy(dx * 0.012, dy * 0.008);
    });

    const stopDrag = () => { this.isDragging = false; };
    this.container.addEventListener("pointerup", stopDrag);
    this.container.addEventListener("pointercancel", stopDrag);

    this.container.addEventListener("dblclick", (e) => {
      if (this.mode !== "threejs" || !this.organGroup || !this.raycaster) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new this.THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hits = this.raycaster.intersectObjects(this.organGroup.children, true);
      for (const hit of hits) {
        if (hit.object.userData?.partId) {
          this.container.dispatchEvent(new CustomEvent("viewer:part-dblclick", { detail: { partId: hit.object.userData.partId } }));
          break;
        }
      }
    });

    this.container.addEventListener("wheel", (e) => {
      e.preventDefault();
      const next = this.setZoom(this.zoom + (e.deltaY < 0 ? 0.1 : -0.1));
      this.container.dispatchEvent(new CustomEvent("viewer:zoom", { detail: { zoom: next } }));
    }, { passive: false });

    this.container.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); this.rotateBy(-0.25); }
      else if (e.key === "ArrowRight") { e.preventDefault(); this.rotateBy(0.25); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); const n = this.setZoom(this.zoom + 0.15); this.container.dispatchEvent(new CustomEvent("viewer:zoom", { detail: { zoom: n } })); }
      else if (e.key === "-") { e.preventDefault(); const n = this.setZoom(this.zoom - 0.15); this.container.dispatchEvent(new CustomEvent("viewer:zoom", { detail: { zoom: n } })); }
    });
  }
}
