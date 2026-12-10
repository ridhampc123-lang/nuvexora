import Link from "next/link";
import { cn } from "@/lib/utils";
import { NuvexoraLogoMark } from "@/components/common/nuvexora-logo-mark";

interface SiteLogoProps {
  className?: string;
  tone?: "default" | "inverse";
  showText?: boolean;
  size?: number;
}

function SiteLogo({
  className,
  tone = "default",
  showText = true,
  size = 42,
}: SiteLogoProps) {
  const isInverse = tone === "inverse";

  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-3 select-none py-1", className)}
      aria-label="Nuvexora Technologies home"
    >
      <NuvexoraLogoMark size={size} />
      {showText && (
        <span className="flex flex-col leading-none">
          <span className={cn("font-sans text-[1.12rem] font-black tracking-[-0.02em] flex items-center", isInverse ? "text-white" : "text-slate-900 dark:text-white")}>
            <span>NUVE</span>
            <span className="bg-gradient-to-r from-blue-500 to-cyan-400 bg-clip-text text-transparent">X</span>
            <span>ORA</span>
            <span className="text-[10px] font-bold tracking-widest text-slate-400 dark:text-slate-500 ml-1.5 uppercase hidden sm:inline">Technologies</span>
          </span>
          <span className={cn("text-[0.58rem] uppercase tracking-[0.22em] font-extrabold mt-1 text-slate-500 dark:text-slate-400")}>
            Innovate • Build • Elevate
          </span>
        </span>
      )}
    </Link>
  );
}

export { SiteLogo };
