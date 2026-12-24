import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

interface BeautyTechSceneProps {
  className?: string;
}

// Module-scoped math helpers (zero allocations per frame)
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48
    );
    g.addColorStop(0, 'rgba(130, 14, 62, 0.2)');
    g.addColorStop(0.55, 'rgba(168, 13, 71, 0.06)');
    g.addColorStop(1, 'rgba(168, 13, 71, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const BeautyTechScene: React.FC<BeautyTechSceneProps> = ({className = ''}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 500;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'pointer';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    const onContextRestored = () => setFallback(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 40);
    camera.position.set(0, 0.18, 6.9);
    camera.lookAt(0, 0, 0);

    // Lightweight studio environment reflections (single PMREM generation at mount)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;
    envScene.dispose();
    pmrem.dispose();

    // Clean 3-point warm/cool studio rig (no shadow maps, no expensive area lights)
    scene.add(new THREE.HemisphereLight('#F7F5FF', '#F0DCE6', 0.95));

    const key = new THREE.DirectionalLight('#FFF5EC', 2.4);
    key.position.set(4.5, 5.5, 5);
    scene.add(key);

    const rim = new THREE.DirectionalLight('#FF5C98', 1.6);
    rim.position.set(-4, -1.8, -4.5);
    scene.add(rim);

    // Root pivot
    const root = new THREE.Group();
    scene.add(root);

    // 1. Signature Sculpted "Poli Mark" Liquid-Silk Mobius Wave Ring
    // Single smooth high-craft geometry, single-pass PBR (zero transmission overhead)
    const waveUniforms = {
      uTime: {value: 0},
      uPulse: {value: 0},
    };
    const ribbonGeo = new THREE.TorusGeometry(1.16, 0.24, 36, 128);
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: '#B81252',
      metalness: 0.62,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.72,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [180, 480],
    });
    ribbonMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waveUniforms.uTime;
      shader.uniforms.uPulse = waveUniforms.uPulse;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uPulse;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float ang = atan(position.y, position.x);
         float wave = sin(ang * 3.0 + uTime * 1.1) * 0.085
                    + cos(ang * 2.0 - uTime * 0.85) * 0.055;
         float ripple = sin(ang * 6.0 - uTime * 3.5) * uPulse * 0.09;
         transformed += normal * (wave + ripple);
         transformed.z += sin(ang * 3.0 - uTime * 0.9) * 0.16;`
      );
    };
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    root.add(ribbonMesh);

    // 2. Floating Satin Champagne-Gold Magnetic Core (tracks cursor smoothly)
    const coreGeo = new THREE.SphereGeometry(0.46, 40, 40);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: '#F2D5C8',
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    // 3. Single Precision Outer Halo Ring
    const haloGeo = new THREE.TorusGeometry(1.78, 0.011, 14, 112);
    const haloMat = new THREE.MeshStandardMaterial({
      color: '#340A20',
      metalness: 0.72,
      roughness: 0.42,
      transparent: true,
      opacity: 0.52,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.set(Math.PI * 0.36, -0.32, 0.18);
    root.add(haloMesh);

    // 4. InstancedMesh of 18 Glossy Micro-Pearls (1 single draw call)
    const PEARL_COUNT = 18;
    const pearlGeo = new THREE.SphereGeometry(0.052, 16, 16);
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      metalness: 0.25,
      roughness: 0.12,
      clearcoat: 1.0,
    });
    const pearls = new THREE.InstancedMesh(pearlGeo, pearlMat, PEARL_COUNT);
    pearls.frustumCulled = false;
    const tints = ['#FFFFFF', '#F7C6D9', '#E9C6B2'];
    for (let i = 0; i < PEARL_COUNT; i++) {
      _color.set(tints[i % tints.length]);
      pearls.setColorAt(i, _color);
    }
    if (pearls.instanceColor) pearls.instanceColor.needsUpdate = true;
    root.add(pearls);

    // 5. Soft Grounded Contact Shadow
    const shadowTex = createSoftShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.8, 3.8);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.92;
    scene.add(shadowPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Minimal tactile interaction: cursor lean + magnetic core + click ripple + gentle drag inertia
    const targetPtr = {x: 0, y: 0};
    const currPtr = {x: 0, y: 0};
    let pulseStrength = 0;
    let isDragging = false;
    let lastX = 0;
    let dragRotY = 0;
    let dragVelY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        targetPtr.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        targetPtr.y = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      }
      if (isDragging) {
        const dx = e.clientX - lastX;
        lastX = e.clientX;
        dragVelY = dx * 0.008;
        dragRotY += dragVelY;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      pulseStrength = 1.0; // "Make your mark" ripple impulse on tap/click
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    window.addEventListener('pointermove', onPointerMove, {passive: true});
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp, {passive: true});

    const onResize = () => {
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      camera.position.z = w < 460 ? 7.8 : 6.7;
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);
    onResize();

    const clock = new THREE.Clock();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    const updatePearls = (t: number, pulse: number) => {
      for (let i = 0; i < PEARL_COUNT; i++) {
        const angle = (i / PEARL_COUNT) * Math.PI * 2 + t * 0.28;
        const r = 1.78 + pulse * 0.14 * Math.sin(angle * 3 - t * 4);
        _vec3.set(
          Math.cos(angle) * r,
          Math.sin(angle) * r * 0.42 + Math.sin(t * 1.1 + i) * 0.16,
          Math.sin(angle) * r * 0.9
        );
        _euler.set(0, 0, 0);
        _quat.setFromEuler(_euler);
        const s = 0.72 + (i % 3) * 0.22 + pulse * 0.18;
        _scale.setScalar(s);
        _mat4.compose(_vec3, _quat, _scale);
        pearls.setMatrixAt(i, _mat4);
      }
      pearls.instanceMatrix.needsUpdate = true;
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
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
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const step = (delta: number) => {
      const dt = Math.min(delta, 0.05);
      if (!prefersReducedMotion) elapsed += dt;

      // Damped pointer lean + inertia
      currPtr.x = THREE.MathUtils.damp(currPtr.x, targetPtr.x, 4.2, dt);
      currPtr.y = THREE.MathUtils.damp(currPtr.y, targetPtr.y, 4.2, dt);
      pulseStrength = THREE.MathUtils.damp(pulseStrength, 0, 2.8, dt);

      if (!isDragging) {
        dragVelY *= Math.exp(-4.5 * dt);
        dragRotY += dragVelY;
      }

      waveUniforms.uTime.value = elapsed;
      waveUniforms.uPulse.value = pulseStrength;

      // Root breathing + cursor lean
      root.position.y = Math.sin(elapsed * 0.9) * 0.08;
      root.rotation.y = currPtr.x * 0.3 + dragRotY;
      root.rotation.x = currPtr.y * 0.2;

      // Silk ribbon graceful tumble
      ribbonMesh.rotation.y = elapsed * 0.24;
      ribbonMesh.rotation.x = Math.PI * 0.14 + Math.sin(elapsed * 0.45) * 0.18;

      // Magnetic core drifts toward pointer and swells gently on click ripple
      coreMesh.position.x = THREE.MathUtils.damp(coreMesh.position.x, currPtr.x * 0.32, 5.2, dt);
      coreMesh.position.y = THREE.MathUtils.damp(coreMesh.position.y, -currPtr.y * 0.26, 5.2, dt);
      coreMesh.scale.setScalar(1 + pulseStrength * 0.14);

      haloMesh.rotation.z = elapsed * 0.12;
      haloMesh.scale.setScalar(1 + pulseStrength * 0.05);

      const shadowScale = 1 - root.position.y * 0.28;
      shadowPlane.scale.set(shadowScale, shadowScale, 1);

      updatePearls(elapsed, pulseStrength);
    };

    step(0.016);
    renderer.render(scene, camera);

    const tick = () => {
      if (disposed) return;
      step(clock.getDelta());
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      ribbonGeo.dispose();
      ribbonMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      pearlGeo.dispose();
      pearlMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div
        className={`relative flex items-center justify-center ${className}`}
        aria-hidden="true"
      >
        <div className="h-64 w-64 rounded-full bg-[radial-gradient(circle_at_30%_30%,#F9DCE7_0%,#B81252_62%,#3A061C_100%)] shadow-[0_32px_70px_-24px_rgba(168,13,71,0.42)]" />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full select-none touch-none ${className}`}
      aria-label="Interactive 3D Poli mark sculpture"
    />
  );
};
