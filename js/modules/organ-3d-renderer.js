/**
 * AnatomAR — High-Detail Anatomical 3D Organ Renderer (Three.js) + SVG 2D Fallback (TASK-12)
 * Mô phỏng sát 5 ảnh giải phẫu mẫu: Tim, Phổi + Trung thất + Cơ hoành, Não bộ cuộn gyri, Dạ dày + Tá tràng, Lồng ngực + Xương đòn/Bả vai/Cánh tay.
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
        <ellipse cx="110" cy="158" rx="34" ry="20" fill="#7c2d12" stroke="#ffffff" stroke-width="3" />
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

function createOrganicTexture(THREE, type, baseHex, detailHex) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (type === "heart" || type === "stomach") {
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = i % 3 === 0 ? detailHex : "rgba(255,255,255,0.08)";
      ctx.lineWidth = i % 4 === 0 ? 1.5 : 2.2;
      ctx.beginPath();
      const y = (i / 60) * size;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + Math.sin(i * 0.9) * 16, size * 0.7, y - Math.cos(i * 0.7) * 16, size, y);
      ctx.stroke();
    }
    // Mạng mao mạch nhỏ trên bề mặt
    ctx.strokeStyle = type === "stomach" ? "rgba(255,245,235,0.28)" : "rgba(127,29,29,0.35)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const sx = (i * 41) % size;
      const sy = (i * 67) % size;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 18, sy + 12, sx + 34, sy - 8);
      ctx.moveTo(sx + 16, sy + 6);
      ctx.lineTo(sx + 26, sy + 24);
      ctx.stroke();
    }
  } else if (type === "lung") {
    // Tiểu thùy phổi + điểm mạch máu cắt ngang
    for (let x = 0; x < size; x += 22) {
      for (let y = 0; y < size; y += 22) {
        ctx.strokeStyle = "rgba(136, 19, 55, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + ((y / 22) % 2) * 11, y, 10, 0, Math.PI * 2);
        ctx.stroke();
        if ((x + y) % 44 === 0) {
          ctx.fillStyle = (x % 44 === 0) ? "rgba(37,99,235,0.28)" : "rgba(220,38,38,0.28)";
          ctx.beginPath();
          ctx.arc(x + 6, y + 6, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (type === "brain") {
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = i % 2 === 0 ? "rgba(159, 18, 57, 0.22)" : "rgba(255,255,255,0.18)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const sx = (i * 31) % size;
      const sy = (i * 59) % size;
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + 30, sy - 20, sx + 60, sy + 28, sx + 90, sy - 6);
      ctx.stroke();
    }
  } else if (type === "bone") {
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(148, 163, 184, 0.14)" : "rgba(255, 255, 255, 0.2)";
      ctx.fillRect((i * 47) % size, (i * 73) % size, 14, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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

function addTube(THREE, group, pts, radius, mat, segs = 28) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 12, false), mat);
  group.add(mesh);
  return mesh;
}

/* ==========================================================================
   1. TIM — Khớp Ảnh 1 (Cung ĐM chủ 3 nhánh, SVC chẻ chữ Y, ĐM phổi xanh tím,
      mạng mạch vành xanh–đỏ phân nhánh dày đặc trên cơ tim)
   ========================================================================== */
