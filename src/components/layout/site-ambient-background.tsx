/**
 * Lightweight, GPU-friendly ambient background for the public marketing site.
 * Uses pure radial gradients + subtle architectural grid/dot matrix with zero
 * blur filters, zero scroll-linked transforms, and zero canvas RAF overhead.
 */
export function SiteAmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none z-0 overflow-hidden contain-strict"
    >
      {/* Dimensional base wash */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_50%_-10%,rgba(219,234,254,0.68)_0%,rgba(241,245,249,0.52)_42%,rgba(248,250,252,0.94)_100%)] dark:bg-[radial-gradient(ellipse_120%_80%_at_50%_-10%,rgba(30,58,138,0.28)_0%,rgba(15,23,42,0.35)_45%,rgba(2,6,23,0.96)_100%)]" />

      {/* Soft Aurora Glows rendered with pure radial gradients (zero blur-3xl GPU cost) */}
      <div className="absolute -top-48 -left-40 w-[760px] h-[760px] rounded-full bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.18)_0%,rgba(59,130,246,0.09)_38%,transparent_68%)] dark:bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.14)_0%,rgba(37,99,235,0.08)_40%,transparent_68%)]" />
      <div className="absolute top-[20%] -right-44 w-[720px] h-[720px] rounded-full bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.15)_0%,rgba(168,85,247,0.08)_40%,transparent_68%)] dark:bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.14)_0%,rgba(139,92,246,0.07)_42%,transparent_68%)]" />
      <div className="absolute -bottom-56 left-1/4 w-[820px] h-[640px] rounded-full bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.12)_0%,rgba(99,102,241,0.07)_44%,transparent_70%)] dark:bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.10)_0%,rgba(79,70,229,0.07)_44%,transparent_70%)]" />

      {/* Fine Architectural Grid Layer */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(100,116,139,0.075)_1px,transparent_1px),linear-gradient(to_bottom,rgba(100,116,139,0.075)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(148,163,184,0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.055)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_95%_85%_at_50%_30%,#000_45%,transparent_100%)]" />

      {/* Micro-Dot Precision Matrix */}
      <div className="absolute inset-0 opacity-[0.35] dark:opacity-[0.18] bg-[radial-gradient(#64748b_0.9px,transparent_0.9px)] dark:bg-[radial-gradient(#475569_0.9px,transparent_0.9px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_85%_75%_at_50%_45%,#000_45%,transparent_100%)]" />
    </div>
  )
}
