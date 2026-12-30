"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useScroll,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import {
  Code2,
  Cloud,
  BrainCircuit,
  BarChart3,
  Workflow,
  type LucideIcon,
} from "lucide-react";

interface FloatingIconConfig {
  id: string;
  Icon: LucideIcon;
  positionClass: string;
  iconColorClass: string;
  floatDistance: number;
  floatDuration: number;
  floatDelay: number;
  parallaxFactor: number;
  visibilityClass: string;
  sizeClass: string;
}

const FLOATING_TECH_ICONS: FloatingIconConfig[] = [
  {
    id: "code",
    Icon: Code2,
    positionClass: "top-[16%] left-[4%] xl:left-[6%]",
    iconColorClass: "text-blue-600 dark:text-sky-400",
    floatDistance: 10,
    floatDuration: 6.4,
    floatDelay: 0,
    parallaxFactor: 1.0,
    visibilityClass: "hidden md:flex",
    sizeClass: "w-11 h-11 lg:w-12 lg:h-12",
  },
  {
    id: "cloud",
    Icon: Cloud,
    positionClass: "bottom-[14%] left-[2.5%] xl:left-[5%]",
    iconColorClass: "text-cyan-600 dark:text-cyan-400",
    floatDistance: 12,
    floatDuration: 7.2,
    floatDelay: 0.9,
    parallaxFactor: 1.35,
    visibilityClass: "hidden lg:flex",
    sizeClass: "w-11 h-11 lg:w-12 lg:h-12",
  },
  {
    id: "ai",
    Icon: BrainCircuit,
    positionClass: "top-[12%] left-[47%] lg:left-[48%]",
    iconColorClass: "text-blue-700 dark:text-blue-400",
    floatDistance: 9,
    floatDuration: 6.8,
    floatDelay: 0.4,
    parallaxFactor: 1.15,
    visibilityClass: "hidden lg:flex",
    sizeClass: "w-10 h-10 lg:w-11 lg:h-11",
  },
  {
    id: "automation",
    Icon: Workflow,
    positionClass: "top-[11%] right-[3.5%] xl:right-[5.5%]",
    iconColorClass: "text-sky-600 dark:text-sky-400",
    floatDistance: 11,
    floatDuration: 7.6,
    floatDelay: 1.4,
    parallaxFactor: 1.25,
    visibilityClass: "hidden md:flex",
    sizeClass: "w-11 h-11 lg:w-12 lg:h-12",
  },
  {
    id: "analytics",
    Icon: BarChart3,
    positionClass: "bottom-[12%] right-[3%] xl:right-[5%]",
    iconColorClass: "text-indigo-600 dark:text-indigo-400",
    floatDistance: 10,
    floatDuration: 6.2,
    floatDelay: 0.7,
    parallaxFactor: 1.45,
    visibilityClass: "hidden md:flex",
    sizeClass: "w-11 h-11 lg:w-12 lg:h-12",
  },
];

interface ParticleConfig {
  id: string;
  positionClass: string;
  sizeClass: string;
  colorClass: string;
  driftY: number;
  duration: number;
  delay: number;
  visibilityClass: string;
}

