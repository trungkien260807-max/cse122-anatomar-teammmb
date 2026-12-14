/**
 * AnatomAR — Realistic Medical 3D Organ Renderer (Three.js) + SVG 2D Fallback (TASK-12)
 * Vật liệu MeshPhysicalMaterial + vân mô sinh học (Canvas bump/color) + giải phẫu chi tiết 5 cơ quan.
 */
const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

function getFallbackSvg(modelId, color = "#0f766e") {
  const templates = {
    "mdl-heart": `
      <svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Mô hình Tim 2D dự phòng">
        <path d="M110 190 C55 150 28 112 36 74 C44 42 78 36 102 60 L110 68 L118 60 C142 36 176 42 184 74 C192 112 165 150 110 190 Z" fill="${color}" stroke="#ffffff" stroke-width="4" />
        <path d="M98 56 L98 24 C98 16 124 16 124 28 L124 58" fill="none" stroke="#f87171" stroke-width="10" stroke-linecap="round" />
      </svg>`,
    "mdl-lungs": `
      <svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Mô hình Phổi 2D dự phòng">
        <rect x="103" y="20" width="14" height="62" rx="6" fill="#cbd5e1" />
        <path d="M98 76 C60 80 34 115 38 164 C42 186 78 186 96 170 L98 76 Z" fill="${color}" stroke="#ffffff" stroke-width="3" />
        <path d="M122 76 C160 80 186 115 182 164 C178 186 142 186 124 170 L122 76 Z" fill="${color}" stroke="#ffffff" stroke-width="3" />
      </svg>`,
    "mdl-brain": `
      <svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Mô hình Não bộ 2D dự phòng">
        <ellipse cx="86" cy="96" rx="48" ry="56" fill="${color}" stroke="#ffffff" stroke-width="3" />
        <ellipse cx="134" cy="96" rx="48" ry="56" fill="${color}" stroke="#ffffff" stroke-width="3" />
        <ellipse cx="110" cy="158" rx="34" ry="20" fill="#7c3aed" stroke="#ffffff" stroke-width="3" />
      </svg>`,
    "mdl-stomach": `
      <svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Mô hình Dạ dày 2D dự phòng">
        <path d="M96 32 L96 74 C60 86 48 134 72 168 C94 198 156 188 166 146 C174 114 146 102 126 112 C112 118 112 90 112 72 L112 32 Z" fill="${color}" stroke="#ffffff" stroke-width="4" />
      </svg>`,
    "mdl-ribcage": `
      <svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Mô hình Lồng ngực 2D dự phòng">
        <rect x="103" y="34" width="14" height="128" rx="6" fill="#e2e8f0" />
        <g fill="none" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round">
          <path d="M103 52 C56 54 44 82 54 102" /><path d="M117 52 C164 54 176 82 166 102" />
          <path d="M103 82 C48 86 38 118 52 140" /><path d="M117 82 C172 86 182 118 168 140" />
        </g>
      </svg>`,
  };
  return (
    templates[modelId] ||
    `<svg viewBox="0 0 200 200" width="200" height="200"><circle cx="100" cy="100" r="64" fill="${color}" stroke="#fff" stroke-width="4"/></svg>`
  );
}

/**
 * Tạo vân mô sinh học bằng Canvas (bumpMap & diffuseMap) để bề mặt 3D có chiều sâu tự nhiên
 */
