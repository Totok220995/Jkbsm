import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HealthAnalysis, JkBmsTelemetry } from '../types/bms';

interface Props {
  telemetry: JkBmsTelemetry;
  analysis: HealthAnalysis;
}

const BATAS_MV = 10;
const WARNA = { normal: '#059669', rendah: '#e11d48', tinggi: '#d97706', balance: '#38bdf8' };
const COLS = 4;

function buatLabel() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.29),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }),
  );
  let terakhir = '';
  const tulis = (nomor: number, volt: number) => {
    const teks = `${nomor}|${volt.toFixed(3)}`;
    if (teks === terakhir) return;
    terakhir = teks;
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, 256, 112);
    g.fillStyle = 'rgba(2,6,23,0.78)';
    g.fillRect(0, 0, 256, 112);
    g.textAlign = 'center';
    g.fillStyle = '#94a3b8';
    g.font = 'bold 34px monospace';
    g.fillText(`#${nomor}`, 128, 36);
    g.fillStyle = '#ffffff';
    g.font = 'bold 64px monospace';
    g.fillText(volt.toFixed(3), 128, 98);
    texture.needsUpdate = true;
  };
  return { mesh, tulis };
}

export const BatteryPack3D: React.FC<Props> = ({ telemetry, analysis }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef({ telemetry, analysis });
  dataRef.current = { telemetry, analysis };
  const updateRef = useRef<() => void>(() => {});
  const [gagal, setGagal] = useState(false);
  const jumlah = telemetry.cells.length;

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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    // Lingkungan studio untuk pantulan pada logam dan sleeve
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.5;
    room.dispose();
    pmrem.dispose();
    const sun = new THREE.DirectionalLight('#ffffff', 2.6);
    sun.position.set(-4, 8, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    scene.add(sun);

    const rows = Math.ceil(jumlah / COLS);
    const lebar = COLS * 1.05 + 0.3;
    const dalam = rows * 0.85 + 0.3;
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(lebar, 0.25, dalam),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.85, roughness: 0.38 }),
    );
    tray.position.y = -0.13;
    tray.receiveShadow = true;
    scene.add(tray);

    // Pelat tembaga penghubung antar terminal
    const tembaga = new THREE.MeshStandardMaterial({ color: '#d98a4b', metalness: 1, roughness: 0.25 });
    for (let i = 0; i + 1 < jumlah; i += 1) {
      if (i % COLS === COLS - 1) continue;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.14), tembaga);
      bar.position.set(
        ((i % COLS) - (COLS - 1) / 2) * 1.05 + 0.525,
        1.325,
        (Math.floor(i / COLS) - (rows - 1) / 2) * 0.85 - 0.13,
      );
      bar.castShadow = true;
      scene.add(bar);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.maxPolarAngle = Math.PI * 0.45;

    const render = () => renderer.render(scene, camera);
    controls.addEventListener('change', render);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const setengahFov = THREE.MathUtils.degToRad(camera.fov / 2);
      const jarak = Math.max(lebar * 0.55 / camera.aspect, dalam * 0.5) / Math.tan(setengahFov) + 2;
      camera.position.set(jarak * 0.3, jarak * 0.72, jarak * 0.63);
      controls.update();
      render();
    };

    // Pelat tembaga berdenyut saat charging
    let terakhirCharging = false;
    const timer = window.setInterval(() => {
      const charging = dataRef.current.telemetry.current > 0.2;
      if (document.hidden || (!charging && !terakhirCharging)) return;
      terakhirCharging = charging;
      tembaga.emissive.set('#22d3ee');
      tembaga.emissiveIntensity = charging ? 0.5 + Math.sin(performance.now() / 250) * 0.45 : 0;
      render();
    }, 50);

    let sel: Array<{ body: THREE.MeshStandardMaterial; bingkai: THREE.Mesh; tulis: (n: number, v: number) => void }> = [];
    let dibuang = false;

    const update = () => {
      const { telemetry: t, analysis: a } = dataRef.current;
      sel.forEach((s, i) => {
        const c = t.cells[i];
        if (!c) return;
        const selisih = (c.voltage - a.avgCellVoltage) * 1000;
        const balancing = c.isBalancingSource || c.isBalancingTarget;
        const warna =
          selisih <= -BATAS_MV ? WARNA.rendah : selisih >= BATAS_MV ? WARNA.tinggi : WARNA.normal;
        s.body.color.set(warna);
        s.bingkai.visible = balancing;
        s.tulis(c.index, c.voltage);
      });
      render();
    };
    updateRef.current = update;

    new GLTFLoader().load(
      `${import.meta.env.BASE_URL}models/sel.glb`,
      (gltf) => {
        if (dibuang) return;
        sel = Array.from({ length: jumlah }, (_, i) => {
          const unit = gltf.scene.clone(true);
          let body!: THREE.MeshStandardMaterial;
          unit.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh && (m.material as THREE.Material).name === 'body') {
              body = new THREE.MeshPhysicalMaterial({
                metalness: 0.25,
                roughness: 0.28,
                clearcoat: 1,
                clearcoatRoughness: 0.12,
              });
              m.material = body;
            }
            if (m.isMesh) {
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          unit.position.set(
            ((i % COLS) - (COLS - 1) / 2) * 1.05,
            0,
            (Math.floor(i / COLS) - (rows - 1) / 2) * 0.85,
          );
          const label = buatLabel();
          label.mesh.rotation.x = -Math.PI / 2;
          label.mesh.position.set(0, 1.4, 0.12);
          unit.add(label.mesh);
          const bingkai = new THREE.Mesh(
            new THREE.BoxGeometry(0.98, 0.07, 0.63),
            new THREE.MeshBasicMaterial({ color: WARNA.balance }),
          );
          bingkai.position.y = 1.12;
          unit.add(bingkai);
          scene.add(unit);
          return { body, bingkai, tulis: label.tulis };
        });
        update();
      },
      undefined,
      () => setGagal(true),
    );

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    return () => {
      dibuang = true;
      updateRef.current = () => {};
      window.clearInterval(timer);
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        const material = m.material as THREE.MeshBasicMaterial;
        material.map?.dispose();
        material.dispose();
      });
      env.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [jumlah]);

  useEffect(() => {
    updateRef.current();
  }, [telemetry, analysis]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0F141F]">
      <h3 className="text-sm font-semibold">Baterai 3D</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">Geser untuk memutar. Pelat tembaga berdenyut saat charging.</p>
      {gagal && <p className="mt-2 text-xs text-rose-500">Tampilan 3D tidak bisa dimuat di perangkat ini.</p>}
      <div ref={hostRef} className="w-full touch-none" style={{ height: Math.min(440, 90 + Math.ceil(jumlah / COLS) * 60) }} />
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        {[
          ['Normal', WARNA.normal],
          [`Rendah (≤ -${BATAS_MV} mV)`, WARNA.rendah],
          [`Tinggi (≥ +${BATAS_MV} mV)`, WARNA.tinggi],
          ['Bingkai biru: balancing', WARNA.balance],
        ].map(([label, warna]) => (
          <span key={label} className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: warna }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
};
