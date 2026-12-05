import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GALAXY_MENUS, type GalaxyMenuId } from '../lib/speechMenuRouter';
import type { AgentState } from '../types/vaani';

interface GalaxyCommandSceneProps {
  agentState: AgentState;
  audioLevel: number;
  isLiveConnected: boolean;
  isConnecting: boolean;
  demoListening: boolean;
  activeMenu: GalaxyMenuId;
  urgentCaseCount: number;
  bioStockCount: number;
  onSelectMenu: (menu: GalaxyMenuId) => void;
  onCoreClick: () => void;
}

interface ProjectedBeacon {
  id: Exclude<GalaxyMenuId, 'none'>;
  label: string;
  x: number;
  y: number;
  visible: boolean;
}

interface StateVisualProfile {
  primaryHex: number;
  secondaryHex: number;
  rimHex: number;
  spinSpeed: number;
  galaxySpin: number;
  turbulence: number;
  pulseBase: number;
}

function getStateProfile(state: AgentState, active: boolean): StateVisualProfile {
  switch (state) {
    case 'interrupted':
      return {
        primaryHex: 0xef4444,
        secondaryHex: 0xfca5a5,
        rimHex: 0xf87171,
        spinSpeed: 2.4,
        galaxySpin: 0.24,
        turbulence: 0.36,
        pulseBase: 0.48,
      };
    case 'awaiting_confirmation':
      return {
        primaryHex: 0xf59e0b,
        secondaryHex: 0xfde68a,
        rimHex: 0xfbbf24,
        spinSpeed: 1.3,
        galaxySpin: 0.12,
        turbulence: 0.24,
        pulseBase: 0.36,
      };
    case 'speaking':
      return {
        primaryHex: 0x34d399,
        secondaryHex: 0xfbbf24,
        rimHex: 0x6ee7b7,
        spinSpeed: 2.0,
        galaxySpin: 0.19,
        turbulence: 0.32,
        pulseBase: 0.56,
      };
    case 'executing':
    case 'checking_records':
      return {
        primaryHex: 0x2dd4bf,
        secondaryHex: 0x34d399,
        rimHex: 0x99f6e4,
        spinSpeed: 2.2,
        galaxySpin: 0.21,
        turbulence: 0.28,
        pulseBase: 0.44,
      };
    case 'understanding':
      return {
        primaryHex: 0x10b981,
        secondaryHex: 0x5eead4,
        rimHex: 0x6ee7b7,
        spinSpeed: 1.6,
        galaxySpin: 0.16,
        turbulence: 0.22,
        pulseBase: 0.34,
      };
    case 'completed':
      return {
        primaryHex: 0x22c55e,
        secondaryHex: 0x86efac,
        rimHex: 0xa7f3d0,
        spinSpeed: 1.1,
        galaxySpin: 0.11,
        turbulence: 0.14,
        pulseBase: 0.26,
      };
    case 'listening':
      return {
        primaryHex: 0x10b981,
        secondaryHex: 0x34d399,
        rimHex: 0x6ee7b7,
        spinSpeed: 1.0,
        galaxySpin: 0.1,
        turbulence: 0.16,
        pulseBase: 0.22,
      };
    case 'idle':
    default:
      return {
        primaryHex: active ? 0x10b981 : 0x059669,
        secondaryHex: active ? 0x34d399 : 0x10b981,
        rimHex: active ? 0x6ee7b7 : 0x34d399,
        spinSpeed: active ? 0.9 : 0.48,
        galaxySpin: active ? 0.09 : 0.065,
        turbulence: active ? 0.12 : 0.08,
        pulseBase: active ? 0.16 : 0.08,
      };
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

// Pre-allocated math helpers outside render loop (zero GC)
const _dummy = new THREE.Object3D();
const _targetPrimary = new THREE.Color();
const _targetSecondary = new THREE.Color();
const _targetRim = new THREE.Color();
const _currentPrimary = new THREE.Color(0x10b981);
const _currentSecondary = new THREE.Color(0x34d399);
const _currentRim = new THREE.Color(0x6ee7b7);
const _barColor = new THREE.Color();
const _projVec = new THREE.Vector3();
const _beaconWorldPos = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3(0, 4.4, 11.2);
const _targetLookAt = new THREE.Vector3(0, 0, 0);

export function GalaxyCommandScene({
  agentState,
  audioLevel,
  isLiveConnected,
  isConnecting,
  demoListening,
  activeMenu,
  urgentCaseCount,
  bioStockCount,
  onSelectMenu,
  onCoreClick,
}: GalaxyCommandSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [beacons, setBeacons] = useState<ProjectedBeacon[]>([]);
  const [hoveredTarget, setHoveredTarget] = useState<string | null>(null);

  const propsRef = useRef({
    agentState,
    audioLevel,
    isLiveConnected,
    isConnecting,
    demoListening,
    activeMenu,
    onSelectMenu,
    onCoreClick,
  });
  propsRef.current = {
    agentState,
    audioLevel,
    isLiveConnected,
    isConnecting,
    demoListening,
    activeMenu,
    onSelectMenu,
    onCoreClick,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setClearColor(0x040b08, 1);

    const initW = Math.max(container.clientWidth, window.innerWidth, 320);
    const initH = Math.max(container.clientHeight, window.innerHeight, 320);
    renderer.setSize(initW, initH);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    // Scene, camera, horizon fog, studio reflections
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040b08);
    scene.fog = new THREE.FogExp2(0x040b08, 0.022);

    const camera = new THREE.PerspectiveCamera(46, initW / initH, 0.1, 160);
    camera.position.set(0, 4.45, 11.3);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 5.4;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.target.set(0, -0.45, 0);

    let userInteracting = false;
    let manualOrbitOverrideUntil = 0;
    controls.addEventListener('start', () => {
      userInteracting = true;
      manualOrbitOverrideUntil = performance.now() + 7000;
    });
    controls.addEventListener('end', () => {
      userInteracting = false;
    });

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // 3-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0x86efac, 0x052e16, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.5);
    keyLight.position.set(7, 9, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x34d399, 1.8);
    rimLight.position.set(-7, 4, -7);
    scene.add(rimLight);

    const corePointLight = new THREE.PointLight(0x34d399, 4.2, 24, 1.4);
    corePointLight.position.set(0, 0, 0);
    scene.add(corePointLight);

    const disposables: Array<{ dispose: () => void }> = [];

    // =========================================================================
    // 1. ROTATING 3D SPIRAL GALAXY (8,500 Luminous Stars + Nebula Dust)
    // =========================================================================
    const galaxyGroup = new THREE.Group();
    galaxyGroup.rotation.z = 0.09;
    scene.add(galaxyGroup);

    const starCount = 8500;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starRandoms = new Float32Array(starCount);

    const branches = 4;
    const maxRadius = 15.5;
    const colorCore = new THREE.Color(0xfef08a); // Warm golden core
    const colorInner = new THREE.Color(0x34d399); // Bright emerald
    const colorMid = new THREE.Color(0x2dd4bf); // Luminous teal
    const colorOuter = new THREE.Color(0x065f46); // Deep forest edge
    const tempStarCol = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const t = Math.pow(Math.random(), 1.55);
      const radius = 1.65 + t * maxRadius;
      const branchAngle = ((i % branches) / branches) * Math.PI * 2;
      const spinAngle = radius * 0.62;

      const spread = 0.24 + t * 1.45;
      const randX = (Math.random() - 0.5) * (Math.random() - 0.5) * spread * 3.8;
      const randY = (Math.random() - 0.5) * (Math.random() - 0.5) * (0.45 + t * 1.15);
      const randZ = (Math.random() - 0.5) * (Math.random() - 0.5) * spread * 3.8;

      starPositions[i3] = Math.cos(branchAngle + spinAngle) * radius + randX;
      starPositions[i3 + 1] = randY;
      starPositions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius + randZ;

      if (t < 0.22) {
        tempStarCol.copy(colorCore).lerp(colorInner, t / 0.22);
      } else if (t < 0.6) {
        tempStarCol.copy(colorInner).lerp(colorMid, (t - 0.22) / 0.38);
      } else {
        tempStarCol.copy(colorMid).lerp(colorOuter, (t - 0.6) / 0.4);
      }

      starColors[i3] = tempStarCol.r;
      starColors[i3 + 1] = tempStarCol.g;
      starColors[i3 + 2] = tempStarCol.b;

      starSizes[i] = 0.75 + Math.random() * 2.4 * (1 - t * 0.45);
      starRandoms[i] = Math.random() * Math.PI * 2;
    }

    const galaxyGeo = new THREE.BufferGeometry();
    galaxyGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    galaxyGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    galaxyGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    galaxyGeo.setAttribute('aPhase', new THREE.BufferAttribute(starRandoms, 1));
    disposables.push(galaxyGeo);

    const galaxyUniforms = {
      uTime: { value: 0 },
      uAudio: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uTint: { value: _currentRim.clone() },
    };

    const galaxyMat = new THREE.ShaderMaterial({
      uniforms: galaxyUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uAudio;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          vColor = color;
          vec3 p = position;
          float dist = length(p.xz);
          // Subtle acoustic wave ripple radiating outward through the spiral arms
          float ripple = sin(dist * 1.4 - uTime * 3.2 + aPhase) * (0.04 + uAudio * 0.28);
          p.y += ripple;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vTwinkle = 0.72 + 0.28 * sin(uTime * 2.2 + aPhase * 3.0);
          float pointSize = aSize * (22.0 + uAudio * 14.0) * uPixelRatio / max(1.0, -mvPosition.z);
          gl_PointSize = clamp(pointSize, 1.2, 24.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uTint;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float strength = pow(1.0 - d * 2.0, 2.3);
          vec3 col = mix(vColor, uTint, 0.16);
          gl_FragColor = vec4(col * (1.15 * vTwinkle), strength * 0.92);
        }
      `,
    });
    disposables.push(galaxyMat);
    const galaxyPoints = new THREE.Points(galaxyGeo, galaxyMat);
    galaxyGroup.add(galaxyPoints);

    // Distant Deep-Space Background Stars (1,600 ambient field stars)
    const bgCount = 1600;
    const bgPositions = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i++) {
      const r = 24 + Math.random() * 48;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      bgPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      bgPositions[i * 3 + 1] = r * Math.cos(phi);
      bgPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPositions, 3));
    disposables.push(bgGeo);
    const bgMat = new THREE.PointsMaterial({
      color: 0xa7f3d0,
      size: 0.11,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    disposables.push(bgMat);
    const bgStars = new THREE.Points(bgGeo, bgMat);
    scene.add(bgStars);

    // Subtle Equatorial Astrolabe Reference Grid inside the Galaxy Plane
    const orbitGuidesGroup = new THREE.Group();
    galaxyGroup.add(orbitGuidesGroup);
    const guideRadii = [3.2, 5.1, 7.6, 10.6];
    const guideMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    disposables.push(guideMat);
    for (const r of guideRadii) {
      const pts: THREE.Vector3[] = [];
      const segs = 96;
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      disposables.push(g);
      orbitGuidesGroup.add(new THREE.Line(g, guideMat));
    }

    // =========================================================================
    // 2. CENTRAL JARVIS HOLOGRAPHIC VOICE CORE (Composite Multi-Part Assembly)
    // =========================================================================
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    // Part A: Inner Fresnel Neural Plasma Core
    const coreGeo = new THREE.IcosahedronGeometry(0.95, 5);
    disposables.push(coreGeo);
    const coreUniforms = {
      uTime: { value: 0 },
      uAudio: { value: 0.1 },
      uTurbulence: { value: 0.1 },
      uPrimary: { value: _currentPrimary.clone() },
      uSecondary: { value: _currentSecondary.clone() },
      uRim: { value: _currentRim.clone() },
    };
    const coreMat = new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      transparent: true,
      depthWrite: true,
      vertexShader: `
        uniform float uTime;
        uniform float uAudio;
        uniform float uTurbulence;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vDisp;

        void main() {
          vec3 p = position;
          float wave1 = sin(p.x * 4.5 + uTime * 2.2) * cos(p.y * 4.5 - uTime * 1.7);
          float wave2 = sin(p.z * 5.2 + uTime * 2.9) * cos((p.x + p.y) * 3.1 + uTime);
          float disp = (wave1 * 0.55 + wave2 * 0.45) * (uTurbulence + uAudio * 0.44);
          vDisp = disp;
          vec3 displaced = p + normal * disp;
          vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = worldPosition.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uPrimary;
        uniform vec3 uSecondary;
        uniform vec3 uRim;
        uniform float uTime;
        uniform float uAudio;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vDisp;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float ndotv = clamp(dot(normalize(vNormal), viewDir), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.3);
          float scan = 0.88 + 0.12 * sin(vWorldPos.y * 26.0 - uTime * 5.0);
          float energy = smoothstep(-0.18, 0.25, vDisp);
          vec3 baseCol = mix(uPrimary * 0.3, uSecondary * 1.0, energy);
          vec3 col = baseCol + uRim * fresnel * (1.35 + uAudio * 0.95);
          col *= scan;
          float alpha = clamp(0.74 + fresnel * 0.26, 0.0, 1.0);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    disposables.push(coreMat);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreGroup.add(coreMesh);

    // Part B: Geodesic Wireframe Cage
    const latticeBase = new THREE.IcosahedronGeometry(1.24, 2);
    const latticeEdges = new THREE.WireframeGeometry(latticeBase);
    latticeBase.dispose();
    disposables.push(latticeEdges);
    const latticeMat = new THREE.LineBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(latticeMat);
    const latticeMesh = new THREE.LineSegments(latticeEdges, latticeMat);
    coreGroup.add(latticeMesh);

    // Part C: Brushed-Titanium Equatorial Gimbal Ring
    const gimbal1 = new THREE.Group();
    const ring1Geo = new THREE.TorusGeometry(1.58, 0.032, 16, 120);
    disposables.push(ring1Geo);
    const metallicRingMat = new THREE.MeshPhysicalMaterial({
      color: 0x134e4a,
      emissive: 0x065f46,
      emissiveIntensity: 0.5,
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    });
    disposables.push(metallicRingMat);
    gimbal1.add(new THREE.Mesh(ring1Geo, metallicRingMat));
    coreGroup.add(gimbal1);

    // Part D: Mid Meridian Ring with 48 Instanced Ticks
    const gimbal2 = new THREE.Group();
    const ring2Geo = new THREE.TorusGeometry(1.94, 0.018, 12, 128);
    disposables.push(ring2Geo);
    const ring2Mat = new THREE.MeshPhysicalMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
      metalness: 0.82,
      roughness: 0.34,
    });
    disposables.push(ring2Mat);
    gimbal2.add(new THREE.Mesh(ring2Geo, ring2Mat));

    const tickCount = 48;
    const tickGeo = new THREE.BoxGeometry(0.018, 0.1, 0.018);
    disposables.push(tickGeo);
    const tickMat = new THREE.MeshStandardMaterial({
      color: 0xa7f3d0,
      emissive: 0x34d399,
      emissiveIntensity: 0.8,
      metalness: 0.5,
      roughness: 0.3,
    });
    disposables.push(tickMat);
    const ticksMesh = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 6 === 0;
      _dummy.position.set(Math.cos(a) * 1.94, Math.sin(a) * 1.94, 0);
      _dummy.rotation.set(0, 0, a + Math.PI / 2);
      _dummy.scale.set(major ? 1.55 : 0.85, major ? 1.8 : 0.8, 1);
      _dummy.updateMatrix();
      ticksMesh.setMatrixAt(i, _dummy.matrix);
    }
    ticksMesh.instanceMatrix.needsUpdate = true;
    ticksMesh.computeBoundingSphere();
    gimbal2.add(ticksMesh);
    coreGroup.add(gimbal2);

    // Part E: Outer Segmented Reticle Arcs
    const gimbal3 = new THREE.Group();
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(arcMat);
    for (const seg of [
      { start: 0.15, len: 1.25 },
      { start: 2.25, len: 1.35 },
      { start: 4.35, len: 1.15 },
    ]) {
      const arcGeo = new THREE.RingGeometry(2.18, 2.26, 40, 1, seg.start, seg.len);
      disposables.push(arcGeo);
      gimbal3.add(new THREE.Mesh(arcGeo, arcMat));
    }
    coreGroup.add(gimbal3);

    // Part F: Audio-Reactive 64-Bar Equatorial Spectrum Halo
    const spectrumGroup = new THREE.Group();
    const barCount = 64;
    const barGeo = new THREE.BoxGeometry(0.03, 0.28, 0.03);
    disposables.push(barGeo);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x34d399,
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.32,
      transparent: true,
      opacity: 0.92,
    });
    disposables.push(barMat);
    const spectrumMesh = new THREE.InstancedMesh(barGeo, barMat, barCount);
    spectrumMesh.frustumCulled = false;
    spectrumMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(barCount * 3),
      3,
    );
    spectrumGroup.add(spectrumMesh);
    spectrumGroup.rotation.x = Math.PI * 0.42;
    coreGroup.add(spectrumGroup);

    // Clickable proxy sphere for central JARVIS Core (layer 1)
    const coreHitGeo = new THREE.SphereGeometry(1.55, 16, 16);
    const coreHitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(coreHitGeo, coreHitMat);
    const coreHitMesh = new THREE.Mesh(coreHitGeo, coreHitMat);
    coreHitMesh.layers.set(1);
    coreHitMesh.userData = { targetType: 'core', label: 'VaaniOps Core' };
    coreGroup.add(coreHitMesh);

    // =========================================================================
    // 3. ORBITING 3D CONSTELLATION MENU BEACONS (Clickable + Speech-Linked)
    // =========================================================================
    const clickableProxies: THREE.Object3D[] = [coreHitMesh];
    const beaconRefs: Array<{
      id: Exclude<GalaxyMenuId, 'none'>;
      label: string;
      group: THREE.Group;
      crystal: THREE.Mesh;
      halo: THREE.Mesh;
      mat: THREE.MeshPhysicalMaterial;
      orbitAngle: number;
      orbitRadius: number;
      yOffset: number;
    }> = [];

    const crystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    const beaconHaloGeo = new THREE.TorusGeometry(0.42, 0.022, 12, 48);
    const beaconHitGeo = new THREE.SphereGeometry(0.65, 12, 12);
    const beaconHitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(crystalGeo, beaconHaloGeo, beaconHitGeo, beaconHitMat);

    GALAXY_MENUS.forEach((menu, idx) => {
      const group = new THREE.Group();
      const mat = new THREE.MeshPhysicalMaterial({
        color: menu.accentHex,
        emissive: menu.accentHex,
        emissiveIntensity: 0.75,
        metalness: 0.45,
        roughness: 0.2,
        clearcoat: 0.9,
      });
      disposables.push(mat);

      const crystal = new THREE.Mesh(crystalGeo, mat);
      const haloMat = new THREE.MeshBasicMaterial({
        color: menu.accentHex,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(haloMat);
      const halo = new THREE.Mesh(beaconHaloGeo, haloMat);
      halo.rotation.x = Math.PI * 0.45;

      const hitMesh = new THREE.Mesh(beaconHitGeo, beaconHitMat);
      hitMesh.layers.set(1);
      hitMesh.userData = { targetType: 'menu', menuId: menu.id, label: menu.label };
      clickableProxies.push(hitMesh);

      group.add(crystal, halo, hitMesh);
      galaxyGroup.add(group);

      beaconRefs.push({
        id: menu.id,
        label: menu.shortLabel,
        group,
        crystal,
        halo,
        mat,
        orbitAngle: menu.orbitAngle,
        orbitRadius: menu.orbitRadius,
        yOffset: Math.sin(idx * 1.35) * 0.55,
      });
    });

    // Dynamic 3D Energy Beam connecting Core to Active Speech-Triggered Beacon
    const beamPositions = new Float32Array(6);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPositions, 3));
    disposables.push(beamGeo);
    const beamMat = new THREE.LineBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(beamMat);
    const beamLine = new THREE.Line(beamGeo, beamMat);
    beamLine.visible = false;
    scene.add(beamLine);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting Setup (layer 1 only + throttled pointermove)
    _raycaster.layers.set(1);
    let lastRaycastMs = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 50) return;
      lastRaycastMs = now;
      updatePointer(e.clientX, e.clientY);
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(clickableProxies, false);
      if (hits.length > 0) {
        canvas.style.cursor = 'pointer';
        const data = hits[0].object.userData as { label?: string };
        setHoveredTarget(data.label ?? null);
      } else {
        canvas.style.cursor = 'grab';
        setHoveredTarget(null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) return; // Dragged orbit, not a click
      updatePointer(e.clientX, e.clientY);
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(clickableProxies, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData as {
          targetType?: string;
          menuId?: GalaxyMenuId;
        };
        if (data.targetType === 'core') {
          propsRef.current.onCoreClick();
        } else if (data.targetType === 'menu' && data.menuId) {
          propsRef.current.onSelectMenu(data.menuId);
        }
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    // ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 200);
      const h = Math.max(entry.contentRect.height, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const onContextLost = (e: Event) => e.preventDefault();
    const onContextRestored = () => {
      renderer.setSize(
        Math.max(container.clientWidth, 200),
        Math.max(container.clientHeight, 200),
      );
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    // Animation loop with software-WebGL afterDraw pacing
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let lastBeaconPushMs = 0;
    let elapsed = 0;
    let smoothAudio = 0;
    let smoothSpin = 0.6;
    let smoothGalaxySpin = 0.07;
    let smoothTurb = 0.08;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const motionMult = prefersReducedMotion ? 0.16 : 1.0;
      elapsed += dt * motionMult;

      const current = propsRef.current;
      const active =
        current.isLiveConnected ||
        current.isConnecting ||
        current.demoListening ||
        current.agentState !== 'idle';
      const profile = getStateProfile(current.agentState, active);

      // Smoothly damp colors and energy
      const colorAlpha = 1 - Math.exp(-5.0 * dt);
      _targetPrimary.setHex(profile.primaryHex);
      _targetSecondary.setHex(profile.secondaryHex);
      _targetRim.setHex(profile.rimHex);
      _currentPrimary.lerp(_targetPrimary, colorAlpha);
      _currentSecondary.lerp(_targetSecondary, colorAlpha);
      _currentRim.lerp(_targetRim, colorAlpha);

      const targetAudio = Math.max(profile.pulseBase, current.audioLevel * 1.4);
      smoothAudio = THREE.MathUtils.damp(smoothAudio, targetAudio, 9, dt);
      smoothSpin = THREE.MathUtils.damp(smoothSpin, profile.spinSpeed, 4.5, dt);
      smoothGalaxySpin = THREE.MathUtils.damp(smoothGalaxySpin, profile.galaxySpin, 3.5, dt);
      smoothTurb = THREE.MathUtils.damp(smoothTurb, profile.turbulence, 5.0, dt);

      // Rotate the entire spiral galaxy smoothly
      galaxyGroup.rotation.y += dt * smoothGalaxySpin * motionMult;
      bgStars.rotation.y -= dt * 0.008 * motionMult;

      // Update shaders & lighting
      galaxyUniforms.uTime.value = elapsed;
      galaxyUniforms.uAudio.value = smoothAudio;
      galaxyUniforms.uTint.value.copy(_currentRim);

      coreUniforms.uTime.value = elapsed;
      coreUniforms.uAudio.value = smoothAudio;
      coreUniforms.uTurbulence.value = smoothTurb;
      coreUniforms.uPrimary.value.copy(_currentPrimary);
      coreUniforms.uSecondary.value.copy(_currentSecondary);
      coreUniforms.uRim.value.copy(_currentRim);

      corePointLight.color.copy(_currentRim);
      corePointLight.intensity = 3.5 + smoothAudio * 3.4;
      rimLight.color.copy(_currentRim);
      latticeMat.color.copy(_currentRim);
      latticeMat.opacity = 0.28 + smoothAudio * 0.44;
      ring2Mat.emissive.copy(_currentPrimary);
      tickMat.emissive.copy(_currentRim);
      arcMat.color.copy(_currentRim);
      barMat.emissive.copy(_currentPrimary);

      // Core & gimbal kinematics
      coreMesh.scale.setScalar(1 + smoothAudio * 0.14);
      coreMesh.rotation.y += dt * 0.35 * smoothSpin * motionMult;
      coreMesh.rotation.x += dt * 0.14 * smoothSpin * motionMult;

      latticeMesh.scale.setScalar(1 + smoothAudio * 0.22);
      latticeMesh.rotation.y -= dt * 0.28 * smoothSpin * motionMult;

      gimbal1.rotation.x = Math.sin(elapsed * 0.52) * 0.52 + 0.4;
      gimbal1.rotation.y += dt * 0.55 * smoothSpin * motionMult;

      gimbal2.rotation.x = Math.cos(elapsed * 0.4) * 0.68 - 0.32;
      gimbal2.rotation.z -= dt * 0.42 * smoothSpin * motionMult;

      gimbal3.rotation.y = Math.sin(elapsed * 0.3) * 0.42;
      gimbal3.rotation.z += dt * 0.65 * smoothSpin * motionMult;
      gimbal3.scale.setScalar(1 + smoothAudio * 0.08);

      // Radial audio spectrum bars
      spectrumGroup.rotation.z += dt * 0.24 * smoothSpin * motionMult;
      for (let i = 0; i < barCount; i++) {
        const angle = (i / barCount) * Math.PI * 2;
        const harmonic =
          0.5 +
          0.5 *
            Math.sin(angle * 6 + elapsed * 4.4) *
            Math.cos(angle * 3 - elapsed * 2.5);
        const h = 0.45 + harmonic * (0.55 + smoothAudio * 3.0);
        const radius = 2.56 + h * 0.06;
        _dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
        _dummy.rotation.set(0, 0, angle - Math.PI / 2);
        _dummy.scale.set(1, h, 1);
        _dummy.updateMatrix();
        spectrumMesh.setMatrixAt(i, _dummy.matrix);

        _barColor.copy(_currentPrimary).lerp(_currentSecondary, harmonic);
        spectrumMesh.setColorAt(i, _barColor);
      }
      spectrumMesh.instanceMatrix.needsUpdate = true;
      if (spectrumMesh.instanceColor) {
        spectrumMesh.instanceColor.needsUpdate = true;
      }

      // Position orbiting menu beacons & update energy beam to active menu
      let activeBeaconFound = false;
      for (let i = 0; i < beaconRefs.length; i++) {
        const b = beaconRefs[i];
        const isSelected = current.activeMenu === b.id;
        const orbitA = b.orbitAngle + elapsed * 0.08 * motionMult;
        const bx = Math.cos(orbitA) * b.orbitRadius;
        const bz = Math.sin(orbitA) * b.orbitRadius;
        const by = b.yOffset + Math.sin(elapsed * 1.1 + i) * 0.16;

        b.group.position.set(bx, by, bz);
        b.crystal.rotation.y += dt * (isSelected ? 2.4 : 0.9) * motionMult;
        b.crystal.rotation.x += dt * 0.5 * motionMult;
        b.halo.rotation.z -= dt * (isSelected ? 1.8 : 0.65) * motionMult;

        const targetScale = isSelected ? 1.55 : 1.0;
        const curScale = THREE.MathUtils.damp(b.group.scale.x, targetScale, 6, dt);
        b.group.scale.setScalar(curScale);
        b.mat.emissiveIntensity = isSelected ? 1.8 : 0.72;

        if (isSelected) {
          b.group.getWorldPosition(_beaconWorldPos);
          const posAttr = beamGeo.attributes.position as THREE.BufferAttribute;
          posAttr.setXYZ(0, 0, 0, 0);
          posAttr.setXYZ(1, _beaconWorldPos.x, _beaconWorldPos.y, _beaconWorldPos.z);
          posAttr.needsUpdate = true;
          beamMat.color.copy(_currentRim);
          beamLine.visible = true;
          activeBeaconFound = true;
        }
      }
      if (!activeBeaconFound) {
        beamLine.visible = false;
      }

      // Keep the 3D rotating galaxy continuously centered and undisturbed whether a menu is open or closed
      if (!userInteracting && now > manualOrbitOverrideUntil) {
        _targetCamPos.set(
          Math.sin(elapsed * 0.12) * 0.85,
          4.45 + Math.cos(elapsed * 0.1) * 0.22,
          11.3,
        );
        _targetLookAt.set(0, -0.45, 0);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 2.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 2.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 2.2, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 2.4, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 2.4, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 2.4, dt);
      }

      controls.update();
      renderer.render(scene, camera);

      // Update projected 2D coordinates for orbiting 3D constellation labels (~18fps to stay featherlight)
      if (now - lastBeaconPushMs > 55) {
        lastBeaconPushMs = now;
        const w = container?.clientWidth || window.innerWidth;
        const h = container?.clientHeight || window.innerHeight;
        const projected: ProjectedBeacon[] = beaconRefs.map((b) => {
          b.group.getWorldPosition(_projVec);
          _projVec.y += 0.45;
          _projVec.project(camera);
          const inFront = _projVec.z < 1 && _projVec.z > -1;
          return {
            id: b.id,
            label: b.label,
            x: ((_projVec.x + 1) / 2) * w,
            y: ((-_projVec.y + 1) / 2) * h,
            visible: inFront,
          };
        });
        setBeacons(projected);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      for (const d of disposables) {
        d.dispose();
      }
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#040B08]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="VaaniOps 3D Rotating Galaxy Command Interface"
      />

      {/* Graceful fallback if WebGL is unavailable */}
      {!webglReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#040B08] text-emerald-100/70 text-sm">
          WebGL 3D Galaxy unavailable — use the command dock below to operate VaaniOps.
        </div>
      )}

      {/* Projected 3D Constellation Beacon Labels */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {beacons.map((b) => {
          if (!b.visible) return null;
          const isSelected = activeMenu === b.id;
          const badgeNote =
            b.id === 'cases' && urgentCaseCount > 0
              ? ` · ${urgentCaseCount} urgent`
              : b.id === 'inventory'
                ? ` · ${bioStockCount} kits`
                : '';
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onSelectMenu(b.id)}
              style={{
                transform: `translate3d(${b.x}px, ${b.y}px, 0) translate(-50%, -100%)`,
                opacity: isSelected ? 0.98 : 0.82,
              }}
              className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded-md border text-[11px] font-mono tracking-tight transition-opacity duration-200 whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'bg-[#071A11]/90 border-emerald-300/65 text-emerald-200'
                  : 'bg-[#040B08]/72 border-emerald-200/20 text-emerald-100/85 hover:border-emerald-300/50 hover:text-emerald-200'
              }`}
            >
              {b.label}
              {badgeNote}
            </button>
          );
        })}
      </div>

      {/* Subtle hover hint for 3D raycast targets */}
      {hoveredTarget && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 px-3 py-1 rounded-md bg-[#07150E]/92 border border-emerald-300/25 text-[11px] font-mono text-emerald-200">
          {hoveredTarget === 'VaaniOps Core'
            ? 'Click Core to toggle Gemini Live voice'
            : `Click to open ${hoveredTarget}`}
        </div>
      )}
    </div>
  );
}
