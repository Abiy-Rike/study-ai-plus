"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export function KnowledgeUniverseHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webGLSupported, setWebGLSupported] = useState<boolean | null>(null);

  useEffect(() => {
    // 1. Check WebGL support
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) {
      setWebGLSupported(false);
      return;
    }
    setWebGLSupported(true);

    const container = containerRef.current;
    if (!container) return;

    // Check prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Scene, Camera, Renderer
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 24;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Group for entire universe
    const universeGroup = new THREE.Group();
    scene.add(universeGroup);

    // 2. Central Stylized Knowledge Sphere
    const sphereRadius = 4.2;
    // Core glowing sphere
    const coreGeo = new THREE.SphereGeometry(sphereRadius * 0.7, 32, 32);
    const coreMat = new THREE.MeshPhongMaterial({
      color: 0x123d63, // Academic Navy
      emissive: 0x147d83, // Knowledge Teal
      emissiveIntensity: 0.45,
      shininess: 90,
      transparent: true,
      opacity: 0.85,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    universeGroup.add(coreMesh);

    // Wireframe knowledge lattice around core
    const wireGeo = new THREE.IcosahedronGeometry(sphereRadius, 2);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x147d83,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    universeGroup.add(wireMesh);

    // 3. Orbiting Knowledge Panels / Floating Tablets
    const panelCount = 6;
    const panels: THREE.Mesh[] = [];
    const panelGeo = new THREE.BoxGeometry(1.4, 1.8, 0.08);

    for (let i = 0; i < panelCount; i++) {
      const angle = (i / panelCount) * Math.PI * 2;
      const radius = 7.5 + (i % 2) * 1.5;
      const panelMat = new THREE.MeshPhongMaterial({
        color: i % 2 === 0 ? 0x147d83 : 0x123d63,
        emissive: i % 3 === 0 ? 0xe8b85a : 0x6b78a8,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.75,
        shininess: 80,
      });
      const panel = new THREE.Mesh(panelGeo, panelMat);
      panel.position.set(
        Math.cos(angle) * radius,
        (Math.sin(angle * 2) * 2.2) + ((i % 3) - 1) * 1.2,
        Math.sin(angle) * radius
      );
      panel.rotation.y = -angle;
      panel.rotation.x = 0.2;
      universeGroup.add(panel);
      panels.push(panel);
    }

    // 4. Connected Knowledge Nodes & Network Constellation
    const nodeCount = 18;
    const nodeGeo = new THREE.SphereGeometry(0.22, 16, 16);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0xe8b85a }); // Gold
    const nodes: THREE.Vector3[] = [];

    for (let i = 0; i < nodeCount; i++) {
      const phi = Math.acos(-1 + (2 * i) / nodeCount);
      const theta = Math.sqrt(nodeCount * Math.PI) * phi;
      const dist = sphereRadius * 1.6 + (Math.random() * 2);
      const pos = new THREE.Vector3(
        dist * Math.cos(theta) * Math.sin(phi),
        dist * Math.sin(theta) * Math.sin(phi),
        dist * Math.cos(phi)
      );
      nodes.push(pos);

      const nodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
      nodeMesh.position.copy(pos);
      universeGroup.add(nodeMesh);
    }

    // Connect some nodes with lines
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x147d83,
      transparent: true,
      opacity: 0.28,
    });
    const linePositions: number[] = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (nodes[i].distanceTo(nodes[j]) < 5.5) {
          linePositions.push(nodes[i].x, nodes[i].y, nodes[i].z);
          linePositions.push(nodes[j].x, nodes[j].y, nodes[j].z);
        }
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
    const linesMesh = new THREE.LineSegments(lineGeo, lineMat);
    universeGroup.add(linesMesh);

    // 5. Orbiting Data Particles
    const particleCount = window.innerWidth < 768 ? 80 : 180;
    const particlesGeo = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    const particleColors = new Float32Array(particleCount * 3);

    const tealCol = new THREE.Color(0x147d83);
    const goldCol = new THREE.Color(0xe8b85a);
    const indigoCol = new THREE.Color(0x6b78a8);

    for (let i = 0; i < particleCount; i++) {
      const r = 5.5 + Math.random() * 8.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);

      particlePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      particlePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      particlePositions[i * 3 + 2] = r * Math.cos(phi);

      const colChoice = i % 3 === 0 ? goldCol : i % 2 === 0 ? tealCol : indigoCol;
      particleColors[i * 3] = colChoice.r;
      particleColors[i * 3 + 1] = colChoice.g;
      particleColors[i * 3 + 2] = colChoice.b;
    }

    particlesGeo.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
    particlesGeo.setAttribute("color", new THREE.BufferAttribute(particleColors, 3));

    const particlesMat = new THREE.PointsMaterial({
      size: 0.18,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
    });
    const particleSystem = new THREE.Points(particlesGeo, particlesMat);
    universeGroup.add(particleSystem);

    // 6. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const tealLight = new THREE.PointLight(0x147d83, 2.5, 50);
    tealLight.position.set(12, 10, 10);
    scene.add(tealLight);

    const goldLight = new THREE.PointLight(0xe8b85a, 2, 40);
    goldLight.position.set(-10, -8, 8);
    scene.add(goldLight);

    // 7. Parallax & Mouse Interactivity
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const handleMouseMove = (event: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      targetX = x * 0.45;
      targetY = y * 0.35;
    };

    window.addEventListener("mousemove", handleMouseMove);

    // 8. Visibility & Resize Observer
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

    // 9. Animation Loop
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      if (!isVisible || document.hidden) return;

      const delta = clock.getDelta();
      const elapsedTime = clock.getElapsedTime();

      // Smooth mouse follow
      currentX += (targetX - currentX) * 0.05;
      currentY += (targetY - currentY) * 0.05;

      if (!prefersReducedMotion) {
        universeGroup.rotation.y += 0.003;
        universeGroup.rotation.x = currentY * 0.5;
        universeGroup.rotation.z = currentX * 0.3;

        wireMesh.rotation.y += 0.004;
        wireMesh.rotation.x += 0.002;

        particleSystem.rotation.y -= 0.0015;

        // Animate floating panels
        panels.forEach((p, idx) => {
          p.position.y += Math.sin(elapsedTime * 1.5 + idx) * 0.004;
          p.rotation.y += 0.005;
        });
      }

      renderer.render(scene, camera);
    };

    animate();

    // Cleanup
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", handleResize);
      observer.disconnect();

      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      coreGeo.dispose();
      wireGeo.dispose();
      panelGeo.dispose();
      particlesGeo.dispose();
      lineGeo.dispose();
    };
  }, []);

  if (webGLSupported === false) {
    // Elegant fallback SVG
    return (
      <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-academic-navy/10 via-academic-teal/10 to-academic-gold/10 rounded-3xl border border-border/50">
        <div className="relative w-72 h-72 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-secondary/40 animate-spin" style={{ animationDuration: '30s' }} />
          <div className="w-48 h-48 rounded-full bg-gradient-to-tr from-primary to-secondary opacity-80 blur-xl" />
          <div className="relative z-10 text-center p-6 bg-card/90 backdrop-blur-md rounded-2xl shadow-xl border">
            <div className="w-12 h-12 mx-auto mb-2 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl">
              AI+
            </div>
            <h4 className="font-headline font-bold text-lg text-foreground">The Knowledge Universe</h4>
            <p className="text-xs text-muted-foreground mt-1">Intelligent Multimodal Learning</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[380px] md:min-h-[480px] relative cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D Knowledge Universe visual"
    />
  );
}