function createOrganicTexture(THREE, type, baseHex, veinHex) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (type === "muscle" || type === "lung") {
    // Sợi cơ & mao mạch nhỏ
    for (let i = 0; i < 45; i++) {
      ctx.strokeStyle = i % 3 === 0 ? veinHex : "rgba(255,255,255,0.08)";
      ctx.lineWidth = i % 3 === 0 ? 1.4 : 2.2;
      ctx.beginPath();
      const y = (i / 45) * size;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.33, y + Math.sin(i) * 14, size * 0.66, y - Math.cos(i) * 14, size, y);
      ctx.stroke();
    }
    if (type === "lung") {
      // Họa tiết tiểu thùy phổi (lobules)
      ctx.strokeStyle = "rgba(30, 41, 59, 0.16)";
      ctx.lineWidth = 1;
      for (let x = 0; x < size; x += 24) {
        for (let y = 0; y < size; y += 24) {
          ctx.beginPath();
          ctx.arc(x + ((y / 24) % 2) * 12, y, 11, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  } else if (type === "brain") {
    // Rãnh và hồi não (gyri/sulci)
    for (let i = 0; i < 36; i++) {
      ctx.strokeStyle = i % 2 === 0 ? "rgba(76, 29, 149, 0.35)" : "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = i % 2 === 0 ? 4.5 : 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      const sx = (i * 37) % size;
      const sy = (i * 53) % size;
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + 35, sy - 25, sx + 70, sy + 35, sx + 105, sy - 10);
      ctx.stroke();
    }
  } else if (type === "bone") {
    // Kết cấu xương xốp nhẹ
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(148, 163, 184, 0.16)" : "rgba(255, 255, 255, 0.22)";
      ctx.fillRect((i * 47) % size, (i * 73) % size, 12, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Biến dạng đỉnh hình học để tạo bề mặt hữu cơ (nếp não, cơ tim, thùy phổi)
 */
function sculptVertices(geometry, fn) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const [nx, ny, nz] = fn(x, y, z);
    pos.setXYZ(i, nx, ny, nz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Tạo ống cong biến thiên bán kính (rất tốt cho dạ dày, mạch máu, xương sườn)
 */
function createVariableTube(THREE, points, radiusFn, tubularSegments = 48, radialSegments = 20) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const indices = [];
  const uvs = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = radiusFn(t);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const vx = center.x + r * (cos * N.x + sin * B.x);
      const vy = center.y + r * (cos * N.y + sin * B.y);
      const vz = center.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegments);
    }
  }

  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildRealisticHeart(THREE) {
  const group = new THREE.Group();
  const muscleTex = createOrganicTexture(THREE, "muscle", "#b91c1c", "rgba(127, 29, 29, 0.55)");

  const myocardiumMat = new THREE.MeshPhysicalMaterial({
    map: muscleTex,
    bumpMap: muscleTex,
    bumpScale: 0.035,
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: 0.98,
  });

  const arteryMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.3,
    clearcoat: 0.4,
    clearcoatRoughness: 0.25,
  });

  const veinMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.35,
    clearcoat: 0.35,
  });

  const fatMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.55,
    transparent: true,
    opacity: 0.85,
  });

  const innerChamberMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    roughness: 0.4,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
  });

  // 1. Khối tâm thất (thuôn nhọn về mỏm tim lệch trái–dưới)
  const ventGeo = sculptVertices(new THREE.SphereGeometry(1.0, 48, 36), (x, y, z) => {
    const taper = y < 0 ? 1 + y * 0.46 : 1 - y * 0.12;
    const apexShiftX = y < 0 ? -y * 0.26 : 0;
    const groove = Math.exp(-Math.pow((x - 0.05 + y * 0.2) * 5, 2)) * 0.06;
    return [x * 0.92 * taper + apexShiftX, y * 1.28 - 0.15, (z * 0.82 * taper) - groove * Math.sign(z)];
  });
  const ventricles = new THREE.Mesh(ventGeo, myocardiumMat);
  ventricles.userData.isOuter = true;
  group.add(ventricles);

  // 2. Tâm nhĩ phải & tâm nhĩ trái
  const rightAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.48, 28, 22), myocardiumMat);
  rightAtrium.scale.set(0.95, 1.05, 0.85);
  rightAtrium.position.set(-0.56, 0.58, 0.08);
  rightAtrium.userData.isOuter = true;
  group.add(rightAtrium);

  const leftAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 22), myocardiumMat);
  leftAtrium.scale.set(1.05, 0.92, 0.85);
  leftAtrium.position.set(0.48, 0.66, -0.05);
  leftAtrium.userData.isOuter = true;
  group.add(leftAtrium);

  // 3. Cung động mạch chủ (Aortic Arch) + 3 nhánh động mạch lên đầu & tay
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.35, 0.02),
    new THREE.Vector3(-0.08, 0.95, 0.05),
    new THREE.Vector3(0.08, 1.34, -0.02),
    new THREE.Vector3(0.44, 1.24, -0.18),
    new THREE.Vector3(0.48, 0.65, -0.34),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 40, 0.18, 18, false), arteryMat));

  // 3 nhánh trên cung động mạch chủ
  [
    { x: -0.02, tilt: 0.18, r: 0.065, h: 0.42 },
    { x: 0.14, tilt: 0.05, r: 0.055, h: 0.45 },
    { x: 0.3, tilt: -0.1, r: 0.055, h: 0.4 },
  ].forEach((b) => {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.85, b.r, b.h, 14), arteryMat);
    branch.position.set(b.x, 1.48, -0.06);
    branch.rotation.z = b.tilt;
    group.add(branch);
  });

  // 4. Tĩnh mạch chủ trên & dưới (Superior/Inferior Vena Cava — xanh lam)
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.95, 18), veinMat);
  svc.position.set(-0.56, 1.15, -0.04);
  group.add(svc);

  const ivc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 16), veinMat);
  ivc.position.set(-0.48, -0.82, -0.25);
  group.add(ivc);

  // 5. Thân động mạch phổi chia 2 nhánh
  const pulmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.25, 0.32),
    new THREE.Vector3(0.05, 0.78, 0.28),
    new THREE.Vector3(0.55, 0.92, 0.12),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(pulmCurve, 28, 0.14, 16, false), veinMat));

  // 6. Động mạch vành ôm mặt trước cơ tim + lớp mỡ rãnh gian thất
  const ladCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.48, 0.72),
    new THREE.Vector3(0.08, 0.05, 0.83),
    new THREE.Vector3(0.16, -0.45, 0.72),
    new THREE.Vector3(0.26, -0.95, 0.44),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(ladCurve, 30, 0.032, 10, false), arteryMat));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(ladCurve, 30, 0.052, 10, false), fatMat));

  const veinCorCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.42, 0.72),
    new THREE.Vector3(0.0, -0.02, 0.82),
    new THREE.Vector3(0.1, -0.52, 0.7),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(veinCorCurve, 24, 0.024, 10, false), veinMat));

  // 7. Buồng tim & van bên trong (hiện rõ khi bật X-ray)
  const lvCore = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), innerChamberMat);
  lvCore.scale.set(0.8, 1.35, 0.8);
  lvCore.position.set(0.22, -0.22, 0);
  group.add(lvCore);

  const rvCore = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), veinMat);
  rvCore.scale.set(0.75, 1.25, 0.75);
  rvCore.position.set(-0.24, -0.18, 0.06);
  group.add(rvCore);

  group.userData.animType = "heartbeat";
  return group;
}

