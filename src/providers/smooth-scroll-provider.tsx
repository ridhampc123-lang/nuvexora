"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

interface LenisContextValue {
  lenis: Lenis | null;
  scrollTo: (target: string | number | HTMLElement, options?: Parameters<Lenis["scrollTo"]>[1]) => void;
}

const LenisContext = createContext<LenisContextValue>({
  lenis: null,
  scrollTo: () => {},
});

export function useLenis() {
  return useContext(LenisContext);
}

const PORTAL_ROUTE_PREFIXES = [
  "/admin",
  "/employee",
  "/client",
  "/business",
  "/dashboard",
  "/student",
  "/mentor",
];

function shouldPreventLenis(node: HTMLElement): boolean {
  if (!node || typeof window === "undefined") return false;
  if (node.closest("[data-lenis-prevent], [role='dialog'], [aria-modal='true'], select, textarea")) {
    return true;
  }

  let current: HTMLElement | null = node;
  let depth = 0;
  // Fast class/overflow check with bounded traversal — avoids synchronous getComputedStyle() thrashing on every wheel event.
  while (current && current !== document.body && current !== document.documentElement && depth < 10) {
    const className = typeof current.className === "string" ? current.className : "";
    if (
      (className.includes("overflow-y-auto") || className.includes("overflow-y-scroll") || className.includes("overflow-auto")) &&
      current.scrollHeight > current.clientHeight + 1
    ) {
      return true;
    }
    current = current.parentElement;
    depth++;
  }
  return false;
}

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [lenisInstance, setLenisInstance] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const isPortalRoute = PORTAL_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Portals and reduced-motion sessions use native scrolling for instant, zero-overhead responsiveness.
    if (isPortalRoute || prefersReducedMotion) {
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
        setLenisInstance(null);
      }
      return;
    }

    const lenis = new Lenis({
      duration: 0.75,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.4,
      autoResize: true,
      autoRaf: true,
      prevent: shouldPreventLenis,
    });

    lenisRef.current = lenis;
    setLenisInstance(lenis);

    if (typeof window !== "undefined") {
      (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    }

    return () => {
      lenis.destroy();
      lenisRef.current = null;
      setLenisInstance(null);
      if (typeof window !== "undefined") {
        delete (window as unknown as { __lenis?: Lenis }).__lenis;
      }
    };
  }, [isPortalRoute]);

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
      const id = requestAnimationFrame(() => {
        lenisRef.current?.resize();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [pathname]);

  const scrollTo: LenisContextValue["scrollTo"] = (target, options) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, options);
    } else if (typeof window !== "undefined") {
      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior: "smooth" });
      } else if (typeof target === "string") {
        const el = document.querySelector(target);
        el?.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <LenisContext.Provider value={{ lenis: lenisInstance, scrollTo }}>
      {children}
    </LenisContext.Provider>
  );
}
