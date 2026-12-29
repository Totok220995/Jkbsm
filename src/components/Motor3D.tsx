import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const Motor3D: React.FC<{ isCharging: boolean }> = ({ isCharging }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const chargingRef = useRef(isCharging);
  chargingRef.current = isCharging;
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setGagal(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    room.dispose();
    pmrem.dispose();
    const sun = new THREE.DirectionalLight('#ffffff', 1.5);
    sun.position.set(2, 5, 4);
    scene.add(sun);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minPolarAngle = Math.PI * 0.3;
    controls.maxPolarAngle = Math.PI * 0.5;
    const render = () => renderer.render(scene, camera);
    controls.addEventListener('change', render);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const jarak = Math.max(2.05 / camera.aspect, 1.25) / t + 0.6;
      controls.target.set(0, 1.1, 0);
      camera.position.set(jarak * 0.45, 1.1 + jarak * 0.2, jarak * 0.87);
      controls.update();
      render();
    };

    let baterai: THREE.MeshStandardMaterial | undefined;
    let dibuang = false;
    new GLTFLoader().load(
      `${import.meta.env.BASE_URL}models/motor.glb`,
      (gltf) => {
        if (dibuang) return;
        gltf.scene.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (m?.name === 'baterai') baterai = m;
        });
        scene.add(gltf.scene);
        render();
      },
      undefined,
      () => setGagal(true),
    );

    // Denyut baterai hanya digambar saat charging, agar hemat daya
    let terakhirCharging = false;
    const timer = window.setInterval(() => {
      if (!baterai || document.hidden) return;
      const charging = chargingRef.current;
      if (!charging && !terakhirCharging) return;
      terakhirCharging = charging;
      baterai.emissiveIntensity = charging ? 1.4 + Math.sin(performance.now() / 250) * 1.2 : 0.6;
      render();
    }, 50);

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    return () => {
      dibuang = true;
      window.clearInterval(timer);
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      env.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="relative z-10">
      <div ref={hostRef} className="h-52 w-full touch-none" />
      <p className="px-4 text-center text-[10px] text-slate-400">
        {gagal
          ? 'Tampilan 3D tidak bisa dimuat di perangkat ini.'
          : `Ilustrasi 3D · geser untuk memutar${isCharging ? ' · sedang charging' : ''}`}
      </p>
    </div>
  );
};