const AMBIENT_PARTICLES: ParticleConfig[] = [
  {
    id: "p1",
    positionClass: "top-[24%] left-[14%]",
    sizeClass: "w-1.5 h-1.5",
    colorClass: "bg-blue-500/45 dark:bg-sky-400/50",
    driftY: -18,
    duration: 7.5,
    delay: 0,
    visibilityClass: "block",
  },
  {
    id: "p2",
    positionClass: "top-[66%] left-[11%]",
    sizeClass: "w-2 h-2",
    colorClass: "bg-cyan-500/35 dark:bg-cyan-400/40",
    driftY: -14,
    duration: 8.8,
    delay: 1.2,
    visibilityClass: "block",
  },
  {
    id: "p3",
    positionClass: "top-[18%] left-[38%]",
    sizeClass: "w-1.5 h-1.5",
    colorClass: "bg-sky-400/40 dark:bg-blue-400/45",
    driftY: -16,
    duration: 9.2,
    delay: 0.5,
    visibilityClass: "hidden sm:block",
  },
  {
    id: "p4",
    positionClass: "bottom-[22%] left-[42%]",
    sizeClass: "w-1.5 h-1.5",
    colorClass: "bg-blue-600/30 dark:bg-sky-300/40",
    driftY: -15,
    duration: 7.8,
    delay: 1.8,
    visibilityClass: "hidden md:block",
  },
  {
    id: "p5",
    positionClass: "top-[28%] right-[16%]",
    sizeClass: "w-2 h-2",
    colorClass: "bg-cyan-400/40 dark:bg-cyan-300/45",
    driftY: -20,
    duration: 8.4,
    delay: 0.3,
    visibilityClass: "block",
  },
  {
    id: "p6",
    positionClass: "bottom-[28%] right-[12%]",
    sizeClass: "w-1.5 h-1.5",
    colorClass: "bg-blue-500/40 dark:bg-blue-400/50",
    driftY: -14,
    duration: 7.2,
    delay: 1.5,
    visibilityClass: "hidden sm:block",
  },
  {
    id: "p7",
    positionClass: "top-[46%] right-[6%]",
    sizeClass: "w-1.5 h-1.5",
    colorClass: "bg-sky-500/35 dark:bg-sky-400/45",
    driftY: -16,
    duration: 9.6,
    delay: 0.8,
    visibilityClass: "hidden md:block",
  },
  {
    id: "p8",
    positionClass: "top-[52%] left-[5%]",
    sizeClass: "w-1.5 h-1.5",
    colorClass: "bg-indigo-400/35 dark:bg-indigo-300/40",
    driftY: -14,
    duration: 8.6,
    delay: 2.0,
    visibilityClass: "hidden md:block",
  },
];

/**
 * Premium corporate futuristic hero background for Softverra Technologies.
 * Built purely with SVG ribbons, CSS transforms, opacity, Framer Motion springs,
 * and Lucide icons (zero heavy canvas/WebGL). Keeps the center bright and clean
 * for headline and CTA readability.
 */
