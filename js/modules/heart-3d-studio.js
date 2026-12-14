/**
 * AnatomAR — Hyper-Realistic Interactive 3D Human Heart Studio (Three.js ES Modules)
 * - Procedural 3D Simplex-noise asymmetrical myocardium + major vessels + branching coronary network
 * - MeshPhysicalMaterial (clearcoat 1.0, wet sheen) + Custom GLSL Subsurface Scattering (onBeforeCompile)
 * - Dual-phase cardiac cycle in vertex shader (Atrial systole -> 120ms -> Ventricular systole with twist & apex lift -> Aortic pulse wave)
 * - Studio HDRI (PMREMGenerator), 3-point lighting, ACESFilmicToneMapping, UnrealBloomPass, OrbitControls
 * - 12 interactive anatomical parts with double-click raycasting & deep medical knowledge drawer
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* ==========================================================================
   1. 3D SIMPLEX NOISE (Procedural Organic Myocardium Sculpting)
   ========================================================================== */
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
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const x0 = xin - (i - t);
  const y0 = yin - (j - t);
  const z0 = zin - (k - t);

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

/* ==========================================================================
   2. 12 BỘ PHẬN GIẢI PHẪU CHI TIẾT (NHÁY ĐÚP CHUỘT ĐỂ XEM KIẾN THỨC SÂU)
   ========================================================================== */