function buildRealisticHeart(THREE) {
  const group = new THREE.Group();
  const heartTex = createOrganicTexture(THREE, "heart", "#c93b2b", "rgba(127, 29, 29, 0.45)");

  const muscleMat = new THREE.MeshPhysicalMaterial({
    map: heartTex,
    bumpMap: heartTex,
    bumpScale: 0.04,
    color: 0xd94332,
    roughness: 0.32,
    clearcoat: 0.48,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: 0.98,
  });

  const aortaMat = new THREE.MeshPhysicalMaterial({
    color: 0xe23d30,
    roughness: 0.28,
    clearcoat: 0.42,
    clearcoatRoughness: 0.22,
  });

  const svcMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a4fc4,
    roughness: 0.34,
    clearcoat: 0.36,
  });

  const pulmMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c73d6,
    roughness: 0.34,
    clearcoat: 0.38,
  });

  const corVeinMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.3,
    clearcoat: 0.4,
  });

  const corArteryMat = new THREE.MeshPhysicalMaterial({
    color: 0xfb7185,
    roughness: 0.32,
    clearcoat: 0.35,
  });

  const chamberMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0x991b1b,
    emissiveIntensity: 0.4,
    roughness: 0.4,
  });

  // Khối tâm thất trái & phải (mỏm tim nghiêng sang phải màn hình như Ảnh 1)
  const ventGeo = sculptVertices(new THREE.SphereGeometry(0.98, 52, 40), (x, y, z) => {
    const taper = y < 0 ? 1 + y * 0.42 : 1 - y * 0.1;
    const apexX = y < 0 ? -y * 0.38 : 0;
    const groove = Math.exp(-Math.pow((x - 0.12 + y * 0.25) * 6, 2)) * 0.07;
    return [x * 0.96 * taper + apexX, y * 1.18 - 0.22, z * 0.82 * taper - groove * Math.sign(z)];
  });
  const ventricles = new THREE.Mesh(ventGeo, muscleMat);
  ventricles.userData.isOuter = true;
  group.add(ventricles);

  // Tâm nhĩ phải (phồng tròn bên trái) & Tiểu nhĩ trái
  const rightAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.46, 30, 24), muscleMat);
  rightAtrium.scale.set(0.88, 1.08, 0.85);
  rightAtrium.position.set(-0.66, 0.36, 0.05);
  rightAtrium.userData.isOuter = true;
  group.add(rightAtrium);

  const leftAuricle = new THREE.Mesh(new THREE.SphereGeometry(0.36, 26, 20), muscleMat);
  leftAuricle.scale.set(1.1, 0.85, 0.82);
  leftAuricle.position.set(0.48, 0.48, -0.06);
  leftAuricle.userData.isOuter = true;
  group.add(leftAuricle);

  // Cung động mạch chủ (đỏ) vòng cao + 3 nhánh cổ–tay mở đầu ống
  addTube(THREE, group, [
    [-0.08, 0.32, 0.02],
    [-0.16, 0.88, 0.04],
    [0.06, 1.24, -0.02],
    [0.42, 1.12, -0.14],
    [0.42, 0.45, -0.32],
    [0.32, -0.95, -0.36],
  ], 0.2, aortaMat, 44);

  [
    { x: -0.08, y: 1.46, r: 0.075, h: 0.44, z: 0.04, rot: 0.14 },
    { x: 0.12, y: 1.48, r: 0.068, h: 0.42, z: -0.01, rot: 0.02 },
    { x: 0.3, y: 1.44, r: 0.065, h: 0.4, z: -0.06, rot: -0.1 },
  ].forEach((b) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.9, b.r, b.h, 18, 1, true), aortaMat);
    m.material.side = THREE.DoubleSide;
    m.position.set(b.x, b.y, b.z);
    m.rotation.z = b.rot;
    group.add(m);
  });

  // Tĩnh mạch chủ trên (xanh đậm) chẻ chữ Y ở đỉnh + Tĩnh mạch chủ dưới
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 1.05, 20), svcMat);
  svc.position.set(-0.56, 1.02, -0.06);
  group.add(svc);

  addTube(THREE, group, [[-0.56, 1.42, -0.06], [-0.74, 1.72, -0.04]], 0.11, svcMat, 12);
  addTube(THREE, group, [[-0.56, 1.42, -0.06], [-0.36, 1.72, -0.04]], 0.11, svcMat, 12);

  const ivc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.72, 20), svcMat);
  ivc.position.set(-0.46, -1.12, -0.18);
  group.add(ivc);

  // Thân động mạch phổi (xanh tím) vắt chéo phía trước + chia nhánh phải/trái
  addTube(THREE, group, [
    [-0.18, 0.28, 0.32],
    [0.08, 0.76, 0.3],
    [0.58, 0.88, 0.18],
    [0.82, 1.06, 0.14],
  ], 0.16, pulmMat, 30);

  // 2 tĩnh mạch phổi trái (đỏ) ở cạnh phải màn hình
  addTube(THREE, group, [[0.48, 0.56, -0.04], [0.92, 0.54, -0.02]], 0.085, aortaMat, 12);
  addTube(THREE, group, [[0.46, 0.36, -0.12], [0.88, 0.32, -0.14]], 0.08, aortaMat, 12);

  // Mạng lưới mạch vành phân nhánh dày đặc (giống Ảnh 1 — thân xanh dương + nhánh đỏ/xanh tỏa như rễ cây)
  const coronaryBranches = [
    // Rãnh gian thất trước (LAD)
    [[0.22, 0.42, 0.7], [0.3, 0.02, 0.84], [0.42, -0.45, 0.74], [0.56, -0.92, 0.48]],
    [[0.3, 0.02, 0.84], [0.62, -0.18, 0.72], [0.82, -0.45, 0.48]],
    [[0.36, -0.22, 0.8], [0.08, -0.42, 0.76], [-0.14, -0.68, 0.62]],
    [[0.42, -0.45, 0.74], [0.68, -0.62, 0.54]],
    // Nhánh vành phải (bên trái màn hình)
    [[-0.25, 0.35, 0.62], [-0.58, 0.1, 0.64], [-0.72, -0.35, 0.58], [-0.52, -0.82, 0.46]],
    [[-0.58, 0.1, 0.64], [-0.94, 0.25, 0.42], [-1.1, 0.48, 0.2]],
    [[-0.58, 0.1, 0.64], [-0.32, -0.35, 0.72], [-0.12, -0.78, 0.54]],
    [[-0.72, -0.35, 0.58], [-0.88, -0.64, 0.38]],
  ];
  coronaryBranches.forEach((pts, idx) => {
    const r = idx === 0 || idx === 4 ? 0.036 : 0.022;
    addTube(THREE, group, pts, r, corVeinMat, 22);
    // Nhánh động mạch vành đỏ mảnh chạy song song
    const offsetPts = pts.map(([x, y, z]) => [x + 0.03, y - 0.02, z + 0.015]);
    addTube(THREE, group, offsetPts, r * 0.68, corArteryMat, 18);
  });

  // Buồng tim bên trong (hiện khi bật X-ray)
  const lvCore = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), chamberMat);
  lvCore.scale.set(0.82, 1.32, 0.82);
  lvCore.position.set(0.28, -0.28, 0);
  group.add(lvCore);

  const rvCore = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), svcMat);
  rvCore.scale.set(0.75, 1.2, 0.75);
  rvCore.position.set(-0.24, -0.24, 0.06);
  group.add(rvCore);

  group.userData.animType = "heartbeat";
  return group;
}

