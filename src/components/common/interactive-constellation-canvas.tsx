"use client";

import React, { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseAlpha: number;
  hue: number;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
}

interface InteractiveConstellationCanvasProps {
  /** Use "hero" for stronger visual impact, "ambient" for subtle full-page presence */
  variant?: "hero" | "ambient";
  className?: string;
}

/**
 * High-performance 60fps HTML5 canvas featuring:
 * - Floating constellation particles with proximity connections
 * - Smooth spring-interpolated pointer aura & glowing trail
 * - Magnetic cursor web lines & gentle physics reaction on pointer move
 * - Subtle expanding pulse ripple on click
 * - Automatic light/dark mode palette switching & reduced-motion support
 */
export function InteractiveConstellationCanvas({
  variant = "hero",
  className = "",
}: InteractiveConstellationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const isHero = variant === "hero";
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let animationId = 0;
    let isDark = document.documentElement.classList.contains("dark");
    let isVisible = !document.hidden;

    const pointer = {
      x: -9999,
      y: -9999,
      targetX: -9999,
      targetY: -9999,
      active: false,
    };

    const particles: Particle[] = [];
    const ripples: Ripple[] = [];
    const trail: TrailPoint[] = [];

    const getPalette = () => {
      if (isDark) {
        return {
          particleHues: [195, 215, 235, 255],
          lineRGB: "96, 165, 250",
          cursorLineRGB: "56, 189, 248",
          auraInner: isHero ? "rgba(56, 189, 248, 0.22)" : "rgba(56, 189, 248, 0.12)",
          auraMid: isHero ? "rgba(99, 102, 241, 0.12)" : "rgba(99, 102, 241, 0.06)",
          trailRGB: "56, 189, 248",
          rippleRGB: "96, 165, 250",
          sat: 90,
          light: 68,
        };
      }
      return {
        particleHues: [212, 224, 238, 252],
        lineRGB: "59, 130, 246",
        cursorLineRGB: "37, 99, 235",
        auraInner: isHero ? "rgba(59, 130, 246, 0.16)" : "rgba(59, 130, 246, 0.09)",
        auraMid: isHero ? "rgba(99, 102, 241, 0.09)" : "rgba(99, 102, 241, 0.045)",
        trailRGB: "37, 99, 235",
        rippleRGB: "59, 130, 246",
        sat: 85,
        light: 54,
      };
    };

    const initParticles = () => {
      particles.length = 0;
      const isMobile = width < 768;
      const baseCount = isHero
        ? isMobile
          ? 38
          : Math.min(95, Math.floor((width * height) / 14500))
        : isMobile
          ? 24
          : Math.min(58, Math.floor((width * height) / 28000));

      const palette = getPalette();
      for (let i = 0; i < baseCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * (isHero ? 0.55 : 0.35),
          vy: (Math.random() - 0.5) * (isHero ? 0.55 : 0.35),
          radius: isHero ? Math.random() * 2.1 + 1.1 : Math.random() * 1.6 + 0.9,
          baseAlpha: isHero ? Math.random() * 0.45 + 0.35 : Math.random() * 0.32 + 0.18,
          hue: palette.particleHues[i % palette.particleHues.length],
        });
      }
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = rect ? rect.width : window.innerWidth;
      height = rect ? rect.height : window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      initParticles();
    };

    const toLocalCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
        inside:
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pos = toLocalCoords(e.clientX, e.clientY);
      if (pos.inside) {
        if (!pointer.active) {
          pointer.x = pos.x;
          pointer.y = pos.y;
        }
        pointer.targetX = pos.x;
        pointer.targetY = pos.y;
        pointer.active = true;
      } else {
        pointer.active = false;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      const pos = toLocalCoords(e.clientX, e.clientY);
      if (!pos.inside) return;

      ripples.push({
        x: pos.x,
        y: pos.y,
        radius: 6,
        maxRadius: isHero ? 210 : 140,
        alpha: isHero ? 0.55 : 0.3,
      });

      // Gently push nearby particles outward for a tactile burst feel
      const pushDist = isHero ? 190 : 120;
      for (const p of particles) {
        const dx = p.x - pos.x;
        const dy = p.y - pos.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < pushDist) {
          const force = (1 - dist / pushDist) * (isHero ? 2.6 : 1.4);
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleVisibility = () => {
      isVisible = !document.hidden;
    };

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
      const palette = getPalette();
      particles.forEach((p, idx) => {
        p.hue = palette.particleHues[idx % palette.particleHues.length];
      });
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const linkDistance = isHero ? 138 : 118;
    const cursorDistance = isHero ? 210 : 165;

    const renderFrame = () => {
      const palette = getPalette();
      ctx.clearRect(0, 0, width, height);

      // Smooth spring interpolation toward real pointer
      if (pointer.active) {
        pointer.x += (pointer.targetX - pointer.x) * 0.16;
        pointer.y += (pointer.targetY - pointer.y) * 0.16;

        if (!prefersReducedMotion) {
          trail.push({
            x: pointer.x,
            y: pointer.y,
            alpha: isHero ? 0.42 : 0.22,
          });
          if (trail.length > (isHero ? 18 : 12)) trail.shift();
        }
      }

      // Draw luminous pointer aura
      if (pointer.active) {
        const auraRadius = isHero ? 320 : 250;
        const auraGrad = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          auraRadius
        );
        auraGrad.addColorStop(0, palette.auraInner);
        auraGrad.addColorStop(0.42, palette.auraMid);
        auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, auraRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw silky fading pointer ribbon trail
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const prev = trail[i - 1];
          const curr = trail[i];
          const ratio = i / trail.length;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.strokeStyle = `rgba(${palette.trailRGB}, ${curr.alpha * ratio})`;
          ctx.lineWidth = ratio * (isHero ? 2.4 : 1.5);
          ctx.lineCap = "round";
          ctx.stroke();
        }
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].alpha *= 0.88;
        if (trail[i].alpha < 0.015) trail.splice(i, 1);
      }

      // Draw click pulse ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.radius += isHero ? 4.2 : 3.2;
        r.alpha *= 0.94;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${palette.rippleRGB}, ${r.alpha})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (r.radius >= r.maxRadius || r.alpha < 0.01) {
          ripples.splice(i, 1);
        }
      }

      // Update & draw particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;

          // Damp velocity smoothly back toward gentle drift
          p.vx *= 0.996;
          p.vy *= 0.996;

          const speed = Math.hypot(p.vx, p.vy);
          const minSpeed = isHero ? 0.18 : 0.12;
          if (speed < minSpeed) {
            p.vx += (Math.random() - 0.5) * 0.04;
            p.vy += (Math.random() - 0.5) * 0.04;
          }

          // Wrap smoothly around canvas edges
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        let proximityGlow = 0;

        // Magnetic reaction & luminous connection line to pointer
        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const dist = Math.hypot(dx, dy);

          if (dist < cursorDistance && dist > 0) {
            const strength = 1 - dist / cursorDistance;
            proximityGlow = strength;

            if (!prefersReducedMotion) {
              // Subtle swirl + attraction so particles dance gracefully around pointer
              p.x += (dx / dist) * strength * (isHero ? 0.55 : 0.25);
              p.y += (dy / dist) * strength * (isHero ? 0.55 : 0.25);
            }

            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = `rgba(${palette.cursorLineRGB}, ${
              strength * (isHero ? (isDark ? 0.52 : 0.36) : isDark ? 0.28 : 0.18)
            })`;
            ctx.lineWidth = 0.6 + strength * (isHero ? 1.1 : 0.65);
            ctx.stroke();
          }
        }

        // Particle-to-particle constellation links
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < linkDistance * linkDistance) {
            const dist = Math.sqrt(distSq);
            const alpha =
              (1 - dist / linkDistance) *
              (isHero ? (isDark ? 0.28 : 0.2) : isDark ? 0.14 : 0.1);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(${palette.lineRGB}, ${alpha})`;
            ctx.lineWidth = isHero ? 0.9 : 0.7;
            ctx.stroke();
          }
        }

        // Draw glowing particle node
        const drawRadius = p.radius + proximityGlow * (isHero ? 2.1 : 1.1);
        const alpha = Math.min(1, p.baseAlpha + proximityGlow * 0.45);

        if (proximityGlow > 0.15 && isHero) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, drawRadius * 2.6, 0, Math.PI * 2);
          ctx.fillStyle = `hsla(${p.hue}, ${palette.sat}%, ${palette.light}%, ${
            proximityGlow * 0.18
          })`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, drawRadius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, ${palette.sat}%, ${palette.light}%, ${alpha})`;
        ctx.fill();
      }
    };

    const tick = () => {
      if (isVisible) renderFrame();
      animationId = window.requestAnimationFrame(tick);
    };

    resize();
    if (prefersReducedMotion) {
      renderFrame();
    } else {
      tick();
    }

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.cancelAnimationFrame(animationId);
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("mouseleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`absolute inset-0 w-full h-full pointer-events-none select-none ${className}`}
    />
  );
}