function buildRealisticLungs(THREE) {
  const group = new THREE.Group();
  const lungTex = createOrganicTexture(THREE, "lung", "#f4a2a8", "rgba(190, 24, 93, 0.25)");

  const lungMat = new THREE.MeshPhysicalMaterial({
    map: lungTex,
    bumpMap: lungTex,
    bumpScale: 0.025,
    color: 0xf472b6,
    roughness: 0.42,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
    transparent: true,
    opacity: 0.95,
  });

  const cartilageMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.38,
    clearcoat: 0.25,
  });

  const airwayMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.4,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
  });

  // 1. Khí quản + 9 vòng sụn chữ C
  const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 1.15, 22), airwayMat);
  trachea.position.set(0, 1.0, 0);
  group.add(trachea);

  for (let i = 0; i < 9; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 10, 24), cartilageMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.56 + i * 0.11, 0);
    group.add(ring);
  }

  // 2. Cây phế quản bên trong (hiện nổi khi bật X-ray)
  const addBranch = (pts, r) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, r, 10, false), airwayMat));
  };
  addBranch([new THREE.Vector3(0, 0.48, 0), new THREE.Vector3(-0.55, 0.22, 0), new THREE.Vector3(-0.92, -0.35, 0.05)], 0.075);
  addBranch([new THREE.Vector3(-0.55, 0.22, 0), new THREE.Vector3(-0.85, 0.45, 0.04)], 0.05);
  addBranch([new THREE.Vector3(0, 0.48, 0), new THREE.Vector3(0.55, 0.22, 0), new THREE.Vector3(0.92, -0.35, 0.05)], 0.075);
  addBranch([new THREE.Vector3(0.55, 0.22, 0), new THREE.Vector3(0.85, 0.45, 0.04)], 0.05);

  // 3. Phổi phải (3 thùy với rãnh liên thùy)
  const rightGeo = sculptVertices(new THREE.SphereGeometry(0.92, 42, 32), (x, y, z) => {
    const apex = y > 0 ? 1 - y * 0.42 : 1 + y * 0.06;
    const flatBottom = y < -0.62 ? -0.62 + (y + 0.62) * 0.22 : y;
    const medialFlat = x > 0.35 ? 0.35 + (x - 0.35) * 0.35 : x;
    const fissure = Math.exp(-Math.pow((y - 0.08 + x * 0.25) * 9, 2)) * 0.06;
    return [medialFlat * 0.78 * apex, flatBottom * 1.48 - 0.12, z * 0.78 * apex - fissure];
  });
  const rightLung = new THREE.Mesh(rightGeo, lungMat);
  rightLung.position.set(-0.78, -0.05, 0);
  rightLung.userData.isOuter = true;
  group.add(rightLung);

  // 4. Phổi trái (2 thùy, hơi nhỏ hơn + khuyết tim bên trong dưới)
  const leftGeo = sculptVertices(new THREE.SphereGeometry(0.88, 42, 32), (x, y, z) => {
    const apex = y > 0 ? 1 - y * 0.42 : 1 + y * 0.06;
    const flatBottom = y < -0.6 ? -0.6 + (y + 0.6) * 0.22 : y;
    const cardiacNotch = x < -0.1 && y < 0.05 ? 0.24 * Math.exp(-Math.pow((y + 0.3) * 2.5, 2)) : 0;
    const medialFlat = x < -0.3 ? -0.3 + (x + 0.3) * 0.35 : x;
    return [(medialFlat + cardiacNotch) * 0.74 * apex, flatBottom * 1.44 - 0.12, z * 0.76 * apex];
  });
  const leftLung = new THREE.Mesh(leftGeo, lungMat);
  leftLung.position.set(0.76, -0.05, 0);
  leftLung.userData.isOuter = true;
  group.add(leftLung);

  group.userData.animType = "breathing";
  return group;
}

