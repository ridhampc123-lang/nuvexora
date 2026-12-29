"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Cpu,
  Rocket,
  Users,
  Award,
  Globe2,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { AnimatedGradientText } from "@/components/ui/animated-gradient-text";
import { WhyChooseUsSection, ProcessSection, CTA } from "@/components/sections";

const pillars = [
  {
    icon: Cpu,
    title: "Architecture-First Engineering",
    description:
      "Every platform begins with resilient systems design—built for sub-second latency, modular maintainability, and effortless horizontal scale.",
  },
  {
    icon: ShieldCheck,
    title: "Security & Compliance Built In",
    description:
      "Zero-trust authentication, automated vulnerability scanning, and SOC2/ISO-aligned workflows baked directly into every sprint.",
  },
  {
    icon: Rocket,
    title: "High-Velocity Delivery",
    description:
      "Staff-level engineers and automated CI/CD pipelines turn ambitious roadmaps into production-ready releases in weeks, not quarters.",
  },
  {
    icon: Users,
    title: "Senior Partner Mindset",
    description:
      "We operate as an extension of your leadership team—transparent roadmaps, honest technical tradeoffs, and measurable business outcomes.",
  },
];

const highlights = [
  { value: "100%", label: "Senior Architects", icon: Award },
  { value: "24/7", label: "Global SLA Support", icon: Globe2 },
  { value: "99.99%", label: "Target Uptime", icon: ShieldCheck },
  { value: "3x", label: "Faster Delivery", icon: Rocket },
];

export default function AboutPage() {
  return (
    <div className="relative overflow-hidden">
      {/* Hero Header */}
      <section className="relative pt-16 sm:pt-24 pb-12 sm:pb-16">
        <Container size="2xl">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50/90 dark:bg-blue-950/80 border border-blue-200/80 dark:border-blue-800/80 text-blue-700 dark:text-blue-300 text-xs font-semibold uppercase tracking-widest backdrop-blur-md shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              About Nuvexora Technologies
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]"
            >
              A technology partner for{" "}
              <AnimatedGradientText variant="multicolor">
                ambitious teams.
              </AnimatedGradientText>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="text-base sm:text-xl text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto"
            >
              Nuvexora combines product thinking, enterprise systems engineering, and refined design to build durable digital platforms that outperform.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.24 }}
              className="pt-2 flex flex-wrap items-center justify-center gap-4"
            >
              <Link
                href="/book-consultation"
                className="btn-shimmer group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 text-white font-semibold shadow-lg shadow-blue-600/30 hover:shadow-blue-600/45 transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span className="relative z-10">Talk to Our Architects</span>
                <ArrowRight className="relative z-10 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                href="/services"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl glass-card-surface border border-slate-200/90 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold hover:border-blue-300 dark:hover:border-blue-700 transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98]"
              >
                Explore Capabilities
              </Link>
            </motion.div>
          </div>

          {/* Highlight Metrics Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mt-14 max-w-5xl mx-auto">
            {highlights.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.45, delay: idx * 0.07 }}
                  whileHover={{ y: -5, scale: 1.02 }}
                  className="group relative overflow-hidden glass-card-surface rounded-2xl border border-slate-200/85 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-600 p-6 text-center shadow-sm hover:shadow-lg transition-all duration-300"
                >
                  <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-500 to-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3 group-hover:bg-blue-600 group-hover:text-white group-hover:scale-110 transition-all duration-300">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                    {item.value}
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1">
                    {item.label}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Core Pillars */}
      <section className="py-12 sm:py-16 bg-background/60">
        <Container size="2xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            {pillars.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <motion.div
                  key={pillar.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.5, delay: idx * 0.08 }}
                  whileHover={{ y: -6 }}
                  className="group relative overflow-hidden glass-card-surface rounded-3xl border border-slate-200/85 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-600 p-7 sm:p-9 shadow-[0_8px_28px_-10px_rgba(15,23,42,0.07)] hover:shadow-[0_22px_46px_-16px_rgba(37,99,235,0.2)] transition-all duration-300"
                >
                  <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-500 to-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 w-fit mb-5 group-hover:bg-gradient-to-br group-hover:from-blue-600 group-hover:to-indigo-600 group-hover:text-white group-hover:scale-110 group-hover:-rotate-3 transition-all duration-300">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-3 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {pillar.title}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    {pillar.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </Container>
      </section>

      <WhyChooseUsSection />
      <ProcessSection />
      <CTA />
    </div>
  );
}