const ANATOMY_PARTS = [
  {
    id: "aortic-arch",
    num: 1,
    name: "Cung động mạch chủ & 3 nhánh",
    latin: "Arcus aortae",
    category: "Hệ đại tuần hoàn · Mạch đàn hồi",
    pos: [0.08, 1.38, 0.02],
    camPos: [0.3, 1.9, 3.2],
    summary: "Động mạch lớn nhất cơ thể, vồng lên trên và ra sau, phân chia 3 nhánh nuôi đầu, cổ và hai chi trên.",
    structure: [
      "Thân động mạch cánh tay đầu (Brachiocephalic trunk) tách đầu tiên bên phải.",
      "Động mạch cảnh chung trái (Left common carotid) đi thẳng lên nuôi nửa đầu trái.",
      "Động mạch dưới đòn trái (Left subclavian) cấp máu chi trên trái.",
      "Thành động mạch giàu sợi đàn hồi giúp duy trì sóng áp lực mạch (Windkessel effect) sau thì tâm thu."
    ],
    clinical: "Phình tách động mạch chủ (Aortic dissection) hoặc hẹp eo động mạch chủ là cấp cứu tim mạch tối khẩn cấp; quan sát thấy sóng giãn mạch truyền dọc cung ngay sau pha tâm thất thu.",
    tip: "Thứ tự 3 nhánh từ phải sang trái: 'Cánh tay đầu → Cảnh chung trái → Dưới đòn trái' (ABC: Aortic arch → Brachiocephalic, Carotid, Subclavian)."
  },
  {
    id: "svc",
    num: 2,
    name: "Tĩnh mạch chủ trên (SVC)",
    latin: "Vena cava superior",
    category: "Hệ tĩnh mạch lớn · Máu nghèo O₂",
    pos: [-0.64, 1.15, -0.05],
    camPos: [-2.1, 1.4, 3.2],
    summary: "Hợp lưu từ hai tĩnh mạch cánh tay đầu (hình chữ Y), dẫn toàn bộ máu tĩnh mạch từ đầu, cổ, chi trên và thành ngực đổ vào tâm nhĩ phải.",
    structure: [
      "Chiều dài trung bình ~7 cm, đường kính ~2 cm, không có van tĩnh mạch.",
      "Nhận thêm tĩnh mạch đơn (Azygos vein) ở mặt sau trước khi đổ vào phần trên tâm nhĩ phải."
    ],
    clinical: "Hội chứng chèn ép tĩnh mạch chủ trên (do u trung thất hoặc u phổi phải) gây phù áo khoác, tĩnh mạch cổ nổi rõ.",
    tip: "Tĩnh mạch chủ trên nằm bên PHẢI động mạch chủ lên và tạo thành phần trên của bờ phải bóng tim trên phim X-quang."
  },
  {
    id: "ivc",
    num: 3,
    name: "Tĩnh mạch chủ dưới (IVC)",
    latin: "Vena cava inferior",
    category: "Hệ tĩnh mạch lớn · Máu nghèo O₂",
    pos: [-0.5, -1.12, -0.2],
    camPos: [-1.8, -1.3, 3.3],
    summary: "Dẫn máu tĩnh mạch từ hai chi dưới, vùng chậu và các tạng ổ bụng xuyên qua lỗ cơ hoành (ngang đốt sống T8) đổ vào phần dưới tâm nhĩ phải.",
    structure: [
      "Đi qua lỗ tĩnh mạch chủ của cơ hoành ngang mức đốt sống ngực T8.",
      "Lỗ đổ vào tâm nhĩ phải có nếp van Eustachian (di tích tuần hoàn bào thai)."
    ],
    clinical: "Đánh giá đường kính và độ xẹp tĩnh mạch chủ dưới trên siêu âm tim giúp ước lượng áp lực nhĩ phải và tình trạng thể tích dịch tuần hoàn.",
    tip: "Quy tắc '8–10–12' cơ hoành: T8 = Tĩnh mạch chủ dưới (IVC)."
  },
  {
    id: "pulmonary-trunk",
    num: 4,
    name: "Thân & Động mạch phổi",
    latin: "Truncus pulmonalis",
    category: "Hệ tiểu tuần hoàn",
    pos: [0.22, 0.82, 0.34],
    camPos: [0.8, 1.1, 3.3],
    summary: "Xuất phát từ nón động mạch của tâm thất phải, vắt chéo phía trước gốc động mạch chủ rồi chia đôi thành động mạch phổi phải và trái.",
    structure: [
      "Ngăn cách với tâm thất phải bởi van động mạch phổi (3 lá tổ chim).",
      "Mang máu NGHÈO oxy từ thất phải lên mao mạch phế nang để trao đổi khí.",
      "Liên kết với mặt dưới cung động mạch chủ bởi dây chằng động mạch (di tích ống động mạch)."
    ],
    clinical: "Thuyên tắc động mạch phổi cấp (PE) do huyết khối tĩnh mạch sâu chi dưới di chuyển lên gây suy thất phải cấp.",
    tip: "Ngoại lệ quan trọng: Động mạch phổi mang máu nghèo O₂, còn Tĩnh mạch phổi mang máu giàu O₂."
  },
  {
    id: "pulmonary-veins",
    num: 5,
    name: "4 Tĩnh mạch phổi",
    latin: "Venae pulmonales",
    category: "Hệ tiểu tuần hoàn · Máu giàu O₂",
    pos: [0.76, 0.44, -0.22],
    camPos: [2.4, 0.6, -2.8],
    summary: "Gồm 2 tĩnh mạch phổi phải và 2 tĩnh mạch phổi trái (trên & dưới), đưa máu giàu oxy từ phổi trở về mặt sau tâm nhĩ trái.",
    structure: [
      "Không có van ở lỗ đổ vào tâm nhĩ trái.",
      "Cơ tim nhĩ trái lan nhẹ vào đoạn gần của các tĩnh mạch phổi."
    ],
    clinical: "Vùng lỗ đổ của 4 tĩnh mạch phổi vào nhĩ trái là nơi khởi phát phổ biến nhất của ổ loạn nhịp trong Rung nhĩ (mục tiêu của kỹ thuật triệt đốt cô lập tĩnh mạch phổi).",
    tip: "Mặt sau tim (đáy tim) chủ yếu do Tâm nhĩ trái + 4 lỗ tĩnh mạch phổi tạo thành."
  },
  {
    id: "right-atrium",
    num: 6,
    name: "Tâm nhĩ phải & Tiểu nhĩ phải",
    latin: "Atrium dextrum",
    category: "Buồng tim trên · Khởi phát nhịp",
    pos: [-0.72, 0.38, 0.14],
    camPos: [-2.6, 0.5, 2.7],
    summary: "Buồng nhận toàn bộ máu tĩnh mạch hệ thống từ SVC, IVC và xoang vành; co bóp ở pha ĐẦU TIÊN (tâm nhĩ thu) trước tâm thất ~120ms.",
    structure: [
      "Chứa Nút xoang nhĩ (SA Node — chủ nhịp tự nhiên 60–100 nhịp/phút) ngay gần lỗ đổ SVC.",
      "Thành trước có các cơ lược (pectinate muscles) trong tiểu nhĩ phải; vách liên nhĩ có hố bầu dục.",
      "Đẩy máu xuống tâm thất phải qua Van ba lá."
    ],
    clinical: "Bờ phải bóng tim trên phim X-quang ngực thẳng chủ yếu do tâm nhĩ phải tạo nên; phì đại nhĩ phải gây sóng P cao nhọn trên ECG.",
    tip: "Nút xoang (SA) và Nút nhĩ–thất (AV) đều nằm trong Tâm nhĩ phải."
  },
  {
    id: "left-atrium",
    num: 7,
    name: "Tâm nhĩ trái & Tiểu nhĩ trái",
    latin: "Atrium sinistrum",
    category: "Buồng tim trên · Đáy tim",
    pos: [0.46, 0.52, -0.42],
    camPos: [1.5, 0.7, -3.4],
    summary: "Nằm phía sau nhất của tim (tạo nên đáy tim), nhận máu giàu oxy từ 4 tĩnh mạch phổi và bơm xuống tâm thất trái qua van hai lá.",
    structure: [
      "Nằm sát phía trước thực quản (nên siêu âm tim qua thực quản cho hình ảnh nhĩ trái cực rõ).",
      "Tiểu nhĩ trái thò ra phía trước bên trái thân động mạch phổi."
    ],
    clinical: "Trong rung nhĩ hoặc hẹp van hai lá, máu ứ trệ dễ tạo cục máu đông trong tiểu nhĩ trái gây đột quỵ tắc mạch não.",
    tip: "Nhĩ trái nằm SAU nhất, sát thực quản — dễ gây khó nuốt nếu giãn to."
  },
  {
    id: "right-ventricle",
    num: 8,
    name: "Tâm thất phải",
    latin: "Ventriculus dexter",
    category: "Buồng tim dưới · Mặt ức sườn",
    pos: [-0.26, -0.18, 0.78],
    camPos: [-1.1, -0.2, 3.4],
    summary: "Chiếm phần lớn mặt trước (mặt ức sườn) của tim, có thiết diện hình lưỡi liềm ôm lấy thất trái, tống máu áp lực thấp lên động mạch phổi.",
    structure: [
      "Thành cơ mỏng hơn thất trái (khoảng 3–5 mm) vì sức cản mạch phổi thấp.",
      "Bên trong có 3 cơ nhú gắn dây chằng vào van ba lá và dải điều hòa (moderator band) chứa nhánh phải bó His."
    ],
    clinical: "Do nằm ngay sau xương ức, tâm thất phải là buồng dễ bị tổn thương nhất trong vết thương đâm xuyên vùng ngực trước.",
    tip: "Mặt trước tim = Thất phải chiếm ưu thế; mặt trái & mỏm tim = Thất trái chiếm ưu thế."
  },
  {
    id: "left-ventricle",
    num: 9,
    name: "Tâm thất trái & Mỏm tim",
    latin: "Ventriculus sinister & Apex cordis",
    category: "Buồng tim chính · Đại tuần hoàn",
    pos: [0.54, -0.68, 0.58],
    camPos: [1.8, -0.8, 3.2],
    summary: "Buồng bơm mạnh nhất với thành cơ dày 10–15 mm (gấp 2–3 lần thất phải), co bóp xoắn vặn (torsional twist) nâng nhẹ mỏm tim để tống máu vào động mạch chủ.",
    structure: [
      "Tạo nên mỏm tim (đập tại khoảng liên sườn 5 đường giữa đòn trái).",
      "Cấu trúc sợi cơ tim xoắn ốc 3 lớp giúp tạo chuyển động vắt xoắn hiệu quả cao trong thì tâm thu.",
      "Có 2 cơ nhú lớn (trước và sau) neo chặt van hai lá."
    ],
    clinical: "Tăng huyết áp kéo dài hoặc hẹp van động mạch chủ gây phì đại đồng tâm thất trái, lâu ngày dẫn tới suy tim trái.",
    tip: "Mỏm tim = Khoảng liên sườn 5, đường giữa đòn trái; thành thất trái dày gấp 3 lần thất phải."
  },
  {
    id: "lad-artery",
    num: 10,
    name: "Động mạch gian thất trước (LAD)",
    latin: "Ramus interventricularis anterior",
    category: "Hệ mạch vành trái (LCA)",
    pos: [0.28, -0.1, 0.84],
    camPos: [1.0, -0.1, 2.8],
    summary: "Nhánh lớn nhất của động mạch vành trái (LCA), chạy dọc rãnh gian thất trước hướng về mỏm tim, chia các nhánh chéo nuôi thành trước thất trái.",
    structure: [
      "Cấp máu cho thành trước thất trái, mỏm tim và 2/3 trước vách gian thất.",
      "Đi kèm sát bên là Tĩnh mạch tim lớn (Great Cardiac Vein) trong rãnh gian thất trước."
    ],
    clinical: "Được mệnh danh lâm sàng là nhánh nguy hiểm nhất khi tắc nghẽn đoạn gần vì nuôi diện tích cơ tim thất trái rất lớn.",
    tip: "LCA chia 2 nhánh chính: LAD (đi thẳng xuống rãnh gian thất trước) và LCx (vòng sang trái ra sau)."
  },
  {
    id: "rca-veins",
    num: 11,
    name: "Động mạch vành phải (RCA) & Tĩnh mạch tim",
    latin: "Arteria coronaria dextra",
    category: "Hệ mạch vành phải",
    pos: [-0.66, -0.16, 0.6],
    camPos: [-2.3, -0.2, 2.9],
    summary: "Xuất phát từ xoang động mạch chủ phải, chạy trong rãnh vành phải vòng ra mặt hoành, cấp máu cho nhĩ phải, thất phải và hệ nút dẫn truyền.",
    structure: [
      "Cấp máu cho Nút xoang (~60%) và Nút nhĩ–thất (~80–90% trường hợp).",
      "Hệ tĩnh mạch tim thu gom máu đã dùng từ cơ tim đổ về xoang vành ở mặt sau để trở lại nhĩ phải."
    ],
    clinical: "Tắc động mạch vành phải thường gây nhồi máu thành dưới kèm nhịp chậm hoặc block nhĩ–thất do thiếu máu nút AV.",
    tip: "RCA nuôi tim phải + hệ nút nhịp (SA/AV) → tắc RCA hay gặp nhịp chậm/block dẫn truyền."
  },
  {
    id: "heart-valves",
    num: 12,
    name: "Hệ 4 Van tim & Vách gian thất",
    latin: "Valvae cordis & Septum interventriculare",
    category: "Cấu trúc trong (Bật chế độ Mặt cắt để xem)",
    pos: [0.02, 0.14, 0.2],
    camPos: [0.2, 0.25, 2.7],
    summary: "4 van một chiều giữ dòng máu chảy đúng hướng theo chu chuyển tim: Van 2 lá, Van 3 lá (nhĩ–thất) và Van ĐM chủ, Van ĐM phổi (tổ chim).",
    structure: [
      "Van 2 lá (trái) & Van 3 lá (phải): có dây chằng gân và cơ nhú neo giữ.",
      "Van ĐM chủ & Van ĐM phổi: mỗi van 3 lá bán nguyệt, KHÔNG có dây chằng hay cơ nhú.",
      "Vách gian thất gồm phần màng (trên) và phần cơ dày (dưới) ngăn cách hoàn toàn máu đỏ và máu đen."
    ],
    clinical: "Tiếng tim T1 sinh ra khi đóng van nhĩ–thất (đầu tâm thu); tiếng T2 sinh ra khi đóng van tổ chim (đầu tâm trương). Bật chế độ 'Mặt cắt' để quan sát trực tiếp!",
    tip: "Nhớ nhanh: 'Trái 2 – Phải 3'; T1 = đóng van nhĩ–thất, T2 = đóng van động mạch."
  }
];

