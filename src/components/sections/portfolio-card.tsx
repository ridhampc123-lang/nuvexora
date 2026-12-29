"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, TrendingUp } from "lucide-react";

export interface PortfolioCardProps {
  title: string;
  category: string;
  metric: string;
  metricLabel: string;
  description: string;
  tags: string[];
  href: string;
  coverImage?: string;
  imageColor?: string;
  index?: number;
}

export function PortfolioCard({
  title,
  category,
  metric,
  metricLabel,
  description,
  tags,
  href,
  coverImage,
  imageColor = "from-blue-600 to-indigo-700",
  index = 0,
}: PortfolioCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="group relative glass-card-surface border border-slate-200/90 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-600 hover:-translate-y-1.5 rounded-3xl overflow-hidden shadow-[0_8px_28px_-10px_rgba(15,23,42,0.07)] hover:shadow-[0_24px_48px_-16px_rgba(37,99,235,0.22)] transition-[transform,border-color,box-shadow] duration-300 flex flex-col justify-between"
    >
      {/* Top Banner Visual Representation */}
      <div className={`h-48 sm:h-56 bg-gradient-to-tr ${imageColor} p-6 flex flex-col justify-between relative overflow-hidden`}>
        {coverImage ? (
          <img src={coverImage} alt={title} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent pointer-events-none" />
        
        <div className="flex items-center justify-between relative z-10">
          <span className="px-3 py-1 rounded-full bg-slate-950/45 text-white text-xs font-semibold tracking-wide border border-white/25">
            {category}
          </span>
          <div className="w-8 h-8 rounded-full bg-slate-950/45 text-white flex items-center justify-center border border-white/20 group-hover:bg-white group-hover:text-blue-600 transition-colors">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>

        {/* Metric Badge */}
        <div className="relative z-10 bg-white/95 dark:bg-slate-900/95 rounded-2xl p-3 max-w-fit shadow-md border border-white/60 dark:border-slate-800">
          <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white font-sans flex items-center gap-1.5">
            <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>{metric}</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
            {metricLabel}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {title}
          </h3>
          <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed mb-6">
            {description}
          </p>

          <div className="flex flex-wrap gap-2 mb-6">
            {tags.map((tag) => (
              <span key={tag} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium">
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <Link
            href={href}
            className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors inline-flex items-center gap-1.5"
          >
            <span>View Project Details</span>
            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}