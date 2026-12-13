import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import type { LookItem } from '../data/lookbook';
import {
  createRealisticHumanLook,
  parseExternalHumanFile,
  type LoadedHumanModel,
} from './loadRealisticHuman';
import { getBackdropWordTexture, getStudioCycloramaTexture } from './proceduralTextures';

const EditorialStudioGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.08 },
    uGrain: { value: 0.008 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = max(tex.rgb, 0.0);

      // Rich photographic shadow depth + split-tone (crisp cool shadows, clean warm highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = pow(col, vec3(1.04));
      vec3 shadowTint = vec3(0.975, 0.99, 1.02);
      vec3 highlightTint = vec3(1.015, 1.004, 0.99);
      col *= mix(shadowTint, highlightTint, smoothstep(0.12, 0.86, luma));

      // Gentle tonal separation
      col = mix(col, col * (0.94 + 0.14 * smoothstep(0.0, 1.0, luma)), 0.28);

      // Subtle edge softening
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette;
      col *= clamp(vig, 0.9, 1.0);

      // Subtle medium-format grain
      float grain = (rand(vUv * 512.0 + fract(uTime)) - 0.5) * uGrain;
      col = max(col + grain, 0.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export interface HotspotScreenPosition {
  pieceId: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ImportedModelRequest {
  lookIndex: number;
  file: File;
  seq: number;
}

interface StudioStageProps {
  looks: LookItem[];
  activeIndex: number;
  isInspecting: boolean;
  focusedPieceId: string | null;
  importedModel?: ImportedModelRequest | null;
  onSelectLookIndex: (index: number) => void;
  onEnterInspect: (index: number) => void;
  onSelectPiece: (pieceId: string) => void;
  onHotspotsUpdate: (positions: HotspotScreenPosition[]) => void;
  onImportStatus?: (message: string) => void;
}

const _projVec = new THREE.Vector3();

function shortestCircularOffset(index: number, center: number, total: number): number {
  let diff = (index - center) % total;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

export function StudioStage({
  looks,
  activeIndex,
  isInspecting,
  focusedPieceId,
  importedModel,
  onSelectLookIndex,
  onEnterInspect,
  onSelectPiece,
  onHotspotsUpdate,
  onImportStatus,
}: StudioStageProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  const propsRef = useRef({
    activeIndex,
    isInspecting,
    focusedPieceId,
    onSelectLookIndex,
    onEnterInspect,
    onSelectPiece,
    onHotspotsUpdate,
    onImportStatus,
  });
  propsRef.current = {
    activeIndex,
    isInspecting,
    focusedPieceId,
    onSelectLookIndex,
    onEnterInspect,
    onSelectPiece,
    onHotspotsUpdate,
    onImportStatus,
  };

  const animStateRef = useRef({
    carouselPos: activeIndex,
    inspectBlend: 0,
    camX: 0,
    camY: 1.02,
    camZ: 4.55,
    lookAtX: 0,
    lookAtY: 0.96,
    lookAtZ: 0,
    fov: 35,
    inspectYaw: 0,
    wordOpacity: 0.85,
  });

  const sceneRefs = useRef<{
    builtModels: LoadedHumanModel[];
    wordMesh: THREE.Mesh | null;
    wordMat: THREE.MeshBasicMaterial | null;
    camera: THREE.PerspectiveCamera | null;
  }>({
    builtModels: [],
    wordMesh: null,
    wordMat: null,
    camera: null,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dae5f5');
    scene.fog = new THREE.Fog('#dfe4ec', 9, 26);

    const camera = new THREE.PerspectiveCamera(
      35,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(0, 1.02, 4.55);
    sceneRefs.current.camera = camera;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.46;
    pmremGenerator.dispose();

    // Balanced Editorial Studio Lighting Rig (2 shadow casters max)
    const hemi = new THREE.HemisphereLight('#e9f1ff', '#deccb4', 0.6);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff5e8', 1.32);
    keyLight.position.set(3.8, 6.4, 4.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    const d = 4.8;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.radius = 2.8;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.018;
    scene.add(keyLight);

    // Sculpted editorial SpotLight illuminating the active center hero figure
    const heroSpot = new THREE.SpotLight('#fffaf3', 4.8, 14, Math.PI / 4.4, 0.85, 1.5);
    heroSpot.position.set(-1.9, 3.9, 3.6);
    heroSpot.target.position.set(0, 1.05, 0);
    heroSpot.castShadow = !isSoftwareGl;
    heroSpot.shadow.mapSize.set(1024, 1024);
    heroSpot.shadow.camera.near = 1.0;
    heroSpot.shadow.camera.far = 11.0;
    heroSpot.shadow.bias = -0.0003;
    heroSpot.shadow.normalBias = 0.015;
    scene.add(heroSpot.target);
    scene.add(heroSpot);

    const fillLight = new THREE.DirectionalLight('#cfe1ff', 0.52);
    fillLight.position.set(-4.6, 3.1, 3.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#eef4ff', 0.88);
    rimLight.position.set(-0.3, 4.1, -4.6);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const overheadSilk = new THREE.RectAreaLight('#fffdf9', 0.85, 7.0, 2.8);
      overheadSilk.position.set(0, 4.3, 1.8);
      overheadSilk.lookAt(0, 1.0, 0);
      scene.add(overheadSilk);

      // Subtle warm cyclorama floor bounce illuminating trousers & underside shadows
      const floorBounce = new THREE.RectAreaLight('#efe0cb', 0.28, 5.5, 1.4);
      floorBounce.position.set(0, 0.08, 2.2);
      floorBounce.lookAt(0, 1.2, 0);
      scene.add(floorBounce);
    }

    // Studio Cyclorama Backdrop + Floor
    const cycTex = getStudioCycloramaTexture();
    const cycMat = new THREE.MeshStandardMaterial({
      map: cycTex,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.08,
    });
    const cycGeo = new THREE.PlaneGeometry(36, 16, 1, 32);
    const posAttr = cycGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const v = (posAttr.getY(i) + 8) / 16;
      if (v < 0.45) {
        const t = v / 0.45;
        posAttr.setY(i, 0);
        posAttr.setZ(i, 5.5 - t * 8.2);
      } else if (v < 0.65) {
        const t = (v - 0.45) / 0.2;
        const a = t * (Math.PI / 2);
        posAttr.setY(i, (1 - Math.cos(a)) * 2.4);
        posAttr.setZ(i, -2.7 - Math.sin(a) * 2.4);
      } else {
        const t = (v - 0.65) / 0.35;
        posAttr.setY(i, 2.4 + t * 6.5);
        posAttr.setZ(i, -5.1);
      }
    }
    cycGeo.computeVertexNormals();
    const cycMesh = new THREE.Mesh(cycGeo, cycMat);
    cycMesh.receiveShadow = true;
    scene.add(cycMesh);

    // Giant 3D Studio Backdrop Wordmark
    const initialLook = looks[propsRef.current.activeIndex] || looks[0];
    const wordGeo = new THREE.PlaneGeometry(3.8, 1.42);
    const wordMat = new THREE.MeshBasicMaterial({
      map: getBackdropWordTexture(initialLook.wordmark, initialLook.wordmarkColor),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const wordMesh = new THREE.Mesh(wordGeo, wordMat);
    wordMesh.position.set(0, 1.06, -0.82);
    scene.add(wordMesh);
    sceneRefs.current.wordMesh = wordMesh;
    sceneRefs.current.wordMat = wordMat;

    // Load all 9 realistic GLB human models
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const builtModels = looks.map((look) => {
      const built = createRealisticHumanLook(look, maxAniso, !isSoftwareGl);
      scene.add(built.group);
      return built;
    });
    sceneRefs.current.builtModels = builtModels;

    // GPU Post-Processing Pipeline (MSAA HalfFloat target -> Editorial Grade -> ACES Output)
    let composer: EffectComposer | null = null;
    let renderTarget: THREE.WebGLRenderTarget | null = null;
    let gradePass: ShaderPass | null = null;

    if (!isSoftwareGl) {
      const initW = Math.max(1, container.clientWidth);
      const initH = Math.max(1, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio, 2);

      renderTarget = new THREE.WebGLRenderTarget(initW, initH, {
        type: THREE.HalfFloatType,
        samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      });
      composer = new EffectComposer(renderer, renderTarget);
      composer.setPixelRatio(dpr);
      composer.setSize(initW, initH);

      composer.addPass(new RenderPass(scene, camera));

      gradePass = new ShaderPass(EditorialStudioGradeShader);
      composer.addPass(gradePass);

      composer.addPass(new OutputPass());

      renderer.compile(scene, camera);
    }

    // Raycaster & Pointer Interactions
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastDragX = 0;
    let isDragging = false;
    let dragDistance = 0;
    let hoverNormX = 0;
    let hoverNormY = 0;
    let lastHoverCheck = 0;

    const canvas = renderer.domElement;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastDragX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      hoverNormX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      hoverNormY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;

      if (isDragging) {
        const dx = e.clientX - lastDragX;
        dragDistance += Math.abs(dx) + Math.abs(e.clientY - pointerDownY) * 0.1;
        lastDragX = e.clientX;

        if (propsRef.current.isInspecting) {
          animStateRef.current.inspectYaw += dx * 0.01;
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = builtModels
        .filter((b) => b.group.visible)
        .flatMap((b) => b.interactiveMeshes);
      const hits = raycaster.intersectObjects(targets, false);
      canvas.style.cursor = hits.length > 0 ? 'pointer' : isDragging ? 'grabbing' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }

      const totalDx = e.clientX - pointerDownX;
      const totalDy = e.clientY - pointerDownY;

      if (
        !propsRef.current.isInspecting &&
        Math.abs(totalDx) > 36 &&
        Math.abs(totalDx) > Math.abs(totalDy)
      ) {
        const step = totalDx < 0 ? 1 : -1;
        const nextIdx = (propsRef.current.activeIndex + step + looks.length) % looks.length;
        propsRef.current.onSelectLookIndex(nextIdx);
        return;
      }

      if (dragDistance < 8 && Math.abs(totalDx) < 8 && Math.abs(totalDy) < 8) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const targets = builtModels
          .filter((b) => b.group.visible)
          .flatMap((b) => b.interactiveMeshes);
        const hits = raycaster.intersectObjects(targets, false);

        if (hits.length > 0) {
          const hit = hits[0].object;
          const lookIdx = hit.userData.lookIndex as number;
          const pieceId = hit.userData.pieceId as string;

          if (!propsRef.current.isInspecting) {
            if (lookIdx === propsRef.current.activeIndex) {
              propsRef.current.onEnterInspect(lookIdx);
            } else {
              propsRef.current.onSelectLookIndex(lookIdx);
            }
          } else if (lookIdx === propsRef.current.activeIndex && pieceId) {
            propsRef.current.onSelectPiece(pieceId);
          }
        }
      }
    };

    let wheelCooldown = 0;
    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.isInspecting) return;
      const now = performance.now();
      if (now - wheelCooldown < 280) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) > 18) {
        wheelCooldown = now;
        const step = delta > 0 ? 1 : -1;
        const nextIdx = (propsRef.current.activeIndex + step + looks.length) % looks.length;
        propsRef.current.onSelectLookIndex(nextIdx);
      }
    };

    // Drag & Drop support for Renderpeople .glb / .fbx / .obj files
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = async (e: DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      try {
        const obj = await parseExternalHumanFile(file);
        const targetModel = builtModels[propsRef.current.activeIndex];
        if (targetModel) {
          targetModel.replaceWithExternalObject(obj);
          propsRef.current.onImportStatus?.(`Loaded ${file.name} onto active look`);
        }
      } catch (err) {
        propsRef.current.onImportStatus?.(
          err instanceof Error ? err.message : 'Unable to parse 3D model file'
        );
      }
    };

    const onContextLost = (e: Event) => e.preventDefault();

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('dragover', onDragOver);
    canvas.addEventListener('drop', onDrop);
    canvas.addEventListener('webglcontextlost', onContextLost);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    let smoothedHoverX = 0;
    let smoothedHoverY = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const totalLooks = looks.length;
    const spacing = 1.32;

    function updateScene(delta: number, elapsed: number) {
      const anim = animStateRef.current;
      const { activeIndex: curIdx, isInspecting: inspecting } = propsRef.current;

      smoothedHoverX = THREE.MathUtils.damp(smoothedHoverX, hoverNormX, 5, delta);
      smoothedHoverY = THREE.MathUtils.damp(smoothedHoverY, hoverNormY, 5, delta);

      if (Math.abs(camera.fov - anim.fov) > 0.02) {
        camera.fov = anim.fov;
        camera.updateProjectionMatrix();
      }

      const parallaxX = inspecting ? smoothedHoverX * 0.035 : smoothedHoverX * 0.14;
      const parallaxY = inspecting ? smoothedHoverY * -0.02 : smoothedHoverY * -0.04;

      camera.position.set(anim.camX + parallaxX, anim.camY + parallaxY, anim.camZ);
      camera.lookAt(anim.lookAtX, anim.lookAtY, anim.lookAtZ);

      for (let i = 0; i < totalLooks; i++) {
        const built = builtModels[i];
        const look = looks[i];
        const rel = shortestCircularOffset(i, anim.carouselPos, totalLooks);

        const spreadExtra = rel === 0 ? 0 : Math.sign(rel) * anim.inspectBlend * 3.8;
        const x = rel * spacing + spreadExtra;
        const z = -Math.abs(rel) * 0.24 + (Math.abs(rel) < 0.4 ? 0.22 * (1 - anim.inspectBlend) : 0);

        built.group.position.set(x, 0, z);

        const distFactor = Math.min(1, Math.abs(rel));
        const s = 1 - distFactor * 0.04;
        built.group.scale.setScalar(s);

        const isCenter = i === curIdx;
        const targetYaw = isCenter
          ? look.model.poseYaw + anim.inspectYaw * anim.inspectBlend
          : look.model.poseYaw - rel * 0.05;
        built.modelRoot.rotation.y = THREE.MathUtils.damp(
          built.modelRoot.rotation.y,
          targetYaw,
          8,
          delta
        );

        built.updateIdle(elapsed, i * 1.1);
        built.group.visible =
          Math.abs(rel) < 3.6 && (!inspecting || anim.inspectBlend < 0.95 || isCenter);
      }

      if (wordMesh && wordMat) {
        wordMat.opacity = anim.wordOpacity;
        wordMesh.position.x = 0;
        wordMesh.position.y = 1.06;
        wordMesh.position.z = -0.82;
      }

      if (inspecting && container) {
        const activeBuilt = builtModels[curIdx];
        const activeLook = looks[curIdx];
        if (activeBuilt && activeLook) {
          activeBuilt.group.updateMatrixWorld(true);
          const w = container.clientWidth;
          const h = container.clientHeight;
          const positions: HotspotScreenPosition[] = activeLook.pieces.map((piece) => {
            const anchor = activeBuilt.hotspotAnchors[piece.id];
            if (!anchor) return { pieceId: piece.id, x: 0, y: 0, visible: false };
            anchor.getWorldPosition(_projVec);
            _projVec.project(camera);
            const sx = ((_projVec.x + 1) / 2) * w;
            const sy = ((-_projVec.y + 1) / 2) * h;
            const inFront = _projVec.z < 1 && sx > 20 && sx < w * 0.56 && sy > 60 && sy < h - 40;
            return { pieceId: piece.id, x: sx, y: sy, visible: inFront };
          });
          propsRef.current.onHotspotsUpdate(positions);
        }
      }
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      updateScene(delta, elapsed);
      if (gradePass) {
        gradePass.uniforms.uTime.value = elapsed;
      }
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dragover', onDragOver);
      canvas.removeEventListener('drop', onDrop);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', handleResize);

      builtModels.forEach((b) => b.dispose());
      cycGeo.dispose();
      cycMat.dispose();
      wordGeo.dispose();
      wordMat.dispose();
      envTex.dispose();
      composer?.dispose();
      renderTarget?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [looks]);

  // Handle user-triggered Renderpeople / external 3D file import
  useEffect(() => {
    if (!importedModel) return;
    const target = sceneRefs.current.builtModels[importedModel.lookIndex];
    if (!target) return;

    parseExternalHumanFile(importedModel.file)
      .then((obj) => {
        target.replaceWithExternalObject(obj);
        propsRef.current.onImportStatus?.(`Loaded ${importedModel.file.name} onto active look`);
      })
      .catch((err) => {
        propsRef.current.onImportStatus?.(
          err instanceof Error ? err.message : 'Unable to load 3D model'
        );
      });
  }, [importedModel]);

  // GSAP Carousel Slide + Giant Wordmark Transition
  useEffect(() => {
    const anim = animStateRef.current;
    const total = looks.length;

    const currentMod = ((anim.carouselPos % total) + total) % total;
    let diff = activeIndex - currentMod;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    const targetCarouselPos = anim.carouselPos + diff;

    gsap.to(anim, {
      carouselPos: targetCarouselPos,
      duration: 0.78,
      ease: 'power3.out',
      overwrite: 'auto',
    });

    const { wordMat } = sceneRefs.current;
    const look = looks[activeIndex];
    if (wordMat && look) {
      gsap.to(anim, {
        wordOpacity: 0.15,
        duration: 0.18,
        ease: 'power1.out',
        onComplete: () => {
          wordMat.map = getBackdropWordTexture(look.wordmark, look.wordmarkColor);
          wordMat.needsUpdate = true;
          gsap.to(anim, {
            wordOpacity: 0.88,
            duration: 0.34,
            ease: 'power2.out',
          });
        },
      });
    }
  }, [activeIndex, looks]);

  // GSAP Camera Choreography for Inspect Mode & Garment Zoom
  useEffect(() => {
    const anim = animStateRef.current;
    const look = looks[activeIndex];
    if (!look) return;

    if (!isInspecting) {
      gsap.to(anim, {
        inspectBlend: 0,
        camX: 0,
        camY: 1.02,
        camZ: 4.55,
        lookAtX: 0,
        lookAtY: 0.96,
        lookAtZ: 0,
        fov: 35,
        inspectYaw: 0,
        duration: 0.85,
        ease: 'power3.inOut',
        overwrite: 'auto',
      });
      return;
    }

    const isDesktop = window.innerWidth >= 1024;
    const focusedPiece = look.pieces.find((p) => p.id === focusedPieceId);

    if (focusedPiece) {
      const f = focusedPiece.focusTarget;
      const paneOffset = isDesktop ? f.zOffset * 0.24 : 0;
      gsap.to(anim, {
        inspectBlend: 1,
        camX: f.xOffset + paneOffset,
        camY: f.y + 0.04,
        camZ: f.zOffset,
        lookAtX: f.xOffset + paneOffset,
        lookAtY: f.y,
        lookAtZ: 0,
        fov: f.fov,
        inspectYaw: f.yawOffset,
        duration: 0.82,
        ease: 'power3.inOut',
        overwrite: 'auto',
      });
    } else {
      const paneOffset = isDesktop ? 0.86 : 0;
      gsap.to(anim, {
        inspectBlend: 1,
        camX: paneOffset,
        camY: 1.02,
        camZ: 3.45,
        lookAtX: paneOffset,
        lookAtY: 0.96,
        lookAtZ: 0,
        fov: 34,
        inspectYaw: 0,
        duration: 0.85,
        ease: 'power3.inOut',
        overwrite: 'auto',
      });
    }
  }, [isInspecting, focusedPieceId, activeIndex, looks]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full select-none touch-pan-y"
      aria-label="Interactive 3D fashion lookbook runway floor"
    />
  );
}
