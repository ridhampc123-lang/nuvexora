"use client"

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion"
import { InteractiveConstellationCanvas } from "@/components/common/interactive-constellation-canvas"

/**
 * Full-site animated ambient canvas for the public marketing site.
 * Uses scroll-linked parallax + drifting aurora ribbons + subtle
 * pointer-reactive constellation network + architectural grid/dots.
 */
export function SiteAmbientBackground() {
  const prefersReducedMotion = useReducedMotion()
  const { scrollYProgress } = useScroll()

  const orb1Y = useTransform(scrollYProgress, [0, 1], [0, -140])
  const orb2Y = useTransform(scrollYProgress, [0, 1], [0, 120])
  const orb3Y = useTransform(scrollYProgress, [0, 1], [0, -90])

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none z-0 overflow-hidden"
    >
      {/* Dimensional light-mode base wash */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_50%_-10%,rgba(219,234,254,0.68)_0%,rgba(241,245,249,0.55)_42%,rgba(248,250,252,0.92)_100%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_50%_-10%,rgba(30,58,138,0.28)_0%,rgba(15,23,42,0.35)_45%,rgba(2,6,23,0.95)_100%)]" />

      {/* Scroll-linked Aurora Ribbon 1 */}
      <motion.div
        style={prefersReducedMotion ? undefined : { y: orb1Y }}
        className="absolute -top-48 -left-40 w-[760px] h-[760px]"
      >
        <div className="w-full h-full rounded-full bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.24)_0%,rgba(59,130,246,0.15)_42%,transparent_72%)] dark:bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.18)_0%,rgba(37,99,235,0.12)_45%,transparent_72%)] blur-3xl animate-aurora-drift transform-gpu" />
      </motion.div>

      {/* Scroll-linked Aurora Ribbon 2 */}
      <motion.div
        style={prefersReducedMotion ? undefined : { y: orb2Y }}
        className="absolute top-[22%] -right-44 w-[720px] h-[720px]"
      >
        <div className="w-full h-full rounded-full bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.22)_0%,rgba(168,85,247,0.12)_45%,transparent_72%)] dark:bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.18)_0%,rgba(139,92,246,0.11)_45%,transparent_72%)] blur-3xl animate-aurora-drift-slow transform-gpu" />
      </motion.div>

      {/* Scroll-linked Aurora Ribbon 3 */}
      <motion.div
        style={prefersReducedMotion ? undefined : { y: orb3Y }}
        className="absolute -bottom-56 left-1/4 w-[820px] h-[640px]"
      >
        <div className="w-full h-full rounded-full bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.16)_0%,rgba(99,102,241,0.10)_48%,transparent_74%)] dark:bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.12)_0%,rgba(79,70,229,0.1)_48%,transparent_74%)] blur-3xl animate-aurora-drift transform-gpu" />
      </motion.div>

      {/* Fine Architectural Grid Layer */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(100,116,139,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(100,116,139,0.08)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.06)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_95%_85%_at_50%_30%,#000_45%,transparent_100%)]" />

      {/* Micro-Dot Precision Matrix */}
      <div className="absolute inset-0 opacity-[0.4] dark:opacity-[0.2] bg-[radial-gradient(#64748b_0.9px,transparent_0.9px)] dark:bg-[radial-gradient(#475569_0.9px,transparent_0.9px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_85%_75%_at_50%_45%,#000_45%,transparent_100%)]" />

      {/* Subtle Full-Page Pointer-Reactive Constellation Network */}
      <InteractiveConstellationCanvas variant="ambient" />
    </div>
  )
}
