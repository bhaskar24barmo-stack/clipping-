"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface HeroWebGLCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
}

export function HeroWebGLCanvas({ scrollProgressRef }: HeroWebGLCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 100);
    camera.position.set(0, 0.2, 6.2);

    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(renderer.domElement);

    // Subtle studio lighting: neutral key + lime rim light
    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf4f4f5, 1.4);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    const limeRim = new THREE.PointLight(0xc6ff3e, 3.2, 16);
    limeRim.position.set(-2.5, 1.4, 3.0);
    scene.add(limeRim);

    const group = new THREE.Group();
    scene.add(group);

    // 3D Glassmorphism 9:16 Clip Cards
    const cardGeo = new THREE.BoxGeometry(1.45, 2.35, 0.08);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x16161a,
      metalness: 0.05,
      roughness: 0.14,
      transmission: 0.62,
      thickness: 0.6,
      ior: 1.45,
      transparent: true,
      opacity: 0.88,
    });

    const edgeMat = new THREE.LineBasicMaterial({ color: 0xc6ff3e, transparent: true, opacity: 0.45 });
    const specs = [
      { x: -1.85, y: -0.1, z: -0.6, ry: 0.28 },
      { x: 0, y: 0.15, z: 0.35, ry: 0 },
      { x: 1.85, y: -0.1, z: -0.6, ry: -0.28 },
    ];

    const cards: THREE.Mesh[] = specs.map((s) => {
      const mesh = new THREE.Mesh(cardGeo, glassMat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.y = s.ry;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cardGeo), edgeMat);
      mesh.add(edges);
      group.add(mesh);
      return mesh;
    });

    // Subtle pointer parallax
    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    host.addEventListener("pointermove", onMove);

    const onResize = () => {
      if (!host) return;
      const w = host.clientWidth;
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = reduced ? 0 : clock.getElapsedTime();
      const scroll = scrollProgressRef.current;

      // Scroll-linked 3D scene & lighting transform
      group.rotation.y = pointer.x * 0.14 + scroll * 0.45;
      group.rotation.x = -pointer.y * 0.08 - scroll * 0.18;
      group.position.y = scroll * -0.6;
      limeRim.position.x = -2.5 + scroll * 5.0;

      cards.forEach((c, idx) => {
        c.position.y = specs[idx].y + Math.sin(t * 1.1 + idx * 1.4) * 0.07;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener("pointermove", onMove);
      cardGeo.dispose();
      glassMat.dispose();
      edgeMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  return <div ref={hostRef} className="h-full w-full" aria-hidden="true" />;
}