/* ==========================================================================
   3. PROCEDURAL STUDIO HDRI (PMREMGenerator) + MUSCLE STRIATION TEXTURES
   ========================================================================== */
function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x06070a);

  // Studio softbox panels for crisp wet pericardial clearcoat reflections
  const panels = [
    { pos: [6, 5, 5], rot: [0, -Math.PI / 4, 0], size: [6, 4], color: 0xfff1e6, intensity: 4.0 },
    { pos: [-6, 2, 4], rot: [0, Math.PI / 3, 0], size: [5, 5], color: 0x93c5fd, intensity: 2.2 },
    { pos: [0, 7, -3], rot: [Math.PI / 2.2, 0, 0], size: [8, 3], color: 0xffffff, intensity: 3.5 },
    { pos: [0, -4, -6], rot: [0, 0, 0], size: [7, 4], color: 0xff6b4a, intensity: 2.6 },
  ];

  panels.forEach((p) => {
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

function createMuscleStriationMaps() {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  // Deep crimson / oxblood base
  cCtx.fillStyle = "#7a141c";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Helical muscle fibers (striations)
  for (let i = 0; i < 220; i++) {
    const y = (i / 220) * size;
    const shade = i % 3 === 0 ? "rgba(55, 8, 12, 0.42)" : "rgba(185, 42, 48, 0.24)";
    cCtx.strokeStyle = shade;
    cCtx.lineWidth = i % 5 === 0 ? 3.2 : 1.6;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.bezierCurveTo(size * 0.3, y + Math.sin(i * 0.4) * 26, size * 0.7, y - Math.cos(i * 0.35) * 26, size, y + 18);
    cCtx.stroke();

    bCtx.strokeStyle = i % 2 === 0 ? "rgba(230,230,230,0.35)" : "rgba(40,40,40,0.4)";
    bCtx.lineWidth = 2.0;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.bezierCurveTo(size * 0.3, y + Math.sin(i * 0.4) * 26, size * 0.7, y - Math.cos(i * 0.35) * 26, size, y + 18);
    bCtx.stroke();
  }

  // Subtle epicardial micro-capillaries
  cCtx.strokeStyle = "rgba(38, 18, 42, 0.28)";
  cCtx.lineWidth = 1.1;
  for (let i = 0; i < 42; i++) {
    const x = (i * 67) % size;
    const y = (i * 113) % size;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.quadraticCurveTo(x + 28, y + 16, x + 52, y - 14);
    cCtx.moveTo(x + 24, y + 8);
    cCtx.lineTo(x + 40, y + 36);
    cCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(2, 2);
  bumpMap.repeat.set(2, 2);
  return { map, bumpMap };
}

/* ==========================================================================
   4. CUSTOM GLSL SHADER INJECTION (SSS + DUAL-PHASE CARDIAC CYCLE)
   ========================================================================== */
const cardiacUniforms = {
  uAtrial: { value: 0.0 },
  uVentricular: { value: 0.0 },
  uAorticPulse: { value: 0.0 },
  uCutaway: { value: 0.0 },
};

function enhanceMyocardiumMaterial(mat, role = "myocardium") {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAtrial = cardiacUniforms.uAtrial;
    shader.uniforms.uVentricular = cardiacUniforms.uVentricular;
    shader.uniforms.uAorticPulse = cardiacUniforms.uAorticPulse;
    shader.uniforms.uCutaway = cardiacUniforms.uCutaway;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uAtrial;
         uniform float uVentricular;
         uniform float uAorticPulse;
         varying vec3 vHeartLocalPos;
         varying vec2 vTubeUv;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vHeartLocalPos = position;
         vTubeUv = uv;
         ${
           role === "aorta"
             ? `
         // Traveling pressure pulse wave up through Aortic Arch right after ventricular systole
         float waveCenter = uAorticPulse * 1.15;
         float pulse = exp(-pow((uv.x - waveCenter) * 5.2, 2.0)) * smoothstep(0.0, 0.12, uAorticPulse) * (1.0 - smoothstep(0.85, 1.0, uAorticPulse));
         transformed += normal * (pulse * 0.028);
         `
             : `
         // Dual-phase biological contraction (NO uniform scaling):
         // 1) Atrial systole compresses upper atrial region first
         float atrialMask = smoothstep(0.18, 0.65, position.y);
         transformed.xz *= (1.0 - uAtrial * 0.075 * atrialMask);
         transformed.y -= uAtrial * 0.03 * atrialMask;

         // 2) Ventricular systole ~120ms later: radial squeeze + helical torsional twist + apex lift
         float ventMask = 1.0 - smoothstep(-0.1, 0.45, position.y);
         float radialSqueeze = 1.0 - uVentricular * 0.088 * ventMask;
         transformed.xz *= radialSqueeze;

         float twistAngle = uVentricular * 0.14 * ventMask * clamp(-position.y + 0.3, 0.0, 1.4);
         float c = cos(twistAngle);
         float s = sin(twistAngle);
         transformed.xz = mat2(c, -s, s, c) * transformed.xz;

         // Subtle apex lift toward base during systole
         float apexLift = uVentricular * 0.085 * smoothstep(0.1, -1.1, position.y);
         transformed.y += apexLift;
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
         // Clean anterior cutaway window when Cutaway mode is active
         if (uCutaway > 0.5 && vHeartLocalPos.z > 0.16 && vHeartLocalPos.y < 0.55 && vHeartLocalPos.y > -1.05 && abs(vHeartLocalPos.x) < 0.85) {
           discard;
         }`
      )
      .replace(
        "#include <dithering_fragment>",
        `// Subsurface Scattering (SSS) warm reddish-orange translucency along grazing rim angles
         vec3 viewDirW = normalize(vViewPosition);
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

/* ==========================================================================
   5. PROCEDURAL HIGH-DETAIL HEART ANATOMY BUILDER
   ========================================================================== */
function buildHyperRealisticHeart() {
  const root = new THREE.Group();
  const { map: muscleMap, bumpMap: muscleBump } = createMuscleStriationMaps();

  const myocardiumMat = enhanceMyocardiumMaterial(
    new THREE.MeshPhysicalMaterial({
      map: muscleMap,
      bumpMap: muscleBump,
      bumpScale: 0.045,
      color: 0x991b22,
      roughness: 0.35,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    }),
    "myocardium"
  );

  // Paler, semi-translucent pinkish-cream elastic tissue for major arterial vessels (Aorta)
  const aortaMat = enhanceMyocardiumMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6afa6,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.95,
      clearcoatRoughness: 0.14,
      transmission: 0.12,
      thickness: 0.6,
      side: THREE.DoubleSide,
    }),
    "aorta"
  );

  // Semi-translucent bluish-violet elastic tissue for Vena Cava & Pulmonary Trunk
  const veinVesselMat = enhanceMyocardiumMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x45588c,
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      side: THREE.DoubleSide,
    }),
    "myocardium"
  );

  const pulmVesselMat = enhanceMyocardiumMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x6c7eb5,
      roughness: 0.3,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide,
    }),
    "myocardium"
  );

  const corArteryMat = enhanceMyocardiumMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    }),
    "myocardium"
  );

  const corVeinMat = enhanceMyocardiumMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e40af,
      roughness: 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    }),
    "myocardium"
  );

  const fatMat = enhanceMyocardiumMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      roughness: 0.45,
      clearcoat: 0.7,
      clearcoatRoughness: 0.22,
    }),
    "myocardium"
  );

  const wireMaterials = [myocardiumMat, aortaMat, veinVesselMat, pulmVesselMat, corArteryMat, corVeinMat, fatMat];

  // --- A. ASYMMETRICAL MYOCARDIUM (High-subdivision + 3D Simplex noise + sulci) ---
  const ventGeo = new THREE.SphereGeometry(1.0, 80, 64);
  const pos = ventGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Taper smoothly toward conical apex shifted left-inferior-anterior
    const lowerT = Math.max(0, -y);
    const taper = y < 0 ? 1.0 - lowerT * 0.46 : 1.0 - y * 0.12;
    const apexShiftX = lowerT * 0.42;
    const apexShiftZ = lowerT * 0.14;

    // Distinct asymmetrical Left Ventricle (thicker/rounder on +X) vs Right Ventricle (flatter crescent on -X/+Z)
    const lvBulge = x > 0 ? 1.08 : 0.95;
    const rvAnteriorBulge = x < 0.1 && z > 0 ? 0.08 * Math.exp(-Math.pow((x + 0.3) * 2.5, 2)) : 0;

    // Deep Anterior & Posterior Interventricular Sulcus grooves
    const sulcusLine = x - (0.08 - y * 0.28);
    const sulcusGroove = Math.exp(-Math.pow(sulcusLine * 6.5, 2)) * 0.095;

    // Coronary sulcus horizontal indentation near base (y ~ 0.36)
    const coronaryGroove = Math.exp(-Math.pow((y - 0.34) * 9.0, 2)) * 0.065;

    // Multi-layered 3D Simplex noise for organic muscle irregularity (never a smooth sphere!)
    const organic = fbmNoise(x * 1.15, y * 1.15, z * 1.15) * 0.055;

    let nx = x * 0.95 * lvBulge * taper + apexShiftX;
    let ny = y * 1.18 - 0.22;
    let nz = (z * 0.84 * taper + apexShiftZ + rvAnteriorBulge) - sulcusGroove * Math.sign(z || 1);

    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const disp = organic - coronaryGroove;
    nx += (nx / len) * disp;
    ny += (ny / len) * disp;
    nz += (nz / len) * disp;

    pos.setXYZ(i, nx, ny, nz);
  }
  ventGeo.computeVertexNormals();
  const ventriclesMesh = new THREE.Mesh(ventGeo, myocardiumMat);
  ventriclesMesh.userData.partId = "left-ventricle";
  root.add(ventriclesMesh);

  // Invisible right-ventricle hit helper on anterior-right side for accurate raycast
  const rvHit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ visible: false }));
  rvHit.position.set(-0.34, -0.18, 0.52);
  rvHit.userData.partId = "right-ventricle";
  root.add(rvHit);

  // --- B. RIGHT & LEFT ATRIA (with organic Simplex-noise auricles) ---
  function makeAtrium(radius, scale, offset, partId) {
    const geo = new THREE.SphereGeometry(radius, 44, 34);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = fbmNoise(vx * 2.4 + offset[0], vy * 2.4, vz * 2.4) * 0.045;
      p.setXYZ(i, vx * scale[0] + n, vy * scale[1] + n, vz * scale[2] + n);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, myocardiumMat);
    mesh.position.set(...offset);
    mesh.userData.partId = partId;
    root.add(mesh);
    return mesh;
  }
  makeAtrium(0.46, [0.92, 1.08, 0.88], [-0.66, 0.36, 0.04], "right-atrium");
  makeAtrium(0.42, [1.08, 0.88, 0.86], [0.44, 0.44, -0.32], "left-atrium");

  // --- C. MAJOR VESSELS (Smooth CatmullRomCurve3 splines + TubeGeometry) ---
  function addVessel(pts, radius, mat, partId, segs = 40, openRim = false) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 20, false), mat);
    mesh.userData.partId = partId;
    root.add(mesh);
    if (openRim) {
      const endPt = curve.getPoint(1);
      const endTan = curve.getTangent(1);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, radius * 0.14, 12, 24), mat);
      rim.position.copy(endPt);
      rim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endTan);
      rim.userData.partId = partId;
      root.add(rim);
    }
    return mesh;
  }

  // 1. Curved Aortic Arch + Descending Thoracic Aorta
  addVessel(
    [
      [-0.04, 0.25, 0.02],
      [-0.14, 0.86, 0.06],
      [0.06, 1.32, 0.0],
      [0.44, 1.18, -0.14],
      [0.46, 0.55, -0.34],
      [0.34, -1.02, -0.4],
    ],
    0.205,
    aortaMat,
    "aortic-arch",
    56,
    true
  );
  // 3 Superior Aortic Branches (Brachiocephalic, Left Common Carotid, Left Subclavian)
  addVessel([[-0.06, 1.24, 0.04], [-0.14, 1.66, 0.06]], 0.078, aortaMat, "aortic-arch", 16, true);
  addVessel([[0.12, 1.31, 0.0], [0.14, 1.72, -0.02]], 0.068, aortaMat, "aortic-arch", 16, true);
  addVessel([[0.29, 1.25, -0.07], [0.36, 1.66, -0.1]], 0.066, aortaMat, "aortic-arch", 16, true);

  // 2. Superior Vena Cava (with Y-bifurcation) & Inferior Vena Cava
  addVessel([[-0.56, 0.48, -0.06], [-0.58, 1.42, -0.06]], 0.18, veinVesselMat, "svc", 24, false);
  addVessel([[-0.58, 1.36, -0.06], [-0.8, 1.76, -0.04]], 0.115, veinVesselMat, "svc", 14, true);
  addVessel([[-0.58, 1.36, -0.06], [-0.36, 1.74, -0.04]], 0.115, veinVesselMat, "svc", 14, true);
  addVessel([[-0.48, -0.35, -0.2], [-0.48, -1.32, -0.22]], 0.185, veinVesselMat, "ivc", 20, true);

  // 3. Pulmonary Trunk splitting into Left & Right Pulmonary Arteries
  addVessel([[-0.18, 0.24, 0.34], [0.06, 0.78, 0.32], [0.44, 0.88, 0.18], [0.88, 0.96, 0.04]], 0.16, pulmVesselMat, "pulmonary-trunk", 36, true);
  addVessel([[0.18, 0.82, 0.22], [-0.28, 0.84, -0.14], [-0.92, 0.78, -0.22]], 0.135, pulmVesselMat, "pulmonary-trunk", 28, true);

  // 4. Four Pulmonary Veins (2 left, 2 right entering posterior Left Atrium)
  addVessel([[0.42, 0.56, -0.32], [0.96, 0.62, -0.22]], 0.082, aortaMat, "pulmonary-veins", 14, true);
  addVessel([[0.42, 0.38, -0.36], [0.94, 0.34, -0.28]], 0.078, aortaMat, "pulmonary-veins", 14, true);
  addVessel([[0.22, 0.52, -0.44], [-0.32, 0.54, -0.48], [-0.88, 0.5, -0.38]], 0.078, aortaMat, "pulmonary-veins", 18, true);
  addVessel([[0.22, 0.34, -0.46], [-0.34, 0.3, -0.48], [-0.84, 0.26, -0.38]], 0.074, aortaMat, "pulmonary-veins", 18, true);

  // --- D. BRANCHING CORONARY ARTERIES, CARDIAC VEINS & SULCUS FAT (Surface-projected) ---
  const raycaster = new THREE.Raycaster();
  ventriclesMesh.updateMatrixWorld(true);

  function hugSurface(rawPts, lift = 0.022) {
    return rawPts.map(([x, y, z]) => {
      const origin = new THREE.Vector3(x * 2.4, y, z * 2.4);
      const target = new THREE.Vector3(0, y * 0.7, 0);
      const dir = target.clone().sub(origin).normalize();
      raycaster.set(origin, dir);
      const hits = raycaster.intersectObject(ventriclesMesh, false);
      if (hits.length > 0) {
        const hitPt = hits[0].point.clone();
        const outDir = hitPt.clone().sub(target).normalize();
        return hitPt.addScaledVector(outDir, lift).toArray();
      }
      return [x, y, z];
    });
  }

  const ladMain = hugSurface([
    [0.14, 0.38, 0.72], [0.22, 0.08, 0.84], [0.34, -0.28, 0.8], [0.46, -0.66, 0.64], [0.56, -0.96, 0.42],
  ], 0.024);
  const ladDiag1 = hugSurface([[0.22, 0.08, 0.84], [0.55, -0.06, 0.76], [0.84, -0.32, 0.48]], 0.02);
  const ladDiag2 = hugSurface([[0.34, -0.28, 0.8], [0.66, -0.44, 0.62], [0.86, -0.68, 0.35]], 0.018);
  const ladSeptal = hugSurface([[0.28, -0.1, 0.82], [0.02, -0.32, 0.82], [-0.2, -0.58, 0.7]], 0.018);

  const rcaMain = hugSurface([
    [-0.16, 0.36, 0.74], [-0.52, 0.14, 0.7], [-0.76, -0.22, 0.56], [-0.66, -0.64, 0.44], [-0.34, -0.88, -0.2],
  ], 0.024);
  const rcaMarg1 = hugSurface([[-0.52, 0.14, 0.7], [-0.32, -0.24, 0.8], [-0.14, -0.66, 0.66]], 0.018);
  const rcaMarg2 = hugSurface([[-0.76, -0.22, 0.56], [-0.88, -0.56, 0.32]], 0.016);
  const lcxBack = hugSurface([[0.28, 0.32, 0.58], [0.76, 0.16, 0.25], [0.74, -0.12, -0.45], [0.28, -0.32, -0.68]], 0.022);

  // Subtle epicardial fat cushion under main sulci
  addVessel(ladMain.map(([x, y, z]) => [x, y, z - 0.012]), 0.044, fatMat, "lad-artery", 28);
  addVessel(rcaMain.map(([x, y, z]) => [x, y, z - 0.012]), 0.042, fatMat, "rca-veins", 28);

  // Arteries + parallel cardiac veins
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
    addVessel(b.pts, b.r, corArteryMat, b.id, 24);
    const veinPts = b.pts.map(([x, y, z]) => [x - 0.025, y + 0.012, z + 0.008]);
    addVessel(veinPts, b.r * 0.92, corVeinMat, b.id, 22);
  });

  // --- E. INTERNAL CUTAWAY ANATOMY (4 Chambers, Septum, 4 Valves, Papillary Muscles) ---
  const internalGroup = new THREE.Group();
  internalGroup.visible = false;

  const endoMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    roughness: 0.3,
    clearcoat: 0.9,
    clearcoatRoughness: 0.15,
  });
  const valveMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    roughness: 0.28,
    clearcoat: 0.8,
  });

  // Interventricular Septum
  const septum = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.72), endoMat);
  septum.position.set(0.06, -0.34, -0.05);
  septum.rotation.z = 0.22;
  septum.userData.partId = "heart-valves";
  internalGroup.add(septum);

  // 4 Valve Rings (Mitral, Tricuspid, Aortic, Pulmonary)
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

  // Papillary muscles & chordae tendineae
  [
    { base: [0.46, -0.78, -0.08], top: [0.34, 0.06, -0.05] },
    { base: [-0.42, -0.68, 0.02], top: [-0.34, 0.02, 0.02] },
  ].forEach((p) => {
    const mus = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 12), endoMat);
    mus.position.set(...p.base);
    mus.userData.partId = "heart-valves";
    internalGroup.add(mus);
    addVessel([p.base, p.top], 0.012, valveMat, "heart-valves", 8);
  });

  root.add(internalGroup);

  return { root, internalGroup, wireMaterials };
}

/* ==========================================================================
   6. SCENE, POST-PROCESSING (UNREAL BLOOM), CONTROLS & INTERACTION
   ========================================================================== */
const canvasRoot = document.getElementById("canvas-root");
const pinLayer = document.getElementById("pin-layer");
const bpmSlider = document.getElementById("bpm-slider");
const bpmDisplay = document.getElementById("bpm-display");
const phaseDot = document.getElementById("phase-dot");
const cyclePhaseLabel = document.getElementById("cycle-phase-label");
const quickTooltip = document.getElementById("quick-tooltip");
const qtText = document.getElementById("qt-text");

const drawer = document.getElementById("knowledge-drawer");
const drawerTag = document.getElementById("drawer-tag");
const drawerTitle = document.getElementById("drawer-title");
const drawerLatin = document.getElementById("drawer-latin");
const drawerBody = document.getElementById("drawer-body");

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
canvasRoot.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06070a);
scene.environment = createStudioEnvironment(renderer);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0.2, 0.35, 5.1);

// 3-Point Medical Studio Lighting (Warm Key, Cool Fill, Strong Rim)
const keyLight = new THREE.DirectionalLight(0xffeedd, 2.2);
keyLight.position.set(4.5, 5.5, 5.0);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
fillLight.position.set(-5.0, 1.0, 3.5);
scene.add(fillLight);

const rimLight = new THREE.SpotLight(0xff8a65, 6.5, 18, Math.PI / 3.2, 0.55);
rimLight.position.set(-2.2, 2.8, -5.2);
scene.add(rimLight);

scene.add(new THREE.HemisphereLight(0xf1f5f9, 0x090c14, 0.45));

// Post-processing: subtle UnrealBloomPass for wet specular highlights
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.24,
  0.55,
  0.86
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.1;
controls.maxDistance = 9.0;
controls.target.set(0, 0.15, 0);

const { root: heartRoot, internalGroup, wireMaterials } = buildHyperRealisticHeart();
scene.add(heartRoot);

// Camera Presets & Smooth Flight
const CAMERA_PRESETS = {
  anterior: { pos: new THREE.Vector3(0.2, 0.35, 5.1), target: new THREE.Vector3(0, 0.15, 0) },
  posterior: { pos: new THREE.Vector3(-0.3, 0.4, -5.1), target: new THREE.Vector3(0, 0.2, 0) },
  aortic: { pos: new THREE.Vector3(0.4, 2.35, 3.4), target: new THREE.Vector3(0.08, 1.15, -0.05) },
};

let cameraGoal = null;
function flyCameraTo(posVec, targetVec) {
  cameraGoal = { pos: posVec.clone(), target: targetVec.clone() };
}

controls.addEventListener("start", () => {
  cameraGoal = null;
});

/* ==========================================================================
   7. 12 ANATOMICAL PINS + DOUBLE-CLICK DEEP KNOWLEDGE DRAWER
   ========================================================================== */
let activePartId = null;
let showPins = true;
let isPlaying = true;
let bpm = 72;

const pinElements = ANATOMY_PARTS.map((part) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "anatomy-pin";
  btn.dataset.partId = part.id;
  btn.innerHTML = `<span class="pin-num">${part.num}</span><span class="pin-label">${part.name}</span>`;
  btn.title = `${part.name} — Nháy đúp chuột để xem kiến thức chi tiết`;

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    selectPartQuick(part.id);
  });

  btn.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    openPartKnowledge(part.id);
  });

  pinLayer.appendChild(btn);
  return { part, el: btn, worldPos: new THREE.Vector3(...part.pos) };
});

function selectPartQuick(partId) {
  const part = ANATOMY_PARTS.find((p) => p.id === partId);
  if (!part) return;
  activePartId = partId;
  pinElements.forEach(({ part: p, el }) => el.classList.toggle("is-active", p.id === partId));
  qtText.textContent = `${part.num}. ${part.name} (${part.latin})`;
  quickTooltip.hidden = false;
}

function openPartKnowledge(partId) {
  const part = ANATOMY_PARTS.find((p) => p.id === partId);
  if (!part) return;
  selectPartQuick(partId);

  // Tự bật chế độ Mặt cắt nếu người dùng nháy đúp vào Hệ 4 Van tim
  if (part.id === "heart-valves") {
    setDisplayMode("cutaway");
  }

  // Bay camera mượt tới gần bộ phận đó
  flyCameraTo(new THREE.Vector3(...part.camPos), new THREE.Vector3(...part.pos));

  drawerTag.textContent = `${part.num}/12 · ${part.category}`;
  drawerTitle.textContent = part.name;
  drawerLatin.textContent = part.latin;
  drawerBody.innerHTML = `
    <section class="drawer-section">
      <h3><i class="bi bi-info-circle"></i> Tổng quan giải phẫu</h3>
      <p>${part.summary}</p>
    </section>
    <section class="drawer-section">
      <h3><i class="bi bi-diagram-3"></i> Cấu tạo &amp; Sinh lý chi tiết</h3>
      <ul>${part.structure.map((s) => `<li>${s}</li>`).join("")}</ul>
    </section>
    <section class="drawer-section">
      <h3><i class="bi bi-hospital"></i> Liên hệ Lâm sàng</h3>
      <p>${part.clinical}</p>
    </section>
    <div class="drawer-tip">
      <i class="bi bi-lightbulb-fill"></i> <strong>Mẹo ghi nhớ:</strong> ${part.tip}
    </div>
  `;

  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
}

function closeDrawer() {
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
}

// Direct 3D Raycast click & double-click on Heart meshes
const pointerRaycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

function pickHeartPart(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  pointerRaycaster.setFromCamera(pointerNdc, camera);
  const hits = pointerRaycaster.intersectObjects(heartRoot.children, true);
  for (const hit of hits) {
    if (hit.object.userData?.partId) {
      return hit.object.userData.partId;
    }
  }
  return null;
}

renderer.domElement.addEventListener("click", (e) => {
  const partId = pickHeartPart(e);
  if (partId) selectPartQuick(partId);
});

renderer.domElement.addEventListener("dblclick", (e) => {
  const partId = pickHeartPart(e);
  if (partId) openPartKnowledge(partId);
});

/* ==========================================================================
   8. UI CONTROLS (BPM, CUTAWAY/WIREFRAME, CAMERA PRESETS, PINS)
   ========================================================================== */
function setDisplayMode(mode) {
  const isWire = mode === "wireframe";
  const isCut = mode === "cutaway";

  wireMaterials.forEach((m) => {
    m.wireframe = isWire;
  });
  cardiacUniforms.uCutaway.value = isCut ? 1.0 : 0.0;
  internalGroup.visible = isCut || isWire;

  [
    ["btn-mode-realistic", mode === "realistic"],
    ["btn-mode-cutaway", isCut],
    ["btn-mode-wireframe", isWire],
  ].forEach(([id, active]) => {
    const b = document.getElementById(id);
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-pressed", String(active));
  });
}

document.getElementById("btn-mode-realistic").addEventListener("click", () => setDisplayMode("realistic"));
document.getElementById("btn-mode-cutaway").addEventListener("click", () => setDisplayMode("cutaway"));
document.getElementById("btn-mode-wireframe").addEventListener("click", () => setDisplayMode("wireframe"));

bpmSlider.addEventListener("input", () => {
  bpm = Number(bpmSlider.value);
  bpmDisplay.textContent = `${bpm} BPM`;
});

document.querySelectorAll("[data-cam]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const preset = CAMERA_PRESETS[btn.dataset.cam];
    if (!preset) return;
    document.querySelectorAll("[data-cam]").forEach((b) => b.classList.toggle("is-active", b === btn));
    flyCameraTo(preset.pos, preset.target);
  });
});

document.getElementById("btn-toggle-pins").addEventListener("click", (e) => {
  showPins = !showPins;
  pinLayer.style.display = showPins ? "block" : "none";
  e.currentTarget.classList.toggle("is-active", showPins);
  e.currentTarget.setAttribute("aria-pressed", String(showPins));
});

document.getElementById("btn-toggle-play").addEventListener("click", (e) => {
  isPlaying = !isPlaying;
  e.currentTarget.classList.toggle("is-active", isPlaying);
  e.currentTarget.setAttribute("aria-pressed", String(isPlaying));
  e.currentTarget.innerHTML = isPlaying
    ? `<i class="bi bi-pause-fill"></i> Đang đập`
    : `<i class="bi bi-play-fill"></i> Tạm dừng`;
});

document.getElementById("btn-close-drawer").addEventListener("click", closeDrawer);
document.getElementById("btn-next-part").addEventListener("click", () => {
  const idx = ANATOMY_PARTS.findIndex((p) => p.id === activePartId);
  const next = ANATOMY_PARTS[(idx + 1) % ANATOMY_PARTS.length];
  openPartKnowledge(next.id);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeDrawer();
});

/* ==========================================================================
   9. DUAL-PHASE CARDIAC CYCLE ANIMATION LOOP & PIN PROJECTION
   ========================================================================== */
let cyclePhase = 0;
let lastFrameTime = performance.now();
const projVec = new THREE.Vector3();
const camDir = new THREE.Vector3();

function updateCardiacCycle(dt) {
  if (isPlaying) {
    const beatsPerSec = bpm / 60;
    cyclePhase = (cyclePhase + dt * beatsPerSec) % 1.0;
  }

  const cycleDurationMs = 60000 / bpm;
  const ventDelayFrac = Math.min(0.24, 120 / cycleDurationMs); // ~120ms PR delay

  // Phase 1: Atrial systole (0.00 -> 0.16)
  const atrialWave =
    cyclePhase < 0.18 ? Math.sin((cyclePhase / 0.18) * Math.PI) : 0.0;

  // Phase 2: Ventricular systole (~120ms later, rapid squeeze + smooth diastolic relaxation)
  const vStart = ventDelayFrac;
  const vDur = 0.34;
  let ventWave = 0.0;
  if (cyclePhase >= vStart && cyclePhase < vStart + vDur) {
    const localT = (cyclePhase - vStart) / vDur;
    // Fast systolic ejection (peak at 35%) + smooth diastolic relaxation
    ventWave = localT < 0.35 ? Math.sin((localT / 0.35) * (Math.PI / 2)) : Math.cos(((localT - 0.35) / 0.65) * (Math.PI / 2));
  }

  // Phase 3: Aortic pressure pulse propagating right after ventricular ejection
  const aStart = vStart + 0.07;
  const aDur = 0.42;
  let aorticPulse = 0.0;
  if (cyclePhase >= aStart && cyclePhase < aStart + aDur) {
    aorticPulse = (cyclePhase - aStart) / aDur;
  }

  cardiacUniforms.uAtrial.value = atrialWave;
  cardiacUniforms.uVentricular.value = ventWave;
  cardiacUniforms.uAorticPulse.value = aorticPulse;

  // Live phase indicator
  const scaleDot = 1 + ventWave * 0.65 + atrialWave * 0.25;
  phaseDot.style.transform = `scale(${scaleDot.toFixed(2)})`;
  if (atrialWave > 0.25) {
    cyclePhaseLabel.textContent = `${bpm} BPM · Pha 1: Tâm nhĩ thu`;
  } else if (ventWave > 0.25) {
    cyclePhaseLabel.textContent = `${bpm} BPM · Pha 2: Tâm thất thu (Xoắn & Nâng mỏm)`;
  } else if (aorticPulse > 0.1 && aorticPulse < 0.85) {
    cyclePhaseLabel.textContent = `${bpm} BPM · Pha 3: Sóng mạch cung ĐM chủ`;
  } else {
    cyclePhaseLabel.textContent = `${bpm} BPM · Pha 4: Tâm trương (Giãn nghỉ)`;
  }
}

function updatePins() {
  if (!showPins) return;
  camera.getWorldDirection(camDir);
  const w = window.innerWidth;
  const h = window.innerHeight;

  for (const item of pinElements) {
    projVec.copy(item.worldPos);
    const toPin = projVec.clone().sub(camera.position).normalize();
    const facing = projVec.clone().normalize().dot(camera.position.clone().normalize());
    projVec.project(camera);

    const visible = projVec.z < 1 && toPin.dot(camDir) > 0;
    if (!visible) {
      item.el.style.display = "none";
      continue;
    }

    item.el.style.display = "inline-flex";
    item.el.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
    item.el.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
    item.el.classList.toggle("is-occluded", facing < -0.15);
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  updateCardiacCycle(dt);

  if (cameraGoal) {
    camera.position.lerp(cameraGoal.pos, 0.08);
    controls.target.lerp(cameraGoal.target, 0.08);
    if (camera.position.distanceTo(cameraGoal.pos) < 0.03) {
      cameraGoal = null;
    }
  }

  controls.update();
  composer.render();
  updatePins();
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
