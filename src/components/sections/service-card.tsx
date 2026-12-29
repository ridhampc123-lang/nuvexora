"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, LucideIcon } from "lucide-react";

export interface ServiceCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  features: string[];
  href: string;
  badge?: string;
  index?: number;
}

export function ServiceCard({
  title,
  description,
  icon: Icon,
  features,
  href,
  badge,
  index = 0,
}: ServiceCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const handleMouseEnter = () => {
    if (cardRef.current) {
      rectRef.current = cardRef.current.getBoundingClientRect();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = rectRef.current ?? el.getBoundingClientRect();
    rectRef.current = rect;
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  };

  const handleMouseLeave = () => {
    rectRef.current = null;
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.45, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="group relative overflow-hidden glass-card-surface border border-slate-200/85 dark:border-slate-800/90 hover:border-blue-400/70 dark:hover:border-blue-600/80 hover:-translate-y-1.5 rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_-10px_rgba(15,23,42,0.08)] hover:shadow-[0_24px_50px_-18px_rgba(37,99,235,0.22)] transition-[transform,border-color,box-shadow] duration-300 flex flex-col justify-between"
    >
      {/* Top gradient accent hairline on hover */}
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-500 to-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      {/* Interactive cursor-tracking spotlight sheen (zero React re-renders via CSS vars) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background:
            "radial-gradient(320px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(59,130,246,0.12), transparent 65%)",
        }}
      />

      <div className="relative z-10">
        {/* Top Header & Badge */}
        <div className="flex items-center justify-between mb-6">
          <div className="p-3.5 rounded-2xl bg-blue-50/90 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 group-hover:bg-gradient-to-br group-hover:from-blue-600 group-hover:to-indigo-600 group-hover:text-white group-hover:border-transparent group-hover:scale-110 group-hover:-rotate-3 transition-all duration-300 shadow-sm">
            <Icon className="w-6 h-6" />
          </div>
          {badge && (
            <span className="px-3 py-1 rounded-full bg-blue-50/90 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 text-xs font-semibold uppercase tracking-wider border border-blue-200/70 dark:border-blue-800/80 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-colors duration-300">
              {badge}
            </span>
          )}
        </div>

        {/* Title & Description */}
        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-3 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
          {title}
        </h3>
        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed mb-6">
          {description}
        </p>

        {/* Feature List */}
        <ul className="space-y-2.5 mb-8">
          {features.map((feat) => (
            <li key={feat} className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
              <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 group-hover:scale-110 transition-transform" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Card Action Link */}
      <div className="relative z-10 pt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
        <Link
          href={href}
          aria-label={`Learn more about ${title}`}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
        >
          <span>Explore Service</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300" />
        </Link>
      </div>
    </motion.div>
  );
}