export function HeroBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  // Viewport-aware parallax scaling: desktop = 1, tablet = 0.45, mobile = 0
  const [parallaxScale, setParallaxScale] = useState(0);
  const [pointerEnabled, setPointerEnabled] = useState(false);

  useEffect(() => {
    const updateViewportMode = () => {
      const hasFinePointer = window.matchMedia("(pointer: fine)").matches;
      const w = window.innerWidth;
      if (w >= 1024 && hasFinePointer) {
        setParallaxScale(1);
        setPointerEnabled(true);
      } else if (w >= 768 && hasFinePointer) {
        setParallaxScale(0.45);
        setPointerEnabled(true);
      } else {
        setParallaxScale(0);
        setPointerEnabled(false);
      }
    };

    updateViewportMode();
    window.addEventListener("resize", updateViewportMode, { passive: true });
    return () => window.removeEventListener("resize", updateViewportMode);
  }, []);

  // Normalized cursor coordinates (-1..1) for smooth layered parallax
  const normX = useMotionValue(0);
  const normY = useMotionValue(0);
  const smoothNormX = useSpring(normX, { stiffness: 75, damping: 24, mass: 0.7 });
  const smoothNormY = useSpring(normY, { stiffness: 75, damping: 24, mass: 0.7 });

  // Soft cursor-following light coordinates in px
  const cursorX = useMotionValue(-320);
  const cursorY = useMotionValue(-320);
  const smoothCursorX = useSpring(cursorX, { stiffness: 120, damping: 28, mass: 0.5 });
  const smoothCursorY = useSpring(cursorY, { stiffness: 120, damping: 28, mass: 0.5 });
  const cursorOpacity = useMotionValue(0);
  const smoothCursorOpacity = useSpring(cursorOpacity, { stiffness: 90, damping: 25 });

  // Scroll-linked subtle parallax scoped to the hero section
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const scrollBgY = useTransform(scrollYProgress, [0, 1], [0, 48]);
  const scrollRibbonY = useTransform(scrollYProgress, [0, 1], [0, -36]);
  const scrollPanelY = useTransform(scrollYProgress, [0, 1], [0, -54]);

  // Derived parallax MotionValues for layered depth (no React re-renders!)
  const gridShiftX = useTransform(smoothNormX, (v) => v * -10 * parallaxScale);
  const gridShiftY = useTransform(smoothNormY, (v) => v * -8 * parallaxScale);
  const ribbonShiftX = useTransform(smoothNormX, (v) => v * 16 * parallaxScale);
  const ribbonShiftY = useTransform(smoothNormY, (v) => v * 12 * parallaxScale);
  const panelShiftX = useTransform(smoothNormX, (v) => v * 22 * parallaxScale);
  const panelShiftY = useTransform(smoothNormY, (v) => v * 16 * parallaxScale);
  const iconBaseShiftX = useTransform(smoothNormX, (v) => v * 18 * parallaxScale);
  const iconBaseShiftY = useTransform(smoothNormY, (v) => v * 14 * parallaxScale);

  useEffect(() => {
    if (!pointerEnabled || prefersReducedMotion) return;

    const el = containerRef.current;
    if (!el) return;

    // Cache bounding rect to avoid synchronous layout reads on every pointermove
    let cachedRect = el.getBoundingClientRect();
    let rectDirty = false;

    const markDirty = () => {
      rectDirty = true;
    };

    const getRect = () => {
      if (rectDirty) {
        cachedRect = el.getBoundingClientRect();
        rectDirty = false;
      }
      return cachedRect;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = getRect();

      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (!inside) {
        cursorOpacity.set(0);
        normX.set(0);
        normY.set(0);
        return;
      }

      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;

      normX.set((relX / rect.width) * 2 - 1);
      normY.set((relY / rect.height) * 2 - 1);
      cursorX.set(relX - 240);
      cursorY.set(relY - 240);
      cursorOpacity.set(1);
    };

    const handlePointerLeave = () => {
      cursorOpacity.set(0);
      normX.set(0);
      normY.set(0);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("resize", markDirty, { passive: true });
    window.addEventListener("scroll", markDirty, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("resize", markDirty);
      window.removeEventListener("scroll", markDirty);
      document.removeEventListener("mouseleave", handlePointerLeave);
    };
  }, [pointerEnabled, prefersReducedMotion, normX, normY, cursorX, cursorY, cursorOpacity]);

  const animateAmbient = !prefersReducedMotion;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0"
    >
      {/* 1. Clean White & Very Light Blue Corporate Atmosphere */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_70%_at_50%_42%,rgba(255,255,255,0.96)_0%,rgba(241,248,255,0.88)_55%,rgba(224,242,254,0.62)_100%)] dark:bg-[radial-gradient(ellipse_90%_75%_at_50%_35%,rgba(15,23,42,0.92)_0%,rgba(8,22,48,0.96)_60%,rgba(2,6,23,0.99)_100%)]" />

      {/* Subtle corner atmospheric washes (non-blurry, pure radial gradients for zero GPU lag) */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_88%_14%,rgba(14,165,233,0.16)_0%,transparent_44%),radial-gradient(circle_at_10%_86%,rgba(37,99,235,0.12)_0%,transparent_42%),radial-gradient(circle_at_18%_12%,rgba(56,189,248,0.10)_0%,transparent_36%)] dark:bg-[radial-gradient(circle_at_88%_14%,rgba(14,165,233,0.22)_0%,transparent_46%),radial-gradient(circle_at_10%_86%,rgba(37,99,235,0.20)_0%,transparent_44%)]" />

      {/* 2. Subtle Geometric Grid Pattern with Bright Center Mask */}
      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : { x: gridShiftX, y: prefersReducedMotion ? 0 : scrollBgY }
        }
        className="absolute -inset-6 will-change-transform"
      >
        <motion.div
          style={prefersReducedMotion ? undefined : { y: gridShiftY }}
          className="w-full h-full bg-[linear-gradient(to_right,rgba(37,99,235,0.065)_1px,transparent_1px),linear-gradient(to_bottom,rgba(37,99,235,0.065)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(96,165,250,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(96,165,250,0.08)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_95%_85%_at_50%_46%,rgba(0,0,0,0.18)_0%,rgba(0,0,0,0.75)_62%,transparent_100%)]"
        />
      </motion.div>

      {/* Subtle architectural concentric arcs on outer corners */}
      <svg
        className="absolute -top-24 -right-24 w-[480px] h-[480px] sm:w-[620px] sm:h-[620px] opacity-[0.42] dark:opacity-[0.28]"
        viewBox="0 0 600 600"
        fill="none"
      >
        <circle
          cx="360"
          cy="240"
          r="190"
          stroke="url(#nuv-arc-grad)"
          strokeWidth="1"
          strokeDasharray="6 8"
        />
        <circle
          cx="360"
          cy="240"
          r="260"
          stroke="url(#nuv-arc-grad)"
          strokeWidth="1"
          opacity="0.55"
        />
        <defs>
          <linearGradient id="nuv-arc-grad" x1="100" y1="0" x2="560" y2="520" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.08" />
          </linearGradient>
        </defs>
      </svg>

      {/* 3. Flowing Deep-Blue & Cyan SVG Ribbons (framing edges, keeping center bright) */}
      <motion.div
        style={prefersReducedMotion ? undefined : { x: ribbonShiftX, y: scrollRibbonY }}
        className="absolute inset-0 will-change-transform"
      >
        <motion.div
          style={prefersReducedMotion ? undefined : { y: ribbonShiftY }}
          animate={
            animateAmbient
              ? { y: [0, -10, 0], rotate: [0, 0.35, 0] }
              : undefined
          }
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0"
        >
          {/* Upper-Right & Right Sweep Ribbon */}
          <svg
            className="absolute -top-6 -right-[10%] w-[78%] sm:w-[68%] lg:w-[62%] h-[68%] opacity-[0.82] dark:opacity-[0.62]"
            viewBox="0 0 900 540"
            preserveAspectRatio="none"
            fill="none"
          >
            <defs>
              <linearGradient id="nuv-ribbon-primary" x1="0%" y1="0%" x2="100%" y2="85%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                <stop offset="28%" stopColor="#0ea5e9" stopOpacity="0.28" />
                <stop offset="62%" stopColor="#0284c7" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#1e40af" stopOpacity="0.22" />
              </linearGradient>
              <linearGradient id="nuv-ribbon-cyan" x1="0%" y1="15%" x2="100%" y2="75%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
                <stop offset="35%" stopColor="#06b6d4" stopOpacity="0.26" />
                <stop offset="72%" stopColor="#2563eb" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nuv-ribbon-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                <stop offset="45%" stopColor="#0ea5e9" stopOpacity="0.55" />
                <stop offset="80%" stopColor="#1d4ed8" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Primary sculpted silk wave */}
            <path
              d="M 140 0 C 310 110, 490 35, 670 155 C 790 235, 845 310, 900 350 L 900 180 C 815 110, 720 45, 590 15 C 460 -15, 310 10, 140 0 Z"
              fill="url(#nuv-ribbon-primary)"
            />
            {/* Secondary translucent cyan flow */}
            <path
              d="M 240 20 C 420 155, 560 90, 740 230 C 820 292, 868 355, 900 390 L 900 280 C 835 215, 760 155, 640 105 C 500 45, 370 65, 240 20 Z"
              fill="url(#nuv-ribbon-cyan)"
            />
            {/* Crisp illuminated ribbon edges */}
            <path
              d="M 160 5 C 330 120, 505 45, 680 165 C 795 245, 850 320, 900 355"
              stroke="url(#nuv-ribbon-stroke)"
              strokeWidth="1.5"
            />
            <path
              d="M 260 32 C 435 162, 575 100, 750 238 C 826 298, 870 358, 900 392"
              stroke="url(#nuv-ribbon-stroke)"
              strokeWidth="1"
              opacity="0.7"
            />
          </svg>

          {/* Lower-Left Subtle Flowing Ribbon */}
          <svg
            className="absolute -bottom-4 -left-[8%] w-[64%] sm:w-[54%] lg:w-[46%] h-[42%] opacity-[0.75] dark:opacity-[0.55]"
            viewBox="0 0 700 320"
            preserveAspectRatio="none"
            fill="none"
          >
            <defs>
              <linearGradient id="nuv-ribbon-bottom" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1e40af" stopOpacity="0.24" />
                <stop offset="48%" stopColor="#0284c7" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nuv-ribbon-bottom-line" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.35" />
                <stop offset="55%" stopColor="#0ea5e9" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M 0 110 C 120 155, 225 225, 390 250 C 515 268, 610 295, 700 320 L 0 320 Z"
              fill="url(#nuv-ribbon-bottom)"
            />
            <path
              d="M 0 138 C 145 182, 260 238, 430 264 C 535 280, 620 302, 700 320"
              stroke="url(#nuv-ribbon-bottom-line)"
              strokeWidth="1.25"
            />
          </svg>
        </motion.div>
      </motion.div>

      {/* 4. Soft Low-Opacity Cursor-Following Light (Desktop/Tablet Fine Pointer Only) */}
      {pointerEnabled && !prefersReducedMotion && (
        <motion.div
          style={{
            x: smoothCursorX,
            y: smoothCursorY,
            opacity: smoothCursorOpacity,
          }}
          className="absolute top-0 left-0 w-[480px] h-[480px] rounded-full bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.16)_0%,rgba(59,130,246,0.08)_38%,transparent_72%)] dark:bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.20)_0%,rgba(37,99,235,0.10)_40%,transparent_72%)] will-change-transform"
        />
      )}

      {/* 5. Elegant Floating Glass Panels (Perimeter Depth Accents) */}
      <motion.div
        style={prefersReducedMotion ? undefined : { x: panelShiftX, y: scrollPanelY }}
        className="absolute inset-0 will-change-transform"
      >
        <motion.div
          style={prefersReducedMotion ? undefined : { y: panelShiftY }}
          className="absolute inset-0"
        >
          {/* Left architectural glass card */}
          <motion.div
            animate={
              animateAmbient ? { y: [0, -10, 0], rotate: [-10, -8.5, -10] } : undefined
            }
            transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
            className="hidden lg:block absolute bottom-[22%] -left-10 w-44 h-28 rounded-3xl bg-white/80 dark:bg-slate-900/75 border border-white/90 dark:border-sky-400/20 shadow-[0_14px_36px_-14px_rgba(37,99,235,0.16)]"
          >
            <div className="absolute inset-x-4 top-4 h-px bg-gradient-to-r from-blue-400/40 to-transparent" />
            <div className="absolute inset-x-4 top-8 h-1.5 w-14 rounded-full bg-blue-400/15 dark:bg-sky-400/15" />
          </motion.div>

          {/* Upper-right translucent glass plane */}
          <motion.div
            animate={
              animateAmbient ? { y: [0, 12, 0], rotate: [12, 10.5, 12] } : undefined
            }
            transition={{ duration: 13, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
            className="hidden lg:block absolute top-[18%] -right-8 w-48 h-28 rounded-3xl bg-gradient-to-br from-white/85 via-sky-50/75 to-blue-100/60 dark:from-slate-800/75 dark:via-slate-900/70 dark:to-blue-950/65 border border-white/90 dark:border-blue-400/20 shadow-[0_18px_38px_-16px_rgba(14,165,233,0.18)]"
          >
            <div className="absolute inset-x-5 top-5 h-px bg-gradient-to-r from-cyan-400/45 via-blue-400/25 to-transparent" />
          </motion.div>

          {/* Subtle top-center floating glass wafer */}
          <motion.div
            animate={
              animateAmbient ? { y: [0, -7, 0] } : undefined
            }
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1.2 }}
            className="hidden xl:block absolute top-[6%] left-[44%] w-28 h-14 rounded-2xl bg-white/75 dark:bg-slate-900/70 border border-white/85 dark:border-sky-400/20 shadow-[0_10px_24px_-10px_rgba(37,99,235,0.12)] -rotate-6"
          />
        </motion.div>
      </motion.div>

      {/* 6. Decorative Glassmorphic Technology Icons (Independent Floating + Parallax) */}
      <motion.div
        style={prefersReducedMotion ? undefined : { x: iconBaseShiftX, y: iconBaseShiftY }}
        className="absolute inset-0 will-change-transform"
      >
        {FLOATING_TECH_ICONS.map((item) => {
          const { Icon } = item;
          return (
            <motion.div
              key={item.id}
              animate={
                animateAmbient
                  ? { y: [0, -item.floatDistance, 0] }
                  : undefined
              }
              transition={{
                duration: item.floatDuration,
                repeat: Infinity,
                ease: "easeInOut",
                delay: item.floatDelay,
              }}
              className={`absolute ${item.positionClass} ${item.visibilityClass} ${item.sizeClass} items-center justify-center rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-white/95 dark:border-sky-400/25 shadow-[0_10px_26px_-10px_rgba(37,99,235,0.16)] ring-1 ring-blue-100/60 dark:ring-blue-500/15`}
            >
              <Icon className={`w-5 h-5 ${item.iconColorClass} opacity-90`} strokeWidth={1.75} />
            </motion.div>
          );
        })}
      </motion.div>

      {/* 7. Subtle Ambient Light Particles */}
      {AMBIENT_PARTICLES.map((p) => (
        <motion.span
          key={p.id}
          animate={
            animateAmbient
              ? {
                  y: [0, p.driftY, 0],
                  opacity: [0.22, 0.65, 0.22],
                }
              : undefined
          }
          transition={{
            duration: p.duration,
            repeat: Infinity,
            ease: "easeInOut",
            delay: p.delay,
          }}
          className={`absolute rounded-full ${p.positionClass} ${p.sizeClass} ${p.colorClass} ${p.visibilityClass}`}
        />
      ))}

      {/* 8. Clean Bottom Transition into Next Section */}
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-background/80" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-blue-400/35 dark:via-sky-500/25 to-transparent" />
    </div>
  );
}