function buildRealisticBrain(THREE) {
  const group = new THREE.Group();
  const brainTex = createOrganicTexture(THREE, "brain", "#e9b8c8", "rgba(109, 40, 217, 0.35)");

  const cortexMat = new THREE.MeshPhysicalMaterial({
    map: brainTex,
    bumpMap: brainTex,
    bumpScale: 0.055,
    color: 0xe8b4c8,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    transparent: true,
    opacity: 0.97,
  });

  const cerebellumMat = new THREE.MeshPhysicalMaterial({
    color: 0xc084fc,
    roughness: 0.48,
    clearcoat: 0.2,
  });

  const stemMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.42,
  });

  // 2 bán cầu đại não có nếp nhăn gyri/sulci nổi 3D
  const makeHemi = (side) => {
    const geo = sculptVertices(new THREE.SphereGeometry(0.86, 56, 44), (x, y, z) => {
      const flatInner = side * x < -0.15 ? side * (-0.15 + (side * x + 0.15) * 0.25) : x;
      const folds =
        (Math.sin(x * 11 + z * 7) * Math.cos(y * 10 - z * 8) +
          Math.sin((x + y) * 14) * 0.45) *
        0.042;
      const len = Math.sqrt(x * x + y * y + z * z) || 1;
      return [
        (flatInner + (x / len) * folds) * 0.76,
        (y + (y / len) * folds) * 0.92,
        (z + (z / len) * folds) * 1.24,
      ];
    });
    const mesh = new THREE.Mesh(geo, cortexMat);
    mesh.position.set(side * 0.46, 0.25, 0);
    mesh.userData.isOuter = true;
    return mesh;
  };
  group.add(makeHemi(-1));
  group.add(makeHemi(1));

  // Thể chai (Corpus Callosum) bên trong (thấy khi X-ray)
  const corpus = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 14, 28, Math.PI), stemMat);
  corpus.rotation.y = Math.PI / 2;
  corpus.position.set(0, 0.1, 0);
  group.add(corpus);

  // Tiểu não có rãnh ngang (folia)
  const cereGeo = sculptVertices(new THREE.SphereGeometry(0.46, 36, 28), (x, y, z) => {
    const ridges = Math.sin(y * 34) * 0.02;
    return [x * 1.32, y * 0.72, z * 0.92 + ridges];
  });
  const cerebellum = new THREE.Mesh(cereGeo, cerebellumMat);
  cerebellum.position.set(0, -0.52, -0.46);
  group.add(cerebellum);

  // Cầu não & Hành não (Brainstem)
  const pons = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), stemMat);
  pons.scale.set(1.1, 0.9, 1.0);
  pons.position.set(0, -0.52, 0.02);
  group.add(pons);

  const medulla = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.13, 0.78, 18), stemMat);
  medulla.position.set(0, -0.95, -0.04);
  medulla.rotation.x = 0.14;
  group.add(medulla);

  return group;
}

