"use client";

import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface SoftverraLogoMarkProps {
  className?: string;
  size?: number;
  showGlow?: boolean;
}

export function SoftverraLogoMark({
  className,
  size = 40,
  showGlow = true,
}: SoftverraLogoMarkProps) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center shrink-0 rounded-2xl bg-slate-950 border border-slate-800/90 shadow-md overflow-hidden transition-all duration-300 group-hover:scale-105 group-hover:border-blue-500/50 group-hover:shadow-[0_0_20px_-3px_rgba(37,99,235,0.4)]",
        showGlow &&
          "after:absolute after:inset-0 after:rounded-2xl after:bg-blue-500/10 after:blur-md after:-z-10 group-hover:after:bg-blue-500/25",
        className
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src="/logos/softverra-symbol-dark.png"
        alt="Softverra Technologies Logo Mark"
        width={size * 2}
        height={size * 2}
        priority
        className="w-full h-full object-contain p-1 transition-transform duration-300 group-hover:scale-110"
      />
    </div>
  );
}
