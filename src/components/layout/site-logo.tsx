import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { SoftverraLogoMark } from "@/components/common/softverra-logo-mark";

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
      className={cn("group inline-flex items-center select-none py-1", className)}
      aria-label="Softverra Technologies home"
    >
      {showText ? (
        <>
          {!isInverse && (
            <Image
              src="/logos/softverra-logo.png"
              alt="Softverra Technologies — Innovate. Build. Elevate."
              width={214}
              height={50}
              priority
              className="h-10 sm:h-11 w-auto object-contain dark:hidden transition-transform duration-300 group-hover:scale-[1.02]"
            />
          )}
          <Image
            src="/logos/softverra-logo-dark.png"
            alt="Softverra Technologies — Innovate. Build. Elevate."
            width={214}
            height={50}
            priority
            className={cn(
              "h-10 sm:h-11 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.02]",
              isInverse ? "block" : "hidden dark:block"
            )}
          />
        </>
      ) : (
        <SoftverraLogoMark size={size} />
      )}
    </Link>
  );
}

export { SiteLogo };