function buildRealisticStomach(THREE) {
  const group = new THREE.Group();
  const tex = createOrganicTexture(THREE, "muscle", "#d97706", "rgba(180, 83, 9, 0.35)");

  const stomachMat = new THREE.MeshPhysicalMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.03,
    color: 0xea8a56,
    roughness: 0.36,
    clearcoat: 0.42,
    clearcoatRoughness: 0.25,
    transparent: true,
    opacity: 0.96,
  });

  const mucosaMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.5,
  });

  // Ống J-shape biến thiên bán kính: thực quản → đáy vị → thân vị phình to → hang môn vị → tá tràng
  const pts = [
    new THREE.Vector3(-0.32, 1.38, 0),
    new THREE.Vector3(-0.3, 0.85, 0),
    new THREE.Vector3(-0.62, 0.55, 0.04),
    new THREE.Vector3(-0.68, -0.15, 0.06),
    new THREE.Vector3(-0.22, -0.78, 0.02),
    new THREE.Vector3(0.42, -0.68, -0.02),
    new THREE.Vector3(0.74, -0.32, -0.06),
    new THREE.Vector3(0.92, -0.52, -0.08),
  ];

  const radiusFn = (t) => {
    if (t < 0.16) return 0.15;
    if (t < 0.48) return 0.15 + Math.sin(((t - 0.16) / 0.32) * Math.PI * 0.5) * 0.42;
    if (t < 0.78) return 0.57 - ((t - 0.48) / 0.3) * 0.34;
    return 0.22 - ((t - 0.78) / 0.22) * 0.07;
  };

  const pouch = new THREE.Mesh(createVariableTube(THREE, pts, radiusFn, 60, 26), stomachMat);
  pouch.userData.isOuter = true;
  group.add(pouch);

  // Đỉnh đáy vị (Fundus dome)
  const fundus = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), stomachMat);
  fundus.position.set(-0.62, 0.62, 0.02);
  fundus.userData.isOuter = true;
  group.add(fundus);

  // Nếp niêm mạc bên trong (hiện khi X-ray)
  const inner = new THREE.Mesh(createVariableTube(THREE, pts.slice(2, 6), () => 0.18, 28, 14), mucosaMat);
  group.add(inner);

  return group;
}

