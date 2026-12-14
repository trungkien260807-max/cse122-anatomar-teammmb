/**
 * AnatomAR — Three.js 3D Anatomy Model Renderer + Automatic SVG 2D Fallback (TASK-12)
 * Hỗ trợ kéo xoay 360°, phóng to/thu nhỏ, tự xoay, chế độ X-ray tách lớp và bàn phím.
 */
const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

function getFallbackSvg(modelId, color = "#0f766e") {
  const templates = {
    "mdl-heart": `
      <svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="Mô hình Tim 2D dự phòng">
        <path d="M110 190 C55 150 28 112 36 74 C44 42 78 36 102 60 L110 68 L118 60 C142 36 176 42 184 74 C192 112 165 150 110 190 Z" fill="${color}" stroke="#ffffff" stroke-width="4" />
        <path d="M98 56 L98 24 C98 16 124 16 124 28 L124 58" fill="none" stroke="#f87171" stroke-width="10" stroke-linecap="round" />
        <line x1="110" y1="70" x2="110" y2="176" stroke="rgba(255,255,255,0.55)" stroke-width="3" stroke-dasharray="6 5" />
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
          <path d="M103 114 C52 120 46 150 64 168" /><path d="M117 114 C168 120 174 150 156 168" />
        </g>
      </svg>`,
  };
  return (
    templates[modelId] ||
    `<svg viewBox="0 0 200 200" width="200" height="200"><circle cx="100" cy="100" r="64" fill="${color}" stroke="#fff" stroke-width="4"/></svg>`
  );
}