/* ==========================================================================
   2. PHỔI — Khớp Ảnh 2 (Khí quản vòng sụn, SVC xanh chẻ Y, 2 lá phổi hồng
      có mạng phế quản–mạch phổi phân nhánh, Tim ở trung thất, Cơ hoành đỏ sẫm)
   ========================================================================== */
function buildRealisticLungs(THREE) {
  const group = new THREE.Group();
  const lungTex = createOrganicTexture(THREE, "lung", "#e9b3b8", "rgba(159, 18, 57, 0.3)");

  const lungMat = new THREE.MeshPhysicalMaterial({
    map: lungTex,
    bumpMap: lungTex,
    bumpScale: 0.022,
    color: 0xe6a8b0,
    roughness: 0.44,
    clearcoat: 0.25,
    transparent: true,
    opacity: 0.94,
  });

  const tracheaMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    roughness: 0.35,
    clearcoat: 0.25,
  });

  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
  const veinMat = new THREE.MeshPhysicalMaterial({ color: 0x475569, roughness: 0.38, clearcoat: 0.3 });
  const arteryMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.34, clearcoat: 0.35 });
  const diaphragmMat = new THREE.MeshPhysicalMaterial({
    color: 0x882428,
    roughness: 0.42,
    clearcoat: 0.28,
  });
  const pleuraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  // 1. Khí quản + 8 vòng sụn ở đỉnh
  const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.95, 22), tracheaMat);
  trachea.position.set(0, 1.05, -0.14);
  group.add(trachea);

  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.024, 10, 24), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.68 + i * 0.1, -0.14);
    group.add(ring);
  }

  // 2. Tĩnh mạch chủ trên chẻ chữ Y phía trước khí quản (như Ảnh 2)
  addTube(THREE, group, [[-0.14, 0.15, 0.18], [-0.14, 0.9, 0.14], [-0.52, 1.22, 0.1]], 0.095, veinMat, 20);
  addTube(THREE, group, [[-0.14, 0.9, 0.14], [0.44, 1.2, 0.1]], 0.09, veinMat, 16);
  // Động mạch chủ xuống (đỏ) ở giữa
  addTube(THREE, group, [[0.06, 0.95, -0.02], [0.06, -1.15, -0.12]], 0.11, arteryMat, 24);

  // 3. Phổi phải (3 thùy) & Phổi trái (2 thùy)
  const makeLung = (side) => {
    const geo = sculptVertices(new THREE.SphereGeometry(0.9, 44, 34), (x, y, z) => {
      const apex = y > 0 ? 1 - y * 0.42 : 1 + y * 0.08;
      const flatBase = y < -0.55 ? -0.55 + (y + 0.55) * 0.18 : y;
      const innerCut = side * x < -0.25 ? side * (-0.25 + (side * x + 0.25) * 0.28) : x;
      const fissure = Math.exp(-Math.pow((y - 0.05 + x * 0.25) * 9, 2)) * 0.06;
      return [innerCut * 0.74 * apex, flatBase * 1.48 + 0.08, z * 0.68 * apex - fissure];
    });
    const mesh = new THREE.Mesh(geo, lungMat);
    mesh.position.set(side * 0.84, 0.14, 0);
    mesh.userData.isOuter = true;
    return mesh;
  };
  group.add(makeLung(-1));
  group.add(makeLung(1));

  // 4. Cây phế quản & mạch máu phổi phân nhánh rõ rệt (đỏ + xanh lam + xanh ngọc)
  const treeBranches = [
    [[0, 0.62, -0.1], [-0.55, 0.36, 0.04], [-0.95, 0.6, 0.12]],
    [[-0.55, 0.36, 0.04], [-1.02, 0.05, 0.14], [-1.1, -0.38, 0.12]],
    [[0, 0.62, -0.1], [0.55, 0.36, 0.04], [0.96, 0.62, 0.12]],
    [[0.55, 0.36, 0.04], [1.02, 0.02, 0.14], [1.12, -0.4, 0.12]],
  ];
  treeBranches.forEach((pts, i) => {
    addTube(THREE, group, pts, 0.052, i % 2 === 0 ? tracheaMat : veinMat, 18);
    addTube(
      THREE,
      group,
      pts.map(([x, y, z]) => [x, y - 0.08, z + 0.08]),
      0.036,
      arteryMat,
      16
    );
  });

  // 5. Trái tim nhỏ nằm trong trung thất giữa lệch trái (như Ảnh 2)
  const miniHeart = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), arteryMat);
  miniHeart.scale.set(0.88, 1.12, 0.78);
  miniHeart.position.set(0.14, -0.08, 0.24);
  miniHeart.rotation.z = -0.25;
  group.add(miniHeart);

  // 6. Vòm cơ hoành đỏ sẫm + viền gân trung tâm trắng ngay dưới 2 đáy phổi (như Ảnh 2)
  const diaGeo = sculptVertices(new THREE.CylinderGeometry(1.42, 1.48, 0.62, 40, 12), (x, y, z) => {
    const dome = Math.cos(Math.min(1, Math.abs(x) / 1.4) * Math.PI * 0.5) * 0.22;
    const dipCenter = Math.exp(-x * x * 4.5) * 0.14;
    return [x, y + (y > 0 ? dome - dipCenter : 0), z * 0.58];
  });
  const diaphragm = new THREE.Mesh(diaGeo, diaphragmMat);
  diaphragm.position.set(0, -1.02, -0.02);
  group.add(diaphragm);

  const diaTrim = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.045, 10, 32, Math.PI), pleuraMat);
  diaTrim.scale.set(1.28, 0.32, 0.75);
  diaTrim.position.set(0, -0.74, 0.28);
  group.add(diaTrim);

  group.userData.animType = "breathing";
  return group;
}