function buildRealisticRibcage(THREE) {
  const group = new THREE.Group();
  const boneTex = createOrganicTexture(THREE, "bone", "#f1f5f9", "rgba(148, 163, 184, 0.25)");

  const boneMat = new THREE.MeshPhysicalMaterial({
    map: boneTex,
    bumpMap: boneTex,
    bumpScale: 0.015,
    color: 0xf8fafc,
    roughness: 0.44,
    clearcoat: 0.15,
    transparent: true,
    opacity: 0.98,
  });

  const cartilageMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.32,
    clearcoat: 0.35,
    transparent: true,
    opacity: 0.88,
  });

  // 1. Xương ức 3 phần (cán ức + thân ức + mũi kiếm)
  const manubrium = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.1), boneMat);
  manubrium.position.set(0, 0.98, 0.72);
  group.add(manubrium);

  const sternalBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.92, 0.09), boneMat);
  sternalBody.position.set(0, 0.35, 0.76);
  group.add(sternalBody);

  const xiphoid = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), cartilageMat);
  xiphoid.rotation.x = Math.PI;
  xiphoid.position.set(0, -0.22, 0.74);
  group.add(xiphoid);

  // 2. Cột sống ngực (10 đốt sống có mỏm gai phía sau)
  for (let i = 0; i < 10; i++) {
    const y = 1.05 - i * 0.24;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.18, 16), boneMat);
    body.position.set(0, y, -0.78);
    group.add(body);

    const spinous = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.22), boneMat);
    spinous.position.set(0, y - 0.04, -0.95);
    spinous.rotation.x = 0.4;
    group.add(spinous);
  }

  // 3. 10 đôi xương sườn cong giải phẫu + sụn sườn nối xương ức
  for (let i = 0; i < 10; i++) {
    const yBack = 1.0 - i * 0.22;
    const yFront = yBack - 0.16;
    const width = 0.62 + Math.sin(((i + 1) / 10) * Math.PI) * 0.44;
    const isFloating = i >= 8;

    [-1, 1].forEach((side) => {
      const bonePts = [
        new THREE.Vector3(side * 0.14, yBack, -0.78),
        new THREE.Vector3(side * width * 0.82, yBack - 0.04, -0.58),
        new THREE.Vector3(side * width, yBack - 0.1, 0.05),
        new THREE.Vector3(side * width * (isFloating ? 0.85 : 0.68), yFront, isFloating ? 0.22 : 0.56),
      ];
      const ribMesh = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bonePts), 28, 0.042, 10, false),
        boneMat
      );
      ribMesh.userData.isOuter = true;
      group.add(ribMesh);

      if (!isFloating) {
        const targetY = i < 6 ? Math.max(-0.08, yFront + 0.05) : -0.14;
        const cartPts = [
          bonePts[3],
          new THREE.Vector3(side * width * 0.35, (yFront + targetY) / 2, 0.7),
          new THREE.Vector3(side * 0.12, targetY, 0.75),
        ];
        group.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cartPts), 14, 0.036, 8, false),
            cartilageMat
          )
        );
      }
    });
  }

  return group;
}

function build3DOrganGroup(THREE, model) {
  switch (model.id) {
    case "mdl-heart":
      return buildRealisticHeart(THREE);
    case "mdl-lungs":
      return buildRealisticLungs(THREE);
    case "mdl-brain":
      return buildRealisticBrain(THREE);
    case "mdl-stomach":
      return buildRealisticStomach(THREE);
    case "mdl-ribcage":
      return buildRealisticRibcage(THREE);
    default: {
      const g = new THREE.Group();
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.05, 3),
        new THREE.MeshPhysicalMaterial({
          color: model.color || "#0f766e",
          roughness: 0.35,
          clearcoat: 0.35,
          transparent: true,
          opacity: 0.96,
        })
      );
      m.userData.isOuter = true;
      g.add(m);
      return g;
    }
  }
}

export class Organ3DViewer {
  constructor(container) {
    this.container = container;
    this.THREE = null;
    this.mode = "initializing";
    this.zoom = 1;
    this.rotY = 0;
    this.rotX = 0.12;
    this.autoRotate = true;
    this.xray = false;
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.currentModel = null;
    this.clockStart = performance.now();

    this._bindInteractions();
  }