function build3DOrganGroup(THREE, model) {
  const group = new THREE.Group();
  const baseColor = new THREE.Color(model.color || "#0f766e");

  const outerMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.38,
    metalness: 0.08,
    transparent: true,
    opacity: 0.96,
  });

  const innerMat = new THREE.MeshStandardMaterial({
    color: baseColor.clone().offsetHSL(0.05, 0.1, 0.16),
    roughness: 0.3,
    metalness: 0.12,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.45,
    metalness: 0.05,
  });

  const id = model.id;

  if (id === "mdl-heart") {
    // Khối cơ tim 4 buồng + cung động mạch chủ + lõi nội tâm mạc
    const mainVent = new THREE.Mesh(new THREE.SphereGeometry(1.05, 32, 24), outerMat);
    mainVent.scale.set(0.95, 1.25, 0.85);
    mainVent.position.set(0, -0.15, 0);
    mainVent.userData.isOuter = true;
    group.add(mainVent);

    const leftAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.56, 24, 18), outerMat);
    leftAtrium.position.set(0.45, 0.72, 0.08);
    leftAtrium.userData.isOuter = true;
    group.add(leftAtrium);

    const rightAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.52, 24, 18), outerMat);
    rightAtrium.position.set(-0.48, 0.65, 0.1);
    rightAtrium.userData.isOuter = true;
    group.add(rightAtrium);

    // Cung động mạch chủ
    const aorta = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.15, 16, 32, Math.PI * 1.15), innerMat);
    aorta.position.set(0.05, 1.05, 0);
    aorta.rotation.z = -0.25;
    group.add(aorta);

    // Lõi tâm thất bên trong (hiện rõ khi bật X-ray)
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 1), accentMat);
    core.position.set(0.08, -0.12, 0);
    group.add(core);
  } else if (id === "mdl-lungs") {
    // Khí quản + 2 lá phổi (phải 3 thùy lớn hơn, trái 2 thùy)
    const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.2, 20), accentMat);
    trachea.position.set(0, 1.05, 0);
    group.add(trachea);

    const rightLung = new THREE.Mesh(new THREE.SphereGeometry(0.88, 28, 22), outerMat);
    rightLung.scale.set(0.72, 1.45, 0.75);
    rightLung.position.set(-0.82, -0.1, 0);
    rightLung.userData.isOuter = true;
    group.add(rightLung);

    const leftLung = new THREE.Mesh(new THREE.SphereGeometry(0.82, 28, 22), outerMat);
    leftLung.scale.set(0.66, 1.38, 0.72);
    leftLung.position.set(0.8, -0.12, 0);
    leftLung.userData.isOuter = true;
    group.add(leftLung);

    // Phế quản gốc bên trong
    const bronchusL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.85, 12), innerMat);
    bronchusL.position.set(0.4, 0.35, 0);
    bronchusL.rotation.z = -0.9;
    group.add(bronchusL);

    const bronchusR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.85, 12), innerMat);
    bronchusR.position.set(-0.4, 0.35, 0);
    bronchusR.rotation.z = 0.9;
    group.add(bronchusR);
  } else if (id === "mdl-brain") {
    // 2 bán cầu đại não + tiểu não + thân não
    const hemiL = new THREE.Mesh(new THREE.SphereGeometry(0.88, 28, 22), outerMat);
    hemiL.scale.set(0.75, 0.95, 1.25);
    hemiL.position.set(-0.48, 0.2, 0);
    hemiL.userData.isOuter = true;
    group.add(hemiL);

    const hemiR = new THREE.Mesh(new THREE.SphereGeometry(0.88, 28, 22), outerMat);
    hemiR.scale.set(0.75, 0.95, 1.25);
    hemiR.position.set(0.48, 0.2, 0);
    hemiR.userData.isOuter = true;
    group.add(hemiR);

    const cerebellum = new THREE.Mesh(new THREE.SphereGeometry(0.48, 22, 16), innerMat);
    cerebellum.scale.set(1.25, 0.68, 0.85);
    cerebellum.position.set(0, -0.58, -0.45);
    group.add(cerebellum);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.95, 16), accentMat);
    stem.position.set(0, -0.9, -0.1);
    group.add(stem);
  } else if (id === "mdl-stomach") {
    // Dạ dày hình chữ J
    const body = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.42, 20, 36, Math.PI * 1.28), outerMat);
    body.rotation.z = Math.PI * 0.85;
    body.position.set(0.05, 0.05, 0);
    body.userData.isOuter = true;
    group.add(body);

    const esophagus = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 16), innerMat);
    esophagus.position.set(-0.32, 1.05, 0);
    group.add(esophagus);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 14), accentMat);
    core.position.set(0.1, -0.25, 0);
    group.add(core);
  } else if (id === "mdl-ribcage") {
    // Xương ức + 6 đôi xương sườn cong 3D
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 0.12), accentMat);
    sternum.position.set(0, 0.15, 0.82);
    group.add(sternum);

    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.35, 14), innerMat);
    spine.position.set(0, 0, -0.82);
    group.add(spine);

    for (let i = 0; i < 6; i++) {
      const y = 0.85 - i * 0.34;
      const radius = 0.72 + Math.sin((i / 5) * Math.PI) * 0.32;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.055, 12, 32), outerMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = y;
      rib.userData.isOuter = true;
      group.add(rib);
    }
  } else {
    const generic = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 2), outerMat);
    generic.userData.isOuter = true;
    group.add(generic);
  }

  return group;
}

export class Organ3DViewer {
  constructor(container) {
    this.container = container;
    this.THREE = null;
    this.mode = "initializing";
    this.zoom = 1;
    this.rotY = 0;
    this.rotX = 0.15;
    this.autoRotate = true;
    this.xray = false;
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.currentModel = null;
    this.rafId = null;

    this._bindInteractions();
  }

  async init() {
    try {
      const THREE = await import(THREE_CDN);
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const width = this.container.clientWidth || 500;
      const height = this.container.clientHeight || 360;
      renderer.setSize(width, height);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.2, 4.4);

      scene.add(new THREE.AmbientLight(0xffffff, 0.75));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
      keyLight.position.set(4, 6, 5);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight(0x38bdf8, 0.9, 15);
      rimLight.position.set(-4, -2, -4);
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
      this.camera.position.z = 4.4 / this.zoom;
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
    this.rotX = 0.15;
    if (this.mode === "threejs" && this.camera) {
      this.camera.position.z = 4.4;
    } else {
      this._updateFallbackTransform();
    }
  }

  _applyXray() {
    if (!this.organGroup) return;
    this.organGroup.traverse((obj) => {
      if (obj.isMesh && obj.userData.isOuter && obj.material) {
        obj.material.opacity = this.xray ? 0.34 : 0.96;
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
        this.rotY += 0.008;
      }
      this.organGroup.rotation.y = this.rotY;
      this.organGroup.rotation.x = this.rotX;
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
