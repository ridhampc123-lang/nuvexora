"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Search, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Container } from "@/components/ui/container";
import { AnimatedGradientText } from "@/components/ui/animated-gradient-text";

export default function VerifyLookupPage() {
  const router = useRouter();
  const [certNumber, setCertNumber] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = certNumber.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  };

  return (
    <section className="py-20 sm:py-28 bg-transparent min-h-[72vh] flex items-center">
      <Container className="max-w-xl">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden glass-card-surface rounded-3xl border border-slate-200/90 dark:border-slate-800 p-8 sm:p-10 shadow-[0_20px_50px_-20px_rgba(37,99,235,0.18)] text-center"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-500 via-sky-400 to-indigo-500" />
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center mx-auto mb-5 shadow-lg shadow-blue-600/25"
          >
            <ShieldCheck className="w-7 h-7" />
          </motion.div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Verify a{" "}
            <AnimatedGradientText variant="multicolor">
              Softverra Certificate
            </AnimatedGradientText>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
            Enter the unique Certificate ID (e.g.{" "}
            <span className="font-mono text-blue-600 dark:text-blue-400 font-semibold">
              NUV-CERT-2026-000001
            </span>
            ) to confirm its authenticity instantly.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={certNumber}
              onChange={(e) => setCertNumber(e.target.value)}
              placeholder="Enter Certificate Number..."
              className="flex-1 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-slate-900 dark:text-white px-4 py-3 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
              required
            />
            <button
              type="submit"
              className="btn-shimmer group inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm shadow-md shadow-blue-600/25 transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <Search className="relative z-10 w-4 h-4 group-hover:scale-110 transition-transform" />
              <span className="relative z-10">Verify</span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>Cryptographically verified against Softverra Registry</span>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