/* ==========================================================================
   3. NÃO BỘ — Khớp Ảnh 3 (2 bán cầu hồng phấn với các nếp cuộn gyri dày tròn
      uốn lượn nổi 3D rõ nét, tiểu não đỏ nâu sẫm có rãnh ngang folia, thân não)
   ========================================================================== */
function buildRealisticBrain(THREE) {
  const group = new THREE.Group();
  const brainTex = createOrganicTexture(THREE, "brain", "#f3a4a8", "rgba(159, 18, 57, 0.22)");

  const cortexMat = new THREE.MeshPhysicalMaterial({
    map: brainTex,
    bumpMap: brainTex,
    bumpScale: 0.045,
    color: 0xf4a3a8,
    roughness: 0.36,
    clearcoat: 0.42,
    clearcoatRoughness: 0.24,
    transparent: true,
    opacity: 0.98,
  });

  const gyrusMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7b2b7,
    roughness: 0.34,
    clearcoat: 0.46,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: 0.98,
  });

  const cerebellumMat = new THREE.MeshPhysicalMaterial({
    color: 0x7a2832,
    roughness: 0.52,
    clearcoat: 0.18,
  });

  const stemMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1b5b9,
    roughness: 0.4,
    clearcoat: 0.28,
  });

  // Lõi 2 bán cầu đại não có rãnh sâu
  const makeHemi = (side) => {
    const geo = sculptVertices(new THREE.SphereGeometry(0.84, 56, 44), (x, y, z) => {
      const flatInner = side * x < -0.1 ? side * (-0.1 + (side * x + 0.1) * 0.2) : x;
      const sulci =
        (Math.sin(x * 13 + z * 9) * Math.cos(y * 12 - z * 7) + Math.sin((y + z) * 16) * 0.45) * 0.055;
      const len = Math.sqrt(x * x + y * y + z * z) || 1;
      return [
        (flatInner + (x / len) * sulci) * 0.78,
        (y + (y / len) * sulci) * 0.88,
        (z + (z / len) * sulci) * 1.24,
      ];
    });
    const mesh = new THREE.Mesh(geo, cortexMat);
    mesh.position.set(side * 0.44, 0.24, 0);
    mesh.userData.isOuter = true;
    return mesh;
  };
  group.add(makeHemi(-1));
  group.add(makeHemi(1));

  // Các dải hồi não (gyri) cuộn nổi dày tròn ôm dọc 2 bán cầu (tạo hiệu ứng giống hệt Ảnh 3!)
  [-1, 1].forEach((side) => {
    for (let ring = 0; ring < 7; ring++) {
      const pts = [];
      const zOff = -0.82 + ring * 0.27;
      for (let s = 0; s <= 12; s++) {
        const theta = -0.45 + (s / 12) * (Math.PI * 0.88);
        const wobbleZ = Math.sin(s * 1.9 + ring * 1.3) * 0.12;
        const rx = 0.66 * Math.sin(theta);
        const ry = 0.74 * Math.cos(theta);
        const z = zOff + wobbleZ;
        const zScale = Math.sqrt(Math.max(0.12, 1 - Math.pow(z / 1.12, 2)));
        pts.push([side * (0.44 + rx * zScale), 0.24 + ry * zScale, z]);
      }
      const gyrus = addTube(THREE, group, pts, 0.115, gyrusMat, 26);
      gyrus.userData.isOuter = true;
    }
  });

  // Thể chai bên trong (hiện khi X-ray)
  const corpus = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 14, 28, Math.PI), stemMat);
  corpus.rotation.y = Math.PI / 2;
  corpus.position.set(0, 0.15, 0);
  group.add(corpus);

  // Tiểu não màu đỏ nâu sẫm với rãnh ngang folia rõ nét (như Ảnh 3)
  const cereGeo = sculptVertices(new THREE.SphereGeometry(0.46, 44, 36), (x, y, z) => {
    const folia = Math.sin(y * 46) * 0.026;
    return [x * 1.24, y * 0.7, z * 0.88 + folia];
  });
  const cerebellum = new THREE.Mesh(cereGeo, cerebellumMat);
  cerebellum.position.set(0, -0.5, -0.46);
  group.add(cerebellum);

  // Cầu não & Hành não chéo xuống dưới
  const pons = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), stemMat);
  pons.position.set(0, -0.48, -0.02);
  group.add(pons);

  addTube(THREE, group, [[0, -0.48, -0.02], [0, -0.82, -0.06], [0, -1.16, 0.04]], 0.12, stemMat, 16);

  return group;
}