  async init() {
    try {
      const THREE = await import(THREE_CDN);
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      const width = this.container.clientWidth || 500;
      const height = this.container.clientHeight || 380;
      renderer.setSize(width, height);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.15, 4.5);

      // Ánh sáng studio y khoa 3 điểm
      scene.add(new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.85));

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
      keyLight.position.set(4.5, 6, 5.5);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.65);
      fillLight.position.set(-5, 1.5, 3);
      scene.add(fillLight);

      const rimLight = new THREE.PointLight(0x38bdf8, 1.1, 18);
      rimLight.position.set(-3, -2, -4.5);
      scene.add(rimLight);

      this.THREE = THREE;
      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.mode = "threejs";

      this.container.innerHTML = "";
      this.container.appendChild(renderer.domElement);

      this._resizeObserver = new ResizeObserver(() => this._handleResize());
      this._resizeObserver.observe(this.container);

      this._animate();
      return this.mode;
    } catch {
      this.mode = "svg-fallback";
      return this.mode;
    }
  }

  loadModel(model) {
    this.currentModel = model;
    this.resetView();

    if (this.mode === "threejs" && this.scene) {
      if (this.organGroup) {
        this.scene.remove(this.organGroup);
      }
      this.organGroup = build3DOrganGroup(this.THREE, model);
      this.scene.add(this.organGroup);
      this._applyXray();
    } else {
      this.container.innerHTML = `
        <div class="svg-fallback-box" id="svg-fallback-inner">
          ${getFallbackSvg(model.id, model.color)}
        </div>
      `;
      this._updateFallbackTransform();
    }
  }

  setZoom(value) {
    this.zoom = Math.max(0.6, Math.min(2.2, Number(value) || 1));
    if (this.mode === "threejs" && this.camera) {
      this.camera.position.z = 4.5 / this.zoom;
    } else {
      this._updateFallbackTransform();
    }
    return this.zoom;
  }

  rotateBy(deltaY, deltaX = 0) {
    this.rotY += deltaY;
    this.rotX = Math.max(-1.2, Math.min(1.2, this.rotX + deltaX));
    if (this.mode !== "threejs") {
      this._updateFallbackTransform();
    }
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
  }

  setXray(enabled) {
    this.xray = Boolean(enabled);
    if (this.mode === "threejs") {
      this._applyXray();
    } else {
      this._updateFallbackTransform();
    }
  }

  resetView() {
    this.zoom = 1;
    this.rotY = 0;
    this.rotX = 0.12;
    if (this.mode === "threejs" && this.camera) {
      this.camera.position.z = 4.5;
    } else {
      this._updateFallbackTransform();
    }
  }

  _applyXray() {
    if (!this.organGroup) return;
    this.organGroup.traverse((obj) => {
      if (obj.isMesh && obj.userData.isOuter && obj.material) {
        obj.material.opacity = this.xray ? 0.3 : 0.97;
        obj.material.wireframe = this.xray;
        obj.material.needsUpdate = true;
      }
    });
  }

  _updateFallbackTransform() {
    const el = this.container.querySelector("#svg-fallback-inner");
    if (!el) return;
    const deg = Math.round((this.rotY * 180) / Math.PI);
    el.style.transform = `scale(${this.zoom}) rotate(${deg}deg)`;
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

  _animate() {
    this.rafId = requestAnimationFrame(() => this._animate());
    if (this.organGroup) {
      if (this.autoRotate && !this.isDragging) {
        this.rotY += 0.0065;
      }
      this.organGroup.rotation.y = this.rotY;
      this.organGroup.rotation.x = this.rotX;

      // Chuyển động sinh lý nhẹ (nhịp tim / nhịp thở)
      const t = (performance.now() - this.clockStart) / 1000;
      if (this.organGroup.userData.animType === "heartbeat") {
        const beat = Math.pow(Math.max(0, Math.sin(t * 3.8)), 6) * 0.045;
        this.organGroup.scale.setScalar(1 + beat);
      } else if (this.organGroup.userData.animType === "breathing") {
        const breath = Math.sin(t * 1.4) * 0.032;
        this.organGroup.scale.set(1 + breath, 1 + breath * 0.5, 1 + breath);
      } else {
        this.organGroup.scale.setScalar(1);
      }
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

    const stopDrag = () => {
      this.isDragging = false;
    };
    this.container.addEventListener("pointerup", stopDrag);
    this.container.addEventListener("pointercancel", stopDrag);

    this.container.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const next = this.setZoom(this.zoom + (e.deltaY < 0 ? 0.1 : -0.1));
        this.container.dispatchEvent(new CustomEvent("viewer:zoom", { detail: { zoom: next } }));
      },
      { passive: false }
    );

    this.container.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this.rotateBy(-0.25);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        this.rotateBy(0.25);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        const next = this.setZoom(this.zoom + 0.15);
        this.container.dispatchEvent(new CustomEvent("viewer:zoom", { detail: { zoom: next } }));
      } else if (e.key === "-") {
        e.preventDefault();
        const next = this.setZoom(this.zoom - 0.15);
        this.container.dispatchEvent(new CustomEvent("viewer:zoom", { detail: { zoom: next } }));
      }
    });
  }
}
