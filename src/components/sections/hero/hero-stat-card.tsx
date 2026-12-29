"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, useInView } from "framer-motion";
import { LucideIcon } from "lucide-react";

interface HeroStatCardProps {
  numberTarget: number;
  suffix: string;
  label: string;
  icon: LucideIcon;
  delay?: number;
}

export function HeroStatCard({
  numberTarget,
  suffix,
  label,
  icon: Icon,
  delay = 0,
}: HeroStatCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView) return;

    let startTime: number | null = null;
    const duration = 1600; // ms

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(easeProgress * numberTarget));

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setCount(numberTarget);
      }
    };

    const timer = setTimeout(() => {
      requestAnimationFrame(step);
    }, delay * 1000);

    return () => clearTimeout(timer);
  }, [isInView, numberTarget, delay]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      transition={{ duration: 0.6, delay: delay * 0.2 + 0.3, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -5, scale: 1.02, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.99 }}
      className="group relative overflow-hidden glass-card-surface border border-slate-200/90 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-600 rounded-2xl p-4 sm:p-5 shadow-[0_6px_24px_-8px_rgba(15,23,42,0.08)] hover:shadow-[0_18px_36px_-12px_rgba(37,99,235,0.2)] transition-all duration-300 flex flex-col justify-between"
    >
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-500 via-sky-400 to-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="flex items-center justify-between mb-3">
        <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-sans">
          {count}
          <span className="text-blue-600 dark:text-blue-400 font-semibold">{suffix}</span>
        </span>
        <div className="p-2 sm:p-2.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 group-hover:bg-gradient-to-br group-hover:from-blue-600 group-hover:to-indigo-600 group-hover:text-white group-hover:scale-110 group-hover:-rotate-3 transition-all duration-300">
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      </div>
      <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 tracking-wide">
        {label}
      </p>
    </motion.div>
  );
}
