"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export function AcademicSculptureAuth() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webGLSupported, setWebGLSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
      setWebGLSupported(false);
      return;
    }
    setWebGLSupported(true);

    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    camera.position.z = 18;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    // Outer Torus Ring - Knowledge Teal
    const ringGeo = new THREE.TorusGeometry(4.2, 0.14, 16, 100);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x147d83,
      metalness: 0.7,
      roughness: 0.2,
      emissive: 0x147d83,
      emissiveIntensity: 0.2,
    });
    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    sculptureGroup.add(ring1);

    // Inner Secondary Ring - Achievement Gold
    const ring2Geo = new THREE.TorusGeometry(3.2, 0.12, 16, 80);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color: 0xe8b85a,
      metalness: 0.8,
      roughness: 0.15,
      emissive: 0xe8b85a,
      emissiveIntensity: 0.25,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = Math.PI / 3;
    sculptureGroup.add(ring2);

    // Central Academic Polyhedron Core - Academic Navy
    const coreGeo = new THREE.OctahedronGeometry(1.8, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x123d63,
      metalness: 0.6,
      roughness: 0.2,
      wireframe: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    sculptureGroup.add(core);

    // Subtle floating particles
    const particleCount = 60;
    const particlesGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      pos[i] = (Math.random() - 0.5) * 12;
      pos[i + 1] = (Math.random() - 0.5) * 12;
      pos[i + 2] = (Math.random() - 0.5) * 12;
    }
    particlesGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const particlesMat = new THREE.PointsMaterial({
      color: 0xe8b85a,
      size: 0.12,
      transparent: true,
      opacity: 0.7,
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    sculptureGroup.add(particles);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const tealLight = new THREE.PointLight(0x147d83, 3, 30);
    tealLight.position.set(8, 8, 8);
    scene.add(tealLight);

    const goldLight = new THREE.PointLight(0xe8b85a, 2.5, 30);
    goldLight.position.set(-8, -6, 6);
    scene.add(goldLight);

    let isVisible = true;
    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    observer.observe(container);

    const handleResize = () => {
      if (!container) return;
      const newWidth = container.clientWidth;
      const newHeight = container.clientHeight;
      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };
    window.addEventListener("resize", handleResize);

    let animationId: number;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      if (!isVisible || document.hidden) return;

      if (!prefersReducedMotion) {
        ring1.rotation.x += 0.005;
        ring1.rotation.y += 0.008;

        ring2.rotation.y += 0.007;
        ring2.rotation.z += 0.006;

        core.rotation.x -= 0.004;
        core.rotation.y += 0.005;

        particles.rotation.y += 0.001;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      ringGeo.dispose();
      ring2Geo.dispose();
      coreGeo.dispose();
      particlesGeo.dispose();
    };
  }, []);

  if (webGLSupported === false) {
    return (
      <div className="w-full h-full flex items-center justify-center p-8">
        <div className="relative w-48 h-48 rounded-full border-2 border-secondary/40 flex items-center justify-center animate-pulse">
          <div className="w-32 h-32 rounded-full bg-gradient-to-tr from-secondary to-accent opacity-30" />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[360px] relative pointer-events-none"
      aria-hidden="true"
    />
  );
}