/* ==========================================================================
   4. DẠ DÀY — Khớp Ảnh 4 (Thực quản hở miệng, đáy vị phồng cao, bờ cong lớn
      mịn có vân mạch máu, cơ thắt môn vị thắt eo rõ và khúc tá tràng cong xuống)
   ========================================================================== */
function buildRealisticStomach(THREE) {
  const group = new THREE.Group();
  const stoTex = createOrganicTexture(THREE, "stomach", "#e87860", "rgba(185, 28, 28, 0.3)");

  const stomachMat = new THREE.MeshPhysicalMaterial({
    map: stoTex,
    bumpMap: stoTex,
    bumpScale: 0.028,
    color: 0xed826c,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
    transparent: true,
    opacity: 0.97,
  });

  const mucosaMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.5,
  });

  const vesselMat = new THREE.MeshStandardMaterial({
    color: 0xfecdd3,
    roughness: 0.35,
  });

  // Dáng chữ J chuẩn Ảnh 4 (Thực quản bên trái hơi nghiêng → Đáy vị cao bên phải → Thân vị phình → Eo môn vị → Tá tràng bên trái dưới)
  const pts = [
    new THREE.Vector3(-0.18, 1.38, 0),
    new THREE.Vector3(-0.1, 0.92, 0),
    new THREE.Vector3(0.32, 0.72, 0.04),
    new THREE.Vector3(0.68, 0.2, 0.06),
    new THREE.Vector3(0.46, -0.58, 0.04),
    new THREE.Vector3(-0.22, -0.82, 0.02),
    new THREE.Vector3(-0.62, -0.56, 0),
    new THREE.Vector3(-0.98, -0.45, -0.02),
    new THREE.Vector3(-1.12, -0.78, -0.04),
    new THREE.Vector3(-0.96, -1.16, -0.04),
  ];

  const radiusFn = (t) => {
    if (t < 0.14) return 0.15; // Thực quản
    if (t < 0.22) return 0.15 + ((t - 0.14) / 0.08) * 0.24; // Tâm vị
    if (t < 0.54) return 0.39 + Math.sin(((t - 0.22) / 0.32) * Math.PI) * 0.34; // Đáy vị & Thân vị phình lớn
    if (t < 0.7) return 0.39 - ((t - 0.54) / 0.16) * 0.23; // Hang môn vị thuôn nhỏ
    if (t < 0.76) return 0.14; // Cơ thắt môn vị thắt eo rõ
    return 0.18; // Tá tràng
  };

  const pouch = new THREE.Mesh(createVariableTube(THREE, pts, radiusFn, 72, 28), stomachMat);
  pouch.userData.isOuter = true;
  group.add(pouch);

  // Chỏm đáy vị phồng cao (Fundus dome)
  const fundus = new THREE.Mesh(new THREE.SphereGeometry(0.56, 30, 24), stomachMat);
  fundus.scale.set(0.95, 1.05, 0.85);
  fundus.position.set(0.46, 0.62, 0.03);
  fundus.userData.isOuter = true;
  group.add(fundus);

  // Vành miệng ống thực quản & tá tràng (tạo cảm giác ống hở giống Ảnh 4)
  const esoRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 12, 24), mucosaMat);
  esoRim.rotation.x = Math.PI / 2;
  esoRim.position.set(-0.18, 1.38, 0);
  group.add(esoRim);

  const duoRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 12, 24), mucosaMat);
  duoRim.rotation.x = Math.PI / 2;
  duoRim.rotation.y = -0.35;
  duoRim.position.set(-0.96, -1.16, -0.04);
  group.add(duoRim);

  // Mạng mạch vị–mạc nối phân nhánh tinh tế trên mặt trước dạ dày
  [
    [[0.62, 0.45, 0.48], [0.58, -0.05, 0.56], [0.24, -0.58, 0.48], [-0.24, -0.74, 0.34]],
    [[0.58, -0.05, 0.56], [0.22, 0.1, 0.56]],
    [[0.24, -0.58, 0.48], [0.05, -0.25, 0.54]],
  ].forEach((b) => addTube(THREE, group, b, 0.015, vesselMat, 18));

  // Nếp niêm mạc (rugae) bên trong khi bật X-ray
  const inner = new THREE.Mesh(createVariableTube(THREE, pts.slice(2, 6), () => 0.16, 28, 14), mucosaMat);
  group.add(inner);

  return group;
}

