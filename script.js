/* ==========================================================================
   HOME MADE BROWNIE & B'DAY SLAB — Real-Time 3D WebGL + Ribbed PET Clamshell
   Exact Original Dark-Chocolate & Gold Palette (#1B0F0A, #3A1F14, #D99B52, #FBF6F0)
   ========================================================================== */

if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
}

(function () {
  'use strict';

  // Detect portrait/mobile screens strictly (< 768px) so desktop camera & layout stay 100% unchanged
  const isMobile = window.innerWidth < 768;
  // Also detect mobile devices for locked 60 FPS GPU optimizations
  const isMobilePerf = isMobile || /Mobi|Android|iPhone/i.test(navigator.userAgent);

  // --------------------------------------------------------------------------
  // 1. UI Controls (Header, Mobile Drawer, Filter Chips, Smooth Anchors)
  // --------------------------------------------------------------------------
  const header = document.querySelector('[data-header]');
  const onHeaderScroll = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  onHeaderScroll();
  window.addEventListener('scroll', onHeaderScroll, { passive: true });

  const menuToggle = document.querySelector('[data-menu-toggle]');
  const mobileDrawer = document.querySelector('[data-mobile-drawer]');
  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const open = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!open));
      mobileDrawer.hidden = open;
    });
    mobileDrawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        menuToggle.setAttribute('aria-expanded', 'false');
        mobileDrawer.hidden = true;
      });
    });
  }

  const filterChips = document.querySelectorAll('[data-filter]');
  const menuCards = document.querySelectorAll('.glass-card');
  filterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const cat = chip.dataset.filter;
      filterChips.forEach((c) => {
        const active = c === chip;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-selected', String(active));
      });
      menuCards.forEach((card) => {
        card.hidden = cat !== 'all' && card.dataset.category !== cat;
      });
      if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
    });
  });

  let autoPlayRaf = null;
  let currentProgress = 0;

  function stopAutoPlay() {
    if (autoPlayRaf) {
      cancelAnimationFrame(autoPlayRaf);
      autoPlayRaf = null;
    }
    const btn = document.querySelector('[data-autoplay-btn]');
    const lbl = document.querySelector('[data-autoplay-label]');
    if (btn) btn.classList.remove('is-playing');
    if (lbl) lbl.textContent = currentProgress >= 0.94 ? 'Replay 3D' : 'Auto-Play 3D';
  }

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      const el = document.querySelector(href);
      if (!el) return;
      e.preventDefault();
      stopAutoPlay();
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'smooth' });
    });
  });

  const progressBar = document.querySelector('[data-progress-bar]');
  if (progressBar && typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.to(progressBar, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.25 },
    });
  }

  const canvas = document.getElementById('bg-canvas');
  if (!canvas || typeof THREE === 'undefined') {
    return;
  }

  // --------------------------------------------------------------------------
  // 2. Three.js Renderer, Dark-Chocolate Backdrop & Bakery Studio Environment
  // --------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(isMobilePerf ? Math.min(window.devicePixelRatio || 1, 1.85) : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isMobilePerf;
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x1b0f0a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } else if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }

  const scene = new THREE.Scene();

  // Dark-chocolate radial gradient matching CSS body exactly (#2B160E -> #160B07 -> #0D0604)
  // so MeshPhysicalMaterial transmission on the clear PET clamshell refracts the true scene
  function createDarkChocoBackdropTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(256, 190, 28, 256, 256, 360);
    g.addColorStop(0.0, '#2B160E');
    g.addColorStop(0.55, '#160B07');
    g.addColorStop(1.0, '#0D0604');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(c);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
  scene.background = createDarkChocoBackdropTexture();

  // Root group holding all 3D story objects so mobile framing scales & shifts cleanly (desktop untouched)
  const sceneGroup = new THREE.Group();
  const getMobileCamZ = () => {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    return Math.max(11.5, Math.min(13.5, 5.4 / aspect));
  };
  const applyResponsiveSceneLayout = (mobileNow) => {
    if (mobileNow) {
      sceneGroup.scale.setScalar(0.58);
      sceneGroup.position.set(0, 0.85, 0);
    } else {
      sceneGroup.scale.setScalar(1);
      sceneGroup.position.set(0, 0, 0);
    }
  };
  applyResponsiveSceneLayout(isMobile);
  scene.add(sceneGroup);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 1.8, isMobile ? getMobileCamZ() : 9.2);
  const cameraTarget = new THREE.Vector3(0, 0, 0);

  // Bright studio softbox environment so clear PET plastic ribs & chocolate gleam crisply
  function createFallbackRoomScene() {
    const env = new THREE.Scene();
    const room = new THREE.Mesh(
      new THREE.BoxGeometry(22, 16, 22),
      new THREE.MeshStandardMaterial({ side: THREE.BackSide, color: 0x3b2217, roughness: 0.9 })
    );
    room.position.y = 4;
    env.add(room);
    const pGeo = new THREE.PlaneGeometry(1, 1);
    const addBox = (pos, rot, scale, color, mult) => {
      const m = new THREE.Mesh(
        pGeo,
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(mult), side: THREE.DoubleSide })
      );
      m.position.set(...pos);
      m.rotation.set(...rot);
      m.scale.set(...scale);
      env.add(m);
    };
    addBox([0, 10.5, 0], [Math.PI / 2, 0, 0], [10, 8, 1], 0xfff8ec, 4.4);
    addBox([-8, 5.5, 6], [0.25, Math.PI / 3, 0], [5.5, 8, 1], 0xffffff, 5.0);
    addBox([9, 3.5, 2], [0, -Math.PI / 2, 0], [6.5, 7, 1], 0xffe4b8, 3.8);
    addBox([0, 6.5, -9], [0.4, 0, 0], [12, 3.5, 1], 0xfbf6f0, 4.5);
    return env;
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRoom = typeof THREE.RoomEnvironment === 'function'
    ? new THREE.RoomEnvironment()
    : createFallbackRoomScene();
  scene.environment = pmrem.fromScene(envRoom, 0.04).texture;
  envRoom.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
  pmrem.dispose();

  // Warm bakery lighting rig (original gold & chocolate feel + crisp PET rim speculars)
  const ambientFill = new THREE.AmbientLight(0x4a2818, 0.72);
  scene.add(ambientFill);

  const hemiFill = new THREE.HemisphereLight(0xf6cfa0, 0x1a0c07, 0.9);
  scene.add(hemiFill);

  const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.55);
  keyLight.position.set(5.5, 8.6, 6.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xf2c078, 2.25);
  rimLight.position.set(-6.0, 5.0, -5.2);
  scene.add(rimLight);

  const petGlintLight = new THREE.DirectionalLight(0xffffff, 1.35);
  petGlintLight.position.set(-3.2, 6.8, 7.5);
  scene.add(petGlintLight);

  const revealSpot = new THREE.PointLight(0xffd27d, 0.0, 18, 1.5);
  revealSpot.position.set(0, 3.6, 2.8);
  scene.add(revealSpot);

  // --------------------------------------------------------------------------
  // 3. Procedural Canvas PBR Textures (Brownie Fudge, Ceramic, Ribbed PET Bump)
  // --------------------------------------------------------------------------
  function createBrownieTextures() {
    const size = 512;
    const cCan = document.createElement('canvas');
    const bCan = document.createElement('canvas');
    cCan.width = bCan.width = size;
    cCan.height = bCan.height = size;
    const cCtx = cCan.getContext('2d');
    const bCtx = bCan.getContext('2d');

    cCtx.fillStyle = '#33180d';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#7a7a7a';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1.5 + Math.random() * 6.5;
      const dark = Math.random() > 0.35;
      cCtx.fillStyle = dark
        ? `rgba(22, 9, 4, ${0.25 + Math.random() * 0.45})`
        : `rgba(118, 62, 34, ${0.18 + Math.random() * 0.35})`;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = dark ? 'rgba(30,30,30,0.45)' : 'rgba(215,215,215,0.4)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    cCtx.strokeStyle = 'rgba(18, 7, 3, 0.55)';
    bCtx.strokeStyle = 'rgba(10, 10, 10, 0.85)';
    for (let i = 0; i < 24; i++) {
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      cCtx.lineWidth = 1.2 + Math.random() * 2.2;
      bCtx.lineWidth = 1.8 + Math.random() * 2.5;
      cCtx.beginPath();
      bCtx.beginPath();
      cCtx.moveTo(sx, sy);
      bCtx.moveTo(sx, sy);
      for (let s = 0; s < 5; s++) {
        const nx = sx + (Math.random() - 0.5) * 140;
        const ny = sy + (Math.random() - 0.5) * 140;
        cCtx.lineTo(nx, ny);
        bCtx.lineTo(nx, ny);
      }
      cCtx.stroke();
      bCtx.stroke();
    }

    const map = new THREE.CanvasTexture(cCan);
    const bumpMap = new THREE.CanvasTexture(bCan);
    map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    if ('colorSpace' in map && THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in map && THREE.sRGBEncoding) map.encoding = THREE.sRGBEncoding;
    return { map, bumpMap };
  }

  // Procedural vertical ribbed bump map for molded PET plastic clamshell walls
  function createRibbedBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    for (let x = 0; x < 256; x++) {
      const wave = Math.sin((x / 256) * Math.PI * 2 * 16) * 0.5 + 0.5;
      const v = Math.round(70 + wave * 185);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createCeramicTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f3e9dc';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(110, 78, 56, ${Math.random() * 0.11})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSoftDotTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function createRoundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function createHollowRectShape(outerW, outerH, outerR, innerW, innerH, innerR) {
    const outer = createRoundedRectShape(outerW, outerH, outerR);
    const hole = new THREE.Path();
    const x = -innerW / 2;
    const y = -innerH / 2;
    hole.moveTo(x + innerR, y);
    hole.lineTo(x + innerW - innerR, y);
    hole.quadraticCurveTo(x + innerW, y, x + innerW, y + innerR);
    hole.lineTo(x + innerW, y + innerH - innerR);
    hole.quadraticCurveTo(x + innerW, y + innerH, x + innerW - innerR, y + innerH);
    hole.lineTo(x + innerR, y + innerH);
    hole.quadraticCurveTo(x, y + innerH, x, y + innerH - innerR);
    hole.lineTo(x, y + innerR);
    hole.quadraticCurveTo(x, y, x + innerR, y);
    outer.holes.push(hole);
    return outer;
  }

  const brownieTex = createBrownieTextures();
  const ribBumpTex = createRibbedBumpTexture();
  const ceramicTex = createCeramicTexture();
  const dotTex = createSoftDotTexture();

  // Shared PBR Materials
  const darkChocMat = new THREE.MeshPhysicalMaterial({
    color: 0x281109,
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });

  const butterMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4c855,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const caramelMat = new THREE.MeshPhysicalMaterial({
    color: 0xd99b52,
    roughness: 0.14,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const goldRimMat = new THREE.MeshStandardMaterial({
    color: 0xe6b064,
    roughness: 0.26,
    metalness: 0.82,
  });

  const brownieMat = new THREE.MeshPhysicalMaterial({
    map: brownieTex.map,
    bumpMap: brownieTex.bumpMap,
    bumpScale: 0.09,
    roughness: 0.56,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.35,
  });

  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x996136,
    roughness: 0.72,
    metalness: 0.04,
  });

  // --------------------------------------------------------------------------
  // 4. Stages 0-2: Ceramic Mixing Bowl, Batter Vortex & Floating Ingredients
  // --------------------------------------------------------------------------
  const bowlGroup = new THREE.Group();
  const bowlPts = [
    new THREE.Vector2(0.0, -0.95),
    new THREE.Vector2(1.05, -0.95),
    new THREE.Vector2(1.18, -0.82),
    new THREE.Vector2(1.75, -0.35),
    new THREE.Vector2(2.15, 0.38),
    new THREE.Vector2(2.26, 0.88),
    new THREE.Vector2(2.14, 0.94),
    new THREE.Vector2(2.04, 0.86),
    new THREE.Vector2(1.94, 0.36),
    new THREE.Vector2(1.55, -0.25),
    new THREE.Vector2(0.95, -0.72),
    new THREE.Vector2(0.0, -0.78),
  ];
  const bowlMesh = new THREE.Mesh(
    new THREE.LatheGeometry(bowlPts, isMobilePerf ? 32 : 64),
    new THREE.MeshPhysicalMaterial({
      map: ceramicTex, color: 0xf7efe4, roughness: 0.38, metalness: 0.02,
      clearcoat: 0.26, clearcoatRoughness: 0.32, side: THREE.DoubleSide,
    })
  );
  bowlGroup.add(bowlMesh);

  const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(2.19, 0.045, isMobilePerf ? 10 : 20, isMobilePerf ? 36 : 72), goldRimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = 0.91;
  bowlGroup.add(rimMesh);
  sceneGroup.add(bowlGroup);

  const vortexGroup = new THREE.Group();
  vortexGroup.position.y = -0.18;
  const ringGeo = new THREE.PlaneGeometry(3.6, 3.6, isMobilePerf ? 18 : 36, isMobilePerf ? 18 : 36);
  ringGeo.rotateX(-Math.PI / 2);
  const posAttr = ringGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const dist = Math.hypot(vx, vz);
    if (dist > 1.84) {
      posAttr.setX(i, (vx * 1.84) / dist);
      posAttr.setZ(i, (vz * 1.84) / dist);
    }
  }
  ringGeo.computeVertexNormals();
  vortexGroup.add(new THREE.Mesh(
    ringGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x2b140a, roughness: 0.1, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05,
    })
  ));

  for (let s = 0; s < 3; s++) {
    const curvePts = [];
    const offsetAngle = (s / 3) * Math.PI * 2;
    for (let k = 0; k <= 34; k++) {
      const t = k / 34;
      const angle = offsetAngle + t * Math.PI * 3.1;
      const radius = 0.14 + t * 1.56;
      const height = 0.06 + Math.sin(t * Math.PI * 2.5) * 0.04 + (1 - t) * 0.08;
      curvePts.push(new THREE.Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius));
    }
    const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), isMobilePerf ? 24 : 48, s === 0 ? 0.085 : 0.06, isMobilePerf ? 6 : 12, false);
    vortexGroup.add(new THREE.Mesh(tubeGeo, s === 0 ? caramelMat : darkChocMat));
  }
  bowlGroup.add(vortexGroup);

  const chocGroup = new THREE.Group();
  const chocBlockGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.62, 0.44, 0.06), {
    depth: 0.24, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.055, bevelSegments: 4,
  });
  chocBlockGeo.center();
  [
    { p: [-0.35, 0.12, 0.08], r: [0.4, 0.6, 0.25], s: 1.0 },
    { p: [0.36, -0.1, -0.12], r: [-0.35, 0.85, 0.4], s: 0.86 },
    { p: [0.05, 0.38, -0.25], r: [0.7, -0.3, 0.55], s: 0.72 },
    { p: [-0.12, -0.36, 0.22], r: [0.25, -0.7, -0.2], s: 0.65 },
  ].forEach((cfg) => {
    const m = new THREE.Mesh(chocBlockGeo, darkChocMat);
    m.position.set(...cfg.p);
    m.rotation.set(...cfg.r);
    m.scale.setScalar(cfg.s);
    chocGroup.add(m);
  });
  sceneGroup.add(chocGroup);

  const butterGroup = new THREE.Group();
  const butterCubeGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.46, 0.46, 0.09), {
    depth: 0.34, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.065, bevelSegments: 5,
  });
  butterCubeGeo.center();
  [
    { p: [-0.28, 0.1, 0.05], r: [0.3, 0.5, 0.2], s: 0.96 },
    { p: [0.28, -0.08, -0.1], r: [-0.2, 0.8, 0.4], s: 0.8 },
    { p: [0.04, 0.32, -0.22], r: [0.6, -0.4, 0.3], s: 0.68 },
  ].forEach((cfg) => {
    const m = new THREE.Mesh(butterCubeGeo, butterMat);
    m.position.set(...cfg.p);
    m.rotation.set(...cfg.r);
    m.scale.setScalar(cfg.s);
    butterGroup.add(m);
  });
  sceneGroup.add(butterGroup);

  // --------------------------------------------------------------------------
  // Two-Half Cracked Hollow Eggshell + Glossy Yolk/White Drop + Vortex Ribbons
  // --------------------------------------------------------------------------
  const eggGroup = new THREE.Group();

  // Shared deterministic jagged crack wave so topShell & bottomShell interlock seamlessly
  const eggCrackDelta = (ang) =>
    Math.sin(ang * 5.0) * 0.095 +
    Math.cos(ang * 9.0 + 0.8) * 0.048 +
    Math.sin(ang * 13.0 - 0.4) * 0.025;

  function buildEggHalfShell(isTop) {
    const segU = isMobilePerf ? 24 : 48;
    const segV = isMobilePerf ? 7 : 14;
    const positions = [];
    const indices = [];

    for (let iv = 0; iv <= segV; iv++) {
      const vf = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const ang = (iu / segU) * Math.PI * 2;
        const thetaEq = Math.PI * 0.5 + eggCrackDelta(ang);
        // Bottom shell runs pole (0) -> crack equator; top shell runs crack equator -> pole (PI)
        const theta = isTop
          ? thetaEq + vf * (Math.PI - thetaEq)
          : vf * thetaEq;
        const cosT = Math.cos(theta);
        const y = -cosT * 0.5;
        const taper = 1 + 0.11 * cosT;
        const r = Math.sin(theta) * 0.38 * taper;
        positions.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
      }
    }

    const row = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * row + iu;
        const b = a + 1;
        const c = (iv + 1) * row + iu;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Clean pure-white cracked eggshell halves (#F8F6F0) with crisp jagged rim
  const eggShellMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8f6f0,
    roughness: 0.62,
    metalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.52,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1.0,
  });

  const eggRimMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
  });

  function buildEggShellAssembly(isTop) {
    const geo = buildEggHalfShell(isTop);
    const holder = new THREE.Group();
    holder.add(new THREE.Mesh(geo, eggShellMat));

    // Crisp rim line along the jagged crack edge
    const rimPts = [];
    for (let iu = 0; iu <= 64; iu++) {
      const ang = (iu / 64) * Math.PI * 2;
      const thetaEq = Math.PI * 0.5 + eggCrackDelta(ang);
      const cosT = Math.cos(thetaEq);
      const y = -cosT * 0.5;
      const taper = 1 + 0.11 * cosT;
      const r = Math.sin(thetaEq) * 0.382 * taper;
      rimPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
    }
    holder.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rimPts), eggRimMat));
    return holder;
  }

  const topShell = buildEggShellAssembly(true);
  const bottomShell = buildEggShellAssembly(false);
  eggGroup.add(topShell);
  eggGroup.add(bottomShell);
  sceneGroup.add(eggGroup);

  // --------------------------------------------------------------------------
  // Crystal-Clear Stretching Jelly Stream (Leads the Pour) + Sliding Yolk
  // Anchored at y = 0 (crack opening) and stretches downward to y = -1.96
  // --------------------------------------------------------------------------
  const jellyStreamMat = isMobilePerf
    ? new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0,
        transparent: true,
        opacity: 0.32,
        roughness: 0.08,
        metalness: 0.0,
        clearcoat: 0.8,
        clearcoatRoughness: 0.05,
        depthWrite: false,
        envMapIntensity: 1.4,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0.96,
        transparent: true,
        opacity: 0.42,
        roughness: 0.03,
        metalness: 0.0,
        ior: 1.38,
        thickness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        depthWrite: false,
        envMapIntensity: 1.9,
        side: THREE.DoubleSide,
      });

  // Lathe profile: upper egg-white sac bulge -> tapering glassy vertical stream -> leading teardrop
  const jellyPts = [
    new THREE.Vector2(0.001, -1.96),
    new THREE.Vector2(0.078, -1.92),
    new THREE.Vector2(0.112, -1.80),
    new THREE.Vector2(0.088, -1.62),
    new THREE.Vector2(0.076, -1.32),
    new THREE.Vector2(0.095, -0.96),
    new THREE.Vector2(0.165, -0.68),
    new THREE.Vector2(0.285, -0.44),
    new THREE.Vector2(0.325, -0.26),
    new THREE.Vector2(0.285, -0.08),
    new THREE.Vector2(0.215,  0.0),
  ];
  const jellyStream = new THREE.Mesh(new THREE.LatheGeometry(jellyPts, isMobilePerf ? 20 : 40), jellyStreamMat);
  jellyStream.renderOrder = 2;
  jellyStream.visible = false;
  sceneGroup.add(jellyStream);

  // Glossy vivid golden-yellow 3D yolk (#F59E0B) sliding down inside the clear jelly stream
  const yolkMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    envMapIntensity: 1.65,
    transparent: false,
  });
  const yolkDrop = new THREE.Mesh(new THREE.SphereGeometry(0.21, isMobilePerf ? 18 : 36, isMobilePerf ? 14 : 28), yolkMat);
  yolkDrop.renderOrder = 1;
  yolkDrop.visible = false;
  sceneGroup.add(yolkDrop);

  // Spiraling golden-yolk & cream-white ribbons blended inside the batter vortex
  const eggRibbonGroup = new THREE.Group();
  const makeVortexRibbon = (angleOffset, radiusScale, tubeRadius, mat) => {
    const pts = [];
    for (let k = 0; k <= 34; k++) {
      const u = k / 34;
      const ang = angleOffset + u * Math.PI * 3.0;
      const rad = 0.08 + u * 1.48 * radiusScale;
      const h = 0.075 + Math.sin(u * Math.PI * 2.2) * 0.028;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, h, Math.sin(ang) * rad));
    }
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), isMobilePerf ? 22 : 44, tubeRadius, isMobilePerf ? 5 : 10, false), mat);
  };

  const yolkRibbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.0,
  });
  const whiteRibbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8e8,
    roughness: 0.1,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.0,
  });

  eggRibbonGroup.add(makeVortexRibbon(0.5, 1.0, 0.056, yolkRibbonMat));
  eggRibbonGroup.add(makeVortexRibbon(2.4, 0.9, 0.042, yolkRibbonMat));
  eggRibbonGroup.add(makeVortexRibbon(1.45, 0.96, 0.052, whiteRibbonMat));
  eggRibbonGroup.add(makeVortexRibbon(3.9, 0.86, 0.038, whiteRibbonMat));
  eggRibbonGroup.visible = false;
  vortexGroup.add(eggRibbonGroup);

  const particleCount = isMobilePerf ? Math.round(650 * 0.35) : 650;
  const pPositions = new Float32Array(particleCount * 3);
  const pColors = new Float32Array(particleCount * 3);
  const pBaseOffsets = [];
  const palette = [
    new THREE.Color(0x4b2413),
    new THREE.Color(0x7c4024),
    new THREE.Color(0xd99b52),
    new THREE.Color(0xf6cf88),
  ];
  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.4 + Math.random() * 4.8;
    const py = (Math.random() - 0.5) * 3.8;
    pPositions[i * 3] = Math.cos(angle) * radius;
    pPositions[i * 3 + 1] = py;
    pPositions[i * 3 + 2] = Math.sin(angle) * radius;
    pBaseOffsets.push({ py, angle, radius });
    const col = palette[Math.floor(Math.random() * palette.length)];
    pColors[i * 3] = col.r;
    pColors[i * 3 + 1] = col.g;
    pColors[i * 3 + 2] = col.b;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.13, map: dotTex, transparent: true, opacity: 0.9,
    vertexColors: true, depthWrite: false, blending: THREE.NormalBlending,
  });
  const particleCloud = new THREE.Points(pGeo, pMat);
  sceneGroup.add(particleCloud);

  // --------------------------------------------------------------------------
  // 5. Stage 3: Hero 3D Brownie Stack
  // --------------------------------------------------------------------------
  const brownieGroup = new THREE.Group();
  const slabGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(2.45, 2.45, 0.14), {
    depth: 0.68, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09, bevelSegments: 5,
  });
  slabGeo.rotateX(Math.PI / 2);
  slabGeo.center();

  function buildBrownieSlab() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(slabGeo, brownieMat));
    for (let i = 0; i < 12; i++) {
      const isNut = i % 2 === 0;
      const chunk = new THREE.Mesh(
        new THREE.DodecahedronGeometry(isNut ? 0.14 : 0.12, 0),
        isNut ? walnutMat : darkChocMat
      );
      const side = i < 6;
      chunk.position.set(
        side ? (Math.random() - 0.5) * 1.9 : (Math.random() > 0.5 ? 1.18 : -1.18),
        side ? 0.37 : (Math.random() - 0.5) * 0.42,
        side ? (Math.random() - 0.5) * 1.9 : (Math.random() - 0.5) * 1.9
      );
      chunk.scale.set(1.1, 0.72, 0.95);
      chunk.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      g.add(chunk);
    }
    return g;
  }

  const bottomSlab = buildBrownieSlab();
  bottomSlab.position.set(0, -0.42, 0);
  bottomSlab.rotation.y = 0.22;
  brownieGroup.add(bottomSlab);

  const topSlab = buildBrownieSlab();
  topSlab.position.set(0.06, 0.44, 0.04);
  topSlab.rotation.y = -0.34;
  brownieGroup.add(topSlab);

  for (let w = 0; w < 4; w++) {
    const zBase = -0.78 + w * 0.52;
    const wavePts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const wx = -1.14 + t * 2.28;
      const wz = zBase + Math.sin(t * Math.PI * 2.5 + w) * 0.22;
      const wy = 0.43 + (Math.abs(wx) > 1.05 ? -0.14 : 0.05);
      wavePts.push(new THREE.Vector3(wx, wy, wz));
    }
    topSlab.add(new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wavePts), isMobilePerf ? 16 : 32, 0.075, isMobilePerf ? 5 : 10, false),
      w === 2 ? caramelMat : darkChocMat
    ));
  }

  const crumbCount = isMobilePerf ? Math.round(180 * 0.35) : 180;
  const cPos = new Float32Array(crumbCount * 3);
  const cCol = new Float32Array(crumbCount * 3);
  const goldCol = new THREE.Color(0xf6cb7a);
  const cocoaCol = new THREE.Color(0x6e3a1f);
  for (let i = 0; i < crumbCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.65 + Math.random() * 1.9;
    cPos[i * 3] = Math.cos(a) * r;
    cPos[i * 3 + 1] = (Math.random() - 0.5) * 2.3;
    cPos[i * 3 + 2] = Math.sin(a) * r;
    const pick = Math.random() > 0.3 ? goldCol : cocoaCol;
    cCol[i * 3] = pick.r;
    cCol[i * 3 + 1] = pick.g;
    cCol[i * 3 + 2] = pick.b;
  }
  const crumbGeo = new THREE.BufferGeometry();
  crumbGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
  crumbGeo.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
  const crumbPoints = new THREE.Points(
    crumbGeo,
    new THREE.PointsMaterial({
      size: 0.11, map: dotTex, transparent: true, opacity: 0.92,
      vertexColors: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  brownieGroup.add(crumbPoints);
  brownieGroup.visible = false;
  sceneGroup.add(brownieGroup);

  // --------------------------------------------------------------------------
  // 6. Stage 4 Finale: Fully Transparent Ribbed PET Plastic Clamshell Box
  //    ZERO white cardboard — clear ribbed tray + hinged dome lid + logo sticker
  // --------------------------------------------------------------------------
  const giftBoxGroup = new THREE.Group();
  const TRAY_W = 2.98;
  const TRAY_D = 2.98;
  const TRAY_H = 0.54;
  const FLANGE_W = 0.24;
  const WALL_T = 0.04;
  const TRAY_LIP_Y = 0.04;

  // Realistic crystal-clear PET plastic material (fast shiny acetate on mobile, zero extra pass!)
  const petMat = isMobilePerf
    ? new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0,
        opacity: 0.16,
        transparent: true,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        depthWrite: false,
        envMapIntensity: 1.55,
        bumpMap: ribBumpTex,
        bumpScale: 0.032,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0.94,
        opacity: 1,
        transparent: true,
        roughness: 0.06,
        metalness: 0.0,
        ior: 1.49,
        thickness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        attenuationColor: new THREE.Color(0xffffff),
        attenuationDistance: 10.0,
        envMapIntensity: 1.8,
        bumpMap: ribBumpTex,
        bumpScale: 0.032,
        side: THREE.DoubleSide,
      });

  // Smooth (un-ribbed) clear PET for flat flanges & top recessed logo panel
  const petSmoothMat = isMobilePerf
    ? new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0,
        opacity: 0.16,
        transparent: true,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        depthWrite: false,
        envMapIntensity: 1.55,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0.94,
        opacity: 1,
        transparent: true,
        roughness: 0.05,
        metalness: 0.0,
        ior: 1.49,
        thickness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        attenuationColor: new THREE.Color(0xffffff),
        attenuationDistance: 10.0,
        envMapIntensity: 1.8,
        side: THREE.DoubleSide,
      });

  // Subtle crisp white-specular rim edge material mimicking molded clear plastic highlights
  const petEdgeMat = new THREE.LineBasicMaterial({
    color: 0xfff8ec,
    transparent: true,
    opacity: isMobilePerf ? 0.56 : 0.46,
  });
  const ribHighlightMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: isMobilePerf ? 0.18 : 0.22,
    depthWrite: false,
    roughness: 0.05,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.2,
  });

  // A. Clear Ribbed Bottom Tray with Wide Flat Outer Lip/Flange
  const trayGroup = new THREE.Group();

  // Clear bottom floor plate
  const baseFloorGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(TRAY_W - 0.16, TRAY_D - 0.16, 0.18),
    { depth: WALL_T, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }
  );
  baseFloorGeo.rotateX(Math.PI / 2);
  baseFloorGeo.center();
  const baseFloor = new THREE.Mesh(baseFloorGeo, petSmoothMat);
  baseFloor.position.y = TRAY_LIP_Y - TRAY_H;
  trayGroup.add(baseFloor);

  // Subtle molded cross-ribs on bottom floor
  const baseFloorRibGeo = new THREE.BoxGeometry(TRAY_W - 0.56, 0.018, 0.045);
  [-0.9, -0.45, 0, 0.45, 0.9].forEach((zOff) => {
    const r = new THREE.Mesh(baseFloorRibGeo, ribHighlightMat);
    r.position.set(0, TRAY_LIP_Y - TRAY_H + 0.025, zOff);
    trayGroup.add(r);
  });

  // 4 clear ribbed side walls
  const wallGeoFB = new THREE.BoxGeometry(TRAY_W - 0.16, TRAY_H, WALL_T);
  const wallGeoLR = new THREE.BoxGeometry(WALL_T, TRAY_H, TRAY_D - 0.16);
  const wallMidY = TRAY_LIP_Y - TRAY_H / 2;
  [
    { geo: wallGeoFB, pos: [0, wallMidY, (TRAY_D - 0.16) / 2] },
    { geo: wallGeoFB, pos: [0, wallMidY, -(TRAY_D - 0.16) / 2] },
    { geo: wallGeoLR, pos: [(TRAY_W - 0.16) / 2, wallMidY, 0] },
    { geo: wallGeoLR, pos: [-(TRAY_W - 0.16) / 2, wallMidY, 0] },
  ].forEach((w) => {
    const wallMesh = new THREE.Mesh(w.geo, petMat);
    wallMesh.position.set(w.pos[0], w.pos[1], w.pos[2]);
    trayGroup.add(wallMesh);
  });

  // Arrayed 3D vertical structural ribs along all 4 clear side walls
  const vRibGeo = new THREE.CylinderGeometry(0.024, 0.024, TRAY_H - 0.05, isMobilePerf ? 4 : 8);
  const ribOffsets = [-1.14, -0.86, -0.58, -0.3, 0, 0.3, 0.58, 0.86, 1.14];
  ribOffsets.forEach((off) => {
    // Front & back ribs
    [1, -1].forEach((sign) => {
      const rfb = new THREE.Mesh(vRibGeo, ribHighlightMat);
      rfb.position.set(off, wallMidY, sign * ((TRAY_D - 0.12) / 2));
      trayGroup.add(rfb);
      const rlr = new THREE.Mesh(vRibGeo, ribHighlightMat);
      rlr.position.set(sign * ((TRAY_W - 0.12) / 2), wallMidY, off);
      trayGroup.add(rlr);
    });
  });

  // Wide flat outer flange lip around top of bottom tray
  const flangeOuterW = TRAY_W + FLANGE_W * 2;
  const flangeOuterD = TRAY_D + FLANGE_W * 2;
  const flangeGeo = new THREE.ExtrudeGeometry(
    createHollowRectShape(flangeOuterW, flangeOuterD, 0.24, TRAY_W - 0.16, TRAY_D - 0.16, 0.16),
    { depth: 0.032, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }
  );
  flangeGeo.rotateX(Math.PI / 2);
  flangeGeo.center();
  const baseFlange = new THREE.Mesh(flangeGeo, petSmoothMat);
  baseFlange.position.y = TRAY_LIP_Y;
  trayGroup.add(baseFlange);

  // Subtle front snap-lock tabs on the outer lip
  const tabGeo = new THREE.BoxGeometry(0.42, 0.05, 0.14);
  [-0.86, 0.86].forEach((tx) => {
    const tab = new THREE.Mesh(tabGeo, ribHighlightMat);
    tab.position.set(tx, TRAY_LIP_Y + 0.01, flangeOuterD / 2 - 0.07);
    trayGroup.add(tab);
  });

  // Crisp specular outline lines on tray flange & base
  const trayFlangeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(flangeOuterW, 0.04, flangeOuterD)),
    petEdgeMat
  );
  trayFlangeEdges.position.y = TRAY_LIP_Y;
  trayGroup.add(trayFlangeEdges);

  const trayBottomEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(TRAY_W - 0.16, 0.02, TRAY_D - 0.16)),
    petEdgeMat
  );
  trayBottomEdges.position.y = TRAY_LIP_Y - TRAY_H;
  trayGroup.add(trayBottomEdges);

  // Thin rear hinge bar joining tray & hinged dome lid
  const hingeZ = -flangeOuterD / 2 + 0.02;
  const hingeBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, TRAY_W - 0.25, isMobilePerf ? 5 : 10),
    ribHighlightMat
  );
  hingeBar.rotation.z = Math.PI / 2;
  hingeBar.position.set(0, TRAY_LIP_Y + 0.022, hingeZ);
  trayGroup.add(hingeBar);

  giftBoxGroup.add(trayGroup);

  // B. 4 Rich Textured 3D Brownies neatly arranged in 2×2 grid inside the clear tray
  const miniGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(1.14, 1.14, 0.08), {
    depth: 0.56, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.055, bevelSegments: 3,
  });
  miniGeo.rotateX(Math.PI / 2);
  miniGeo.center();

  const boxBrownies = [];
  const restingBrownieY = TRAY_LIP_Y - TRAY_H + 0.365;
  const gridSlots = [
    { x: -0.66, z: -0.66, rotY: 0.03, startY: 2.3 },
    { x:  0.66, z: -0.66, rotY: -0.04, startY: 2.75 },
    { x: -0.66, z:  0.66, rotY: -0.02, startY: 3.2 },
    { x:  0.66, z:  0.66, rotY: 0.04, startY: 3.65 },
  ];

  // Rich deep cocoa (#241008) material for the 4 brownies inside the clear clamshell box on mobile
  const boxBrownieMat = new THREE.MeshPhysicalMaterial({
    color: 0x241008,
    bumpMap: brownieTex.bumpMap,
    bumpScale: 0.11,
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.48,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.58,
  });

  gridSlots.forEach((slot, idx) => {
    const bGroup = new THREE.Group();
    bGroup.add(new THREE.Mesh(miniGeo, isMobilePerf ? boxBrownieMat : brownieMat));
    for (let c = 0; c < 6; c++) {
      const isNut = c % 2 === 0;
      const bit = new THREE.Mesh(
        new THREE.DodecahedronGeometry(isNut ? 0.09 : 0.078, 0),
        isNut ? walnutMat : darkChocMat
      );
      bit.position.set(
        Math.sin(idx * 4 + c * 2.1) * 0.38,
        0.32,
        Math.cos(idx * 3 + c * 1.7) * 0.38
      );
      bit.scale.set(1.1, 0.65, 0.95);
      bit.rotation.set(c, idx + c, c * 0.7);
      bGroup.add(bit);
    }
    for (let d = 0; d < 3; d++) {
      const zOff = -0.34 + d * 0.34;
      const pts = [
        new THREE.Vector3(-0.54, 0.25, zOff - 0.07),
        new THREE.Vector3(-0.18, 0.34, zOff + 0.09),
        new THREE.Vector3( 0.18, 0.34, zOff - 0.08),
        new THREE.Vector3( 0.54, 0.24, zOff + 0.06),
      ];
      bGroup.add(new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), isMobilePerf ? 9 : 18, 0.04, isMobilePerf ? 4 : 8, false),
        d === 1 && idx % 2 === 0 ? caramelMat : darkChocMat
      ));
    }
    bGroup.position.set(slot.x, slot.startY, slot.z);
    bGroup.rotation.y = slot.rotY;
    giftBoxGroup.add(bGroup);
    boxBrownies.push({ obj: bGroup, slot });
  });

  // C. Hinged Clear Dome Lid (pivots along rear flange line: rotation.x -110° -> 0°)
  const lidHingeGroup = new THREE.Group();
  lidHingeGroup.position.set(0, TRAY_LIP_Y + 0.025, hingeZ);
  // Offset child meshes by +(-hingeZ) so when rotation.x = 0, lid sits directly centered on tray!
  const lidBody = new THREE.Group();
  lidBody.position.set(0, 0, -hingeZ);

  const LID_H = 0.52;
  const lidFlange = new THREE.Mesh(flangeGeo, petSmoothMat);
  lidFlange.position.y = 0.012;
  lidBody.add(lidFlange);

  // Clear ribbed dome side walls
  const lidWallFB = new THREE.BoxGeometry(TRAY_W - 0.16, LID_H, WALL_T);
  const lidWallLR = new THREE.BoxGeometry(WALL_T, LID_H, TRAY_D - 0.16);
  [
    { geo: lidWallFB, pos: [0, LID_H / 2, (TRAY_D - 0.16) / 2] },
    { geo: lidWallFB, pos: [0, LID_H / 2, -(TRAY_D - 0.16) / 2] },
    { geo: lidWallLR, pos: [(TRAY_W - 0.16) / 2, LID_H / 2, 0] },
    { geo: lidWallLR, pos: [-(TRAY_W - 0.16) / 2, LID_H / 2, 0] },
  ].forEach((w) => {
    const lidWallMesh = new THREE.Mesh(w.geo, petMat);
    lidWallMesh.position.set(w.pos[0], w.pos[1], w.pos[2]);
    lidBody.add(lidWallMesh);
  });

  // Vertical molded dome ribs along all 4 clear lid walls
  const lidVRibGeo = new THREE.CylinderGeometry(0.022, 0.022, LID_H - 0.05, isMobilePerf ? 4 : 8);
  ribOffsets.forEach((off) => {
    [1, -1].forEach((sign) => {
      const rfb = new THREE.Mesh(lidVRibGeo, ribHighlightMat);
      rfb.position.set(off, LID_H / 2, sign * ((TRAY_D - 0.12) / 2));
      lidBody.add(rfb);
      const rlr = new THREE.Mesh(lidVRibGeo, ribHighlightMat);
      rlr.position.set(sign * ((TRAY_W - 0.12) / 2), LID_H / 2, off);
      lidBody.add(rlr);
    });
  });

  // Sculpted dome shoulder perimeter rim surrounding a flat recessed top rectangle
  const domeRimGeo = new THREE.ExtrudeGeometry(
    createHollowRectShape(TRAY_W - 0.16, TRAY_D - 0.16, 0.18, TRAY_W - 0.72, TRAY_D - 0.72, 0.12),
    { depth: 0.075, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }
  );
  domeRimGeo.rotateX(Math.PI / 2);
  domeRimGeo.center();
  const domeRim = new THREE.Mesh(domeRimGeo, petSmoothMat);
  domeRim.position.y = LID_H + 0.03;
  lidBody.add(domeRim);

  // Flat clear recessed center rectangle where the logo sticker lands flush
  const recessTopGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(TRAY_W - 0.68, TRAY_D - 0.68, 0.12),
    { depth: 0.03, bevelEnabled: false }
  );
  recessTopGeo.rotateX(Math.PI / 2);
  recessTopGeo.center();
  const recessTop = new THREE.Mesh(recessTopGeo, petSmoothMat);
  recessTop.position.y = LID_H + 0.005;
  lidBody.add(recessTop);

  // Crisp specular edge highlights around dome lip & recessed center rectangle
  const domeOuterEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(TRAY_W - 0.16, LID_H, TRAY_D - 0.16)),
    petEdgeMat
  );
  domeOuterEdges.position.y = LID_H / 2;
  lidBody.add(domeOuterEdges);

  const recessEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(TRAY_W - 0.72, 0.025, TRAY_D - 0.72)),
    new THREE.LineBasicMaterial({ color: 0xfff8ec, transparent: true, opacity: 0.56 })
  );
  recessEdges.position.y = LID_H + 0.055;
  lidBody.add(recessEdges);

  const lidFlangeEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(flangeOuterW, 0.036, flangeOuterD)),
    petEdgeMat
  );
  lidFlangeEdges.position.y = 0.015;
  lidBody.add(lidFlangeEdges);

  // D. Actual Brand Logo Sticker (./assets/logo-clean.png) pressed directly onto the clear top lid
  //    Uses window.LOGO_DATA_URL when available so WebGL loads crisply even under file:// (zero CORS error!)
  const stickerGroup = new THREE.Group();
  const DEFAULT_ASPECT = 960 / 290;
  const LOGO_W = 2.18;
  const LOGO_H = LOGO_W / DEFAULT_ASPECT;
  const STICKER_SEATED_Y = LID_H + 0.036;

  // Tight white vinyl sticker backing sized directly to the logo rectangle so dark heart & banner pop
  const stickerBaseGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(LOGO_W + 0.08, LOGO_H + 0.08, 0.05),
    { depth: 0.012, bevelEnabled: false }
  );
  stickerBaseGeo.rotateX(Math.PI / 2);
  stickerBaseGeo.center();
  stickerGroup.add(new THREE.Mesh(
    stickerBaseGeo,
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, clearcoat: 0.25 })
  ));

  const logoPlaneMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.01,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const logoDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(LOGO_W, LOGO_H),
    logoPlaneMat
  );
  logoDecal.rotation.x = -Math.PI / 2;
  logoDecal.position.y = 0.012;
  stickerGroup.add(logoDecal);

  function applyLogoTexture(tex) {
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    if (tex.image && tex.image.naturalWidth && tex.image.naturalHeight) {
      const aspect = tex.image.naturalWidth / tex.image.naturalHeight;
      logoDecal.geometry.dispose();
      logoDecal.geometry = new THREE.PlaneGeometry(LOGO_W, LOGO_W / aspect);
    }
    logoPlaneMat.map = tex;
    logoPlaneMat.needsUpdate = true;
  }

  const logoSrc = (typeof window !== 'undefined' && window.LOGO_DATA_URL)
    ? window.LOGO_DATA_URL
    : './assets/logo-clean.png';

  new THREE.TextureLoader().load(logoSrc, applyLogoTexture);

  stickerGroup.position.set(0, STICKER_SEATED_Y + 1.15, 0);
  stickerGroup.visible = false;
  lidBody.add(stickerGroup);

  lidHingeGroup.add(lidBody);
  lidHingeGroup.rotation.x = (-110 * Math.PI) / 180; // open -110° -> closed 0°
  giftBoxGroup.add(lidHingeGroup);

  giftBoxGroup.visible = false;
  sceneGroup.add(giftBoxGroup);

  // --------------------------------------------------------------------------
  // 7. Scroll-Driven 3D Choreography & Interactive Inspection
  // --------------------------------------------------------------------------
  const state = {
    camX: 0,
    camY: 1.8,
    camZ: 9.2,
    lookY: 0,
    bowlY: -2.2,
    bowlScale: 0.65,
    vortexSpeed: 0.35,
    vortexRipple: 0.04,
    vortexRise: -0.18,
    brownieScale: 0.01,
    brownieY: -3.2,
    spotIntensity: 0,
  };

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const drag = { active: false, startX: 0, startY: 0, yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 };

  window.addEventListener('mousemove', (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  const packSection = document.getElementById('stage-pack');
  if (packSection) {
    packSection.addEventListener('pointerdown', (e) => {
      if ((e.pointerType !== 'mouse' && e.pointerType !== 'pen') || (e.target && e.target.closest && e.target.closest('a, button, .story-card'))) return;
      drag.active = true;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      packSection.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag.active || (e.pointerType !== 'mouse' && e.pointerType !== 'pen')) return;
      drag.targetYaw += (e.clientX - drag.startX) * 0.0085;
      drag.targetPitch = THREE.MathUtils.clamp(drag.targetPitch + (e.clientY - drag.startY) * 0.005, -0.35, 0.42);
      drag.startX = e.clientX;
      drag.startY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      drag.active = false;
      packSection.classList.remove('is-dragging');
    });

    let tOX = 0, tOY = 0, tMode = null;
    packSection.addEventListener('touchstart', (e) => {
      if (!e.touches.length || (e.target && e.target.closest && e.target.closest('a, button, .story-card'))) return;
      tOX = e.touches[0].clientX;
      tOY = e.touches[0].clientY;
      tMode = null;
    }, { passive: true });
    packSection.addEventListener('touchmove', (e) => {
      if (!e.touches.length) return;
      const cx = e.touches[0].clientX;
      const cy = e.touches[0].clientY;
      if (tMode === null && (Math.abs(cx - tOX) > 6 || Math.abs(cy - tOY) > 6)) {
        tMode = Math.abs(cx - tOX) > Math.abs(cy - tOY) ? 'rotate' : 'scroll';
      }
      if (tMode === 'rotate') {
        drag.targetYaw += (cx - tOX) * 0.011;
        tOX = cx; tOY = cy;
      }
    }, { passive: true });
  }

  const hud = document.querySelector('[data-story-hud]');
  const hudPct = document.querySelector('[data-hud-pct]');
  const hudPills = document.querySelectorAll('[data-phase]');
  const autoPlayBtn = document.querySelector('[data-autoplay-btn]');
  const autoPlayLabel = document.querySelector('[data-autoplay-label]');
  const revealCard = document.querySelector('.story-card--reveal');
  const packCardEl = document.querySelector('.story-card--pack');
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const updateHud = (p) => {
    currentProgress = p;
    if (hudPct) hudPct.textContent = `${Math.round(p * 100)}%`;
    const phase = p < 0.10 ? 0 : p < 0.36 ? 1 : p < 0.62 ? 2 : p < 0.82 ? 3 : 4;
    hudPills.forEach((pill, i) => pill.classList.toggle('is-active', i === phase));
    if (autoPlayLabel && !autoPlayRaf) {
      autoPlayLabel.textContent = p >= 0.94 ? 'Replay 3D' : 'Auto-Play 3D';
    }
  };

  let storyTrigger = null;
  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    const storyTl = gsap.timeline({
      scrollTrigger: {
        trigger: '#story-track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1,
        onUpdate: (self) => updateHud(self.progress),
        onLeave: () => hud && hud.classList.add('is-hidden'),
        onEnterBack: () => hud && hud.classList.remove('is-hidden'),
        onEnter: () => hud && hud.classList.remove('is-hidden'),
      },
    });
    storyTrigger = storyTl.scrollTrigger;

    storyTl
      .to(state, {
        camY: 4.5, camZ: 7.4, bowlY: -0.45, bowlScale: 1.0,
        vortexRise: 0.05, vortexSpeed: 1.2, vortexRipple: 0.08,
        duration: 0.26, ease: 'power2.inOut',
      }, 0.10)
      .to(state, {
        camX: 2.8, camY: 3.4, camZ: 6.4,
        vortexRise: 0.48, vortexSpeed: 4.8, vortexRipple: 0.22,
        duration: 0.26, ease: 'power1.inOut',
      }, 0.36)
      .to(state, {
        bowlY: -6.8, bowlScale: 0.32,
        camX: 0, camY: 1.75, camZ: 6.6, lookY: 0.15,
        vortexSpeed: 0.6, spotIntensity: 4.2,
        brownieScale: 1.08, brownieY: 0.25,
        duration: 0.13, ease: 'expo.out',
      }, 0.62)
      // Cleanly hide hero stacked brownie BEFORE clamshell packaging begins
      .to(state, {
        brownieScale: 0.0, brownieY: -2.8,
        duration: 0.045, ease: 'power2.in',
      }, 0.75)
      // Pack stage camera framing for clear ribbed clamshell
      .to(state, {
        camX: 0.0, camY: 3.15, camZ: 7.05, lookY: 0.12,
        spotIntensity: 4.8,
        duration: 0.16, ease: 'power2.inOut',
      }, 0.805)
      .to(state, { duration: 0.035 }, 0.965);
  }

  window.addEventListener('wheel', stopAutoPlay, { passive: true });
  window.addEventListener('touchstart', stopAutoPlay, { passive: true });

  function runSweep(fromY, toY, ms) {
    stopAutoPlay();
    if (autoPlayBtn) autoPlayBtn.classList.add('is-playing');
    if (autoPlayLabel) autoPlayLabel.textContent = 'Stop';
    const startT = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startT) / ms);
      const eased = -(Math.cos(Math.PI * t) - 1) / 2;
      window.scrollTo({ top: fromY + (toY - fromY) * eased, behavior: 'auto' });
      if (t < 1) autoPlayRaf = requestAnimationFrame(step);
      else stopAutoPlay();
    };
    autoPlayRaf = requestAnimationFrame(step);
  }

  if (autoPlayBtn) {
    autoPlayBtn.addEventListener('click', () => {
      if (autoPlayRaf) { stopAutoPlay(); return; }
      if (!storyTrigger) return;
      const startY = storyTrigger.start;
      const endY = storyTrigger.end;
      if (window.scrollY > startY + 250) {
        window.scrollTo({ top: startY, behavior: 'smooth' });
        window.setTimeout(() => runSweep(startY, endY, 9200), 500);
      } else {
        runSweep(startY, endY, 9200);
      }
    });
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const easeOutBack = (x) => {
    const c1 = 1.70158;
    return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  // --------------------------------------------------------------------------
  // 8. Real-Time Animation Loop
  // --------------------------------------------------------------------------
  const clock = new THREE.Clock();
  const baseBatterY = Float32Array.from(ringGeo.attributes.position.array);
  const OPEN_LID_RAD = (-110 * Math.PI) / 180;

  function render() {
    requestAnimationFrame(render);
    const t = clock.getElapsedTime();
    const p = currentProgress;
    const isDesktop = window.innerWidth >= 900;
    const isMobileNow = window.innerWidth < 768;

    applyResponsiveSceneLayout(isMobileNow);

    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    drag.yaw += (drag.targetYaw - drag.yaw) * 0.08;
    drag.pitch += (drag.targetPitch - drag.pitch) * 0.08;

    // Bowl & batter vortex
    bowlGroup.position.y = state.bowlY;
    bowlGroup.scale.setScalar(state.bowlScale);
    bowlGroup.visible = state.bowlScale > 0.34;
    vortexGroup.position.y = state.vortexRise;
    vortexGroup.rotation.y += 0.012 * state.vortexSpeed;
    if (bowlGroup.visible) {
      const bp = ringGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const bx = baseBatterY[i * 3];
        const bz = baseBatterY[i * 3 + 2];
        const d = Math.hypot(bx, bz);
        bp.setY(i, Math.sin(d * 4.5 - t * 3.8 * Math.min(state.vortexSpeed, 3)) * state.vortexRipple * (1 - d / 2.2));
      }
      bp.needsUpdate = true;
      ringGeo.computeVertexNormals();
    }

    // Chocolate chunks & butter cubes drop into bowl (unchanged!)
    const ingConfigs = [
      { obj: chocGroup,   orbitR: 3.8, orbitA: 0.3,  yBase: 1.5,  dropStart: 0.11, dropEnd: 0.31 },
      { obj: butterGroup, orbitR: 3.6, orbitA: 2.3,  yBase: 0.6,  dropStart: 0.16, dropEnd: 0.35 },
    ];
    ingConfigs.forEach((cfg, idx) => {
      const dropT = smoothstep(cfg.dropStart, cfg.dropEnd, p);
      const shrinkT = smoothstep(0.38, 0.58, p);
      const angle = cfg.orbitA + t * 0.22 + dropT * 2.2;
      const r = cfg.orbitR * (1 - dropT * 0.92);
      const startY = cfg.yBase + Math.sin(t * 1.1 + idx * 1.7) * 0.28;
      cfg.obj.position.set(
        Math.cos(angle) * r,
        THREE.MathUtils.lerp(startY, state.bowlY + 0.35, dropT),
        Math.sin(angle) * r * 0.72
      );
      cfg.obj.rotation.set(t * 0.4 + dropT * 4.5 + idx, t * 0.55 + dropT * 6.0, t * 0.25 + dropT * 2.8);
      const s = (1 - shrinkT) * (1 - dropT * 0.28);
      cfg.obj.scale.setScalar(Math.max(0.001, s));
      cfg.obj.visible = s > 0.02 && p < 0.64;
    });

    // Egg Pour: White shells tilt open (+32° / -32°), clear jelly stream leads down FIRST,
    // golden-yellow yolk elongates (1.25) and slides down INSIDE the stream right behind it!
    const eggToCenterT = smoothstep(0.19, 0.26, p);
    const openT = smoothstep(0.26, 0.34, p);
    const streamStretchT = smoothstep(0.275, 0.355, p);
    const streamThinT = smoothstep(0.365, 0.445, p);
    const yolkSlideT = smoothstep(0.335, 0.425, p);
    const yolkAbsorbT = smoothstep(0.415, 0.46, p);
    const shellFadeT = smoothstep(0.39, 0.46, p);

    const orbitAng = 4.3 + t * 0.22;
    const orbitX = Math.cos(orbitAng) * 3.9;
    const orbitY = -0.2 + Math.sin(t * 1.1 + 3.4) * 0.28;
    const orbitZ = Math.sin(orbitAng) * 3.9 * 0.72;
    // Hover cleanly between the top nav pill and the mixing bowl rim
    const crackHoverY = state.bowlY + 2.08;

    eggGroup.position.set(
      THREE.MathUtils.lerp(orbitX, 0, eggToCenterT),
      THREE.MathUtils.lerp(orbitY, crackHoverY, eggToCenterT),
      THREE.MathUtils.lerp(orbitZ, 0, eggToCenterT)
    );
    eggGroup.rotation.set(
      THREE.MathUtils.lerp(t * 0.28, 0.06, eggToCenterT),
      THREE.MathUtils.lerp(t * 0.48, 0.0, eggToCenterT),
      THREE.MathUtils.lerp(0.18, 0.0, eggToCenterT)
    );
    eggGroup.scale.setScalar(1.0);

    // Tilt white shell halves cleanly open (+32° and -32°)
    const openEase = 1 - Math.pow(1 - openT, 3);
    const openAngleRad = (32 * Math.PI) / 180;
    topShell.position.set(-0.34 * openEase, 0.26 * openEase, 0.02 * openEase);
    topShell.rotation.set(-0.12 * openEase, 0, openAngleRad * openEase);
    bottomShell.position.set(0.34 * openEase, 0.22 * openEase, -0.02 * openEase);
    bottomShell.rotation.set(0.1 * openEase, 0, -openAngleRad * openEase);

    const shellOpacity = Math.max(0, 1 - shellFadeT);
    eggShellMat.opacity = shellOpacity;
    eggRimMat.opacity = shellOpacity * 0.9;
    eggGroup.visible = shellOpacity > 0.02 && p < 0.48;

    // 1. Crystal-clear jelly stream stretches downward FIRST from crack into bowl rim
    const streamVisible = streamStretchT > 0.01 && streamThinT < 0.99 && bowlGroup.visible;
    jellyStream.visible = streamVisible;
    if (streamVisible) {
      const stretchEase = 1 - Math.pow(1 - streamStretchT, 2.2);
      const streamWidth = THREE.MathUtils.lerp(1.0, 0.15, streamThinT);
      jellyStream.position.set(0, crackHoverY + 0.08, 0);
      jellyStream.scale.set(streamWidth, Math.max(0.001, stretchEase), streamWidth);
      jellyStreamMat.opacity = (isMobilePerf ? 0.32 : 0.42) * (1 - streamThinT);
    }

    // 2. Golden-yellow yolk (#F59E0B) sits in upper bulge, elongates (scaleY: 1.25) & slides down (power2.in)
    const yolkVisible = streamStretchT > 0.12 && yolkAbsorbT < 0.99 && bowlGroup.visible;
    yolkDrop.visible = yolkVisible;
    if (yolkVisible) {
      const glideEase = yolkSlideT * yolkSlideT; // power2.in gravity acceleration
      const sacTopY = crackHoverY - 0.18;
      const bowlSurfaceY = state.bowlY + state.vortexRise + 0.06;
      yolkDrop.position.set(0, THREE.MathUtils.lerp(sacTopY, bowlSurfaceY, glideEase), 0);
      const elong = Math.sin(yolkSlideT * Math.PI);
      const absorb = Math.max(0.05, 1 - yolkAbsorbT);
      const yScale = (1 + elong * 0.25) * (yolkAbsorbT > 0 ? 0.5 + 0.5 * absorb : 1);
      const xzScale = (1 - elong * 0.12) * absorb;
      yolkDrop.scale.set(xzScale, yScale * absorb, xzScale);
    }

    // 3. Golden-yolk & cream-white spiraling ribbons blending into the batter vortex
    const ribInT = smoothstep(0.40, 0.48, p);
    const ribBlendOutT = smoothstep(0.52, 0.62, p);
    const ribOpacity = ribInT * (1 - ribBlendOutT);
    eggRibbonGroup.visible = ribOpacity > 0.01 && bowlGroup.visible;
    if (eggRibbonGroup.visible) {
      const ribSpread = THREE.MathUtils.lerp(0.22, 1.05, smoothstep(0.40, 0.58, p));
      eggRibbonGroup.scale.set(ribSpread, 1.0, ribSpread);
      yolkRibbonMat.opacity = ribOpacity * 0.88;
      whiteRibbonMat.opacity = ribOpacity * 0.68;
    }

    // Cocoa & gold sugar cloud
    const funnelT = smoothstep(0.16, 0.60, p);
    const fadeOutP = smoothstep(0.56, 0.66, p);
    const pp = pGeo.attributes.position;
    for (let i = 0; i < particleCount; i++) {
      const b = pBaseOffsets[i];
      const ang = b.angle + t * 0.16 + funnelT * 5.2;
      const rad = b.radius * (1 - funnelT * 0.88);
      const py = THREE.MathUtils.lerp(b.py + Math.sin(t * 0.8 + i) * 0.12, state.bowlY + 0.28, funnelT);
      pp.setXYZ(i, Math.cos(ang) * rad, py, Math.sin(ang) * rad);
    }
    pp.needsUpdate = true;
    pMat.opacity = Math.max(0, 0.9 * (1 - fadeOutP));
    particleCloud.visible = pMat.opacity > 0.02;

    // Cross-fade Reveal card completely out BEFORE Pack card fades in (zero collision)
    if (!prefersReducedMotion) {
      if (revealCard) {
        const revFadeOut = 1 - smoothstep(0.73, 0.79, p);
        revealCard.style.opacity = String(revFadeOut);
        revealCard.style.pointerEvents = revFadeOut > 0.08 ? 'auto' : 'none';
      }
      if (packCardEl) {
        const packFadeIn = smoothstep(0.815, 0.865, p);
        packCardEl.style.opacity = String(packFadeIn);
        packCardEl.style.pointerEvents = packFadeIn > 0.08 ? 'auto' : 'none';
      }
    }

    // Hero Stacked Brownie — strictly hidden BEFORE clamshell enters!
    const revealVisible = p > 0.58 && p < 0.798 && state.brownieScale > 0.04;
    brownieGroup.visible = revealVisible;
    if (revealVisible) {
      brownieGroup.position.y = state.brownieY + Math.sin(t * 1.4) * 0.12;
      brownieGroup.scale.setScalar(state.brownieScale);
      brownieGroup.rotation.y = Math.sin(t * 0.35) * 0.25 + mouse.x * 0.45;
      brownieGroup.rotation.x = 0.22 + mouse.y * 0.22;
      crumbPoints.rotation.y = t * 0.22;
    } else {
      brownieGroup.scale.setScalar(0.001);
    }

    // Stage 4: Fully Transparent Ribbed PET Plastic Clamshell Box
    const boxEnterT = smoothstep(0.805, 0.86, p);
    giftBoxGroup.visible = boxEnterT > 0.01;
    if (giftBoxGroup.visible) {
      const baseScale = isMobileNow ? 0.98 : (isDesktop ? 0.98 : 0.72);
      const targetX = isDesktop ? 1.45 : 0.0;
      const targetY = isMobileNow ? 0.08 : (isDesktop ? 0.08 : 0.86);
      const bob = Math.sin(t * 1.15) * 0.055 * smoothstep(0.92, 1.0, p);

      giftBoxGroup.scale.setScalar(Math.max(0.001, baseScale * easeOutBack(boxEnterT)));
      giftBoxGroup.position.set(
        THREE.MathUtils.lerp(0, targetX, boxEnterT),
        THREE.MathUtils.lerp(-1.3, targetY, boxEnterT) + bob,
        0
      );

      // Interactive mouse tilt + drag inspection
      giftBoxGroup.rotation.y = -0.46 + Math.sin(t * 0.32) * 0.12 + mouse.x * 0.3 + drag.yaw;
      giftBoxGroup.rotation.x = 0.1 + mouse.y * 0.14 + drag.pitch;

      // 1. 4 Brownies settle neatly inside clear ribbed bottom tray (0.815 -> 0.875)
      boxBrownies.forEach((b, idx) => {
        const start = 0.815 + idx * 0.01;
        const bt = smoothstep(start, start + 0.045, p);
        const eased = 1 - Math.pow(1 - bt, 3);
        b.obj.position.y = THREE.MathUtils.lerp(b.slot.startY, restingBrownieY, eased);
      });

      // 2. Hinged clear dome lid swings smoothly closed: rotation.x -110° -> 0° (0.87 -> 0.94)
      const lidT = smoothstep(0.87, 0.94, p);
      const lidEase = 1 - Math.pow(1 - lidT, 3);
      lidHingeGroup.rotation.x = THREE.MathUtils.lerp(OPEN_LID_RAD, 0, lidEase);

      // 3. Crisp unstretched logo sticker gently presses onto flat recessed center of closed lid (0.935 -> 0.99)
      const stT = smoothstep(0.935, 0.99, p);
      stickerGroup.visible = stT > 0.01;
      if (stickerGroup.visible) {
        const dropEase = 1 - Math.pow(1 - stT, 3);
        stickerGroup.position.y = THREE.MathUtils.lerp(STICKER_SEATED_Y + 1.15, STICKER_SEATED_Y, dropEase);
        const pressBounce = stT > 0.72 ? Math.sin(((stT - 0.72) / 0.28) * Math.PI) * 0.026 : 0;
        stickerGroup.scale.setScalar(THREE.MathUtils.lerp(1.15, 1.0, dropEase) - pressBounce);
      }
    }

    revealSpot.intensity = state.spotIntensity;

    const orbitExtraX = Math.sin(t * 0.25) * 0.25 + mouse.x * (p < 0.7 ? 0.5 : 0.18);
    const orbitExtraY = -mouse.y * 0.22;
    const camZ = isMobileNow ? getMobileCamZ() : state.camZ;
    camera.position.set(state.camX + orbitExtraX, state.camY + orbitExtraY, camZ);
    cameraTarget.set(0, state.lookY, 0);
    camera.lookAt(cameraTarget);

    renderer.render(scene, camera);
  }
  render();

  window.addEventListener('resize', () => {
    const mobileNow = window.innerWidth < 768;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyResponsiveSceneLayout(mobileNow);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(isMobilePerf ? Math.min(window.devicePixelRatio || 1, 1.85) : Math.min(window.devicePixelRatio || 1, 2));
    if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
    });
  }
})();