/* ==========================================================================
   5. KHUNG XƯƠNG LỒNG NGỰC — Khớp Ảnh 5 (2 xương đòn chữ S, 2 xương bả vai,
      khớp vai + đầu xương cánh tay, xương ức 3 phần, 12 đôi xương sườn, cột sống)
   ========================================================================== */
function buildRealisticRibcage(THREE) {
  const group = new THREE.Group();
  const boneTex = createOrganicTexture(THREE, "bone", "#e8eaed", "rgba(100, 116, 139, 0.2)");

  const boneMat = new THREE.MeshPhysicalMaterial({
    map: boneTex,
    bumpMap: boneTex,
    bumpScale: 0.016,
    color: 0xf1f5f9,
    roughness: 0.46,
    clearcoat: 0.12,
    transparent: true,
    opacity: 0.98,
  });

  const cartilageMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    roughness: 0.34,
    clearcoat: 0.25,
    transparent: true,
    opacity: 0.92,
  });

  // 1. Xương ức 3 phần (Cán ức hình thang rộng + Thân ức + Mũi kiếm)
  const manubrium = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.34, 6), boneMat);
  manubrium.scale.set(1.15, 1, 0.35);
  manubrium.position.set(0, 0.86, 0.66);
  group.add(manubrium);

  const sternalBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.085), boneMat);
  sternalBody.position.set(0, 0.22, 0.72);
  group.add(sternalBody);

  const xiphoid = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), cartilageMat);
  xiphoid.rotation.x = Math.PI;
  xiphoid.position.set(0, -0.34, 0.7);
  group.add(xiphoid);

  // 2. Xương đòn (Clavicle) 2 bên cong chữ S + Xương bả vai (Scapula) + Đầu xương cánh tay (Humerus)
  [-1, 1].forEach((side) => {
    // Xương đòn chữ S
    addTube(
      THREE,
      group,
      [
        [side * 0.18, 0.98, 0.65],
        [side * 0.62, 1.06, 0.56],
        [side * 1.08, 1.02, 0.22],
        [side * 1.38, 0.98, 0.06],
      ],
      0.052,
      boneMat,
      20
    );

    // Xương bả vai (tam giác dẹt phía sau lưng)
    const scapula = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.88, 3), boneMat);
    scapula.scale.set(1.0, 1.0, 0.16);
    scapula.rotation.z = side * 0.22;
    scapula.rotation.x = Math.PI;
    scapula.position.set(side * 0.88, 0.42, -0.68);
    group.add(scapula);

    // Chỏm khớp vai + thân trên xương cánh tay (như Ảnh 5)
    const humHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), boneMat);
    humHead.position.set(side * 1.44, 0.84, -0.02);
    group.add(humHead);

    addTube(
      THREE,
      group,
      [
        [side * 1.48, 0.82, -0.02],
        [side * 1.66, 0.2, -0.06],
        [side * 1.82, -0.55, -0.08],
      ],
      0.085,
      boneMat,
      16
    );
  });

  // 3. Cột sống cổ & ngực (13 đốt sống có mỏm gai)
  for (let i = 0; i < 13; i++) {
    const y = 1.36 - i * 0.21;
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.16, 16), boneMat);
    vert.position.set(0, y, -0.68);
    group.add(vert);

    const spinous = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.22), boneMat);
    spinous.position.set(0, y - 0.04, -0.85);
    spinous.rotation.x = 0.42;
    group.add(spinous);
  }

  // 4. 12 đôi xương sườn (7 thật + 3 giả nhập cung sườn + 2 cụt)
  for (let i = 0; i < 12; i++) {
    const yBack = 1.08 - i * 0.19;
    const yFront = yBack - 0.18;
    const width = 0.56 + Math.sin(((i + 1) / 12) * Math.PI) * 0.52;
    const isFloating = i >= 10;

    [-1, 1].forEach((side) => {
      const ribPts = [
        new THREE.Vector3(side * 0.14, yBack, -0.68),
        new THREE.Vector3(side * width * 0.84, yBack - 0.04, -0.52),
        new THREE.Vector3(side * width, yBack - 0.1, 0.06),
        new THREE.Vector3(side * width * (isFloating ? 0.8 : 0.66), yFront, isFloating ? 0.18 : 0.52),
      ];
      const rib = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 26, 0.038, 10, false),
        boneMat
      );
      rib.userData.isOuter = true;
      group.add(rib);

      if (!isFloating) {
        const targetY = i < 7 ? Math.max(-0.24, yFront + 0.04) : -0.26;
        const targetX = i < 7 ? side * 0.12 : side * (0.16 + (i - 6) * 0.14);
        const cartPts = [
          ribPts[3],
          new THREE.Vector3(side * width * 0.36, (yFront + targetY) / 2, 0.66),
          new THREE.Vector3(targetX, targetY, 0.7),
        ];
        group.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cartPts), 14, 0.032, 8, false),
            cartilageMat
          )
        );
      }
    });
  }

  group.scale.setScalar(0.86);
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
    this.rotX = 0.08;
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
      renderer.toneMappingExposure = 1.16;

      const width = this.container.clientWidth || 500;
      const height = this.container.clientHeight || 380;
      renderer.setSize(width, height);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.1, 4.7);

      scene.add(new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.9));

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.5);
      keyLight.position.set(4.5, 6, 5.5);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.72);
      fillLight.position.set(-5, 1.5, 3.5);
      scene.add(fillLight);

      const rimLight = new THREE.PointLight(0x38bdf8, 1.15, 20);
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
      this.camera.position.z = 4.7 / this.zoom;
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
    this.rotX = 0.08;
    if (this.mode === "threejs" && this.camera) {
      this.camera.position.z = 4.7;
    } else {
      this._updateFallbackTransform();
    }
  }

  _applyXray() {
    if (!this.organGroup) return;
    this.organGroup.traverse((obj) => {
      if (obj.isMesh && obj.userData.isOuter && obj.material) {
        obj.material.opacity = this.xray ? 0.28 : 0.97;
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
        this.rotY += 0.006;
      }
      this.organGroup.rotation.y = this.rotY;
      this.organGroup.rotation.x = this.rotX;

      const t = (performance.now() - this.clockStart) / 1000;
      if (this.organGroup.userData.animType === "heartbeat") {
        const beat = Math.pow(Math.max(0, Math.sin(t * 3.8)), 6) * 0.04;
        this.organGroup.scale.setScalar(1 + beat);
      } else if (this.organGroup.userData.animType === "breathing") {
        const breath = Math.sin(t * 1.4) * 0.028;
        this.organGroup.scale.set(1 + breath, 1 + breath * 0.45, 1 + breath);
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
