"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { MenuIcon, PhoneCallIcon, MailIcon, MessageCircleIcon, SearchIcon, ArrowRightIcon } from "lucide-react"

import { navigationConfig } from "@/config/navigation"
import { useLenis } from "@/providers/smooth-scroll-provider"
import { Button, buttonVariants } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { cn } from "@/lib/utils"

function MobileNavigation() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { lenis } = useLenis()

  // Automatically close sidebar when pathname changes
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Lock body scroll and pause Lenis smooth scroll when mobile navigation is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden"
      lenis?.stop()
    } else {
      document.body.style.overflow = ""
      lenis?.start()
    }
    return () => {
      document.body.style.overflow = ""
      lenis?.start()
    }
  }, [open, lenis])

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="flex lg:hidden shrink-0 rounded-xl border-border bg-background text-foreground shadow-xs hover:bg-hover hover:text-foreground"
            aria-label="Open navigation menu"
          />
        }
      >
        <MenuIcon className="size-5" aria-hidden="true" />
      </SheetTrigger>

      <SheetContent
        side="right"
        data-lenis-prevent
        className="w-[min(92vw,26rem)] border-l-border bg-background dark:bg-slate-950 text-foreground max-h-dvh h-dvh flex flex-col p-0 overflow-hidden"
      >
        <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
        <SheetDescription className="sr-only">Access site pages, services, and contact options.</SheetDescription>

        <div
          data-lenis-prevent
          className="flex flex-col flex-1 h-full min-h-0 overflow-y-auto overscroll-contain p-5 pt-12 gap-6"
        >
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Navigation</p>
            <h2 className="font-heading text-2xl font-semibold tracking-[-0.03em]">Explore Nuvexora</h2>
          </div>

          <Accordion className="space-y-2">
            {navigationConfig.primary.map((item) => {
              if ("groups" in item) {
                return (
                  <AccordionItem key={item.label} value={item.label} className="rounded-2xl border border-border bg-surface px-4">
                    <AccordionTrigger className="py-4 text-base font-semibold hover:no-underline">
                      <span className="flex items-center gap-2">
                        {item.label}
                        <Badge variant="outline" className="border-primary/20 bg-primary/6 text-primary">Mega menu</Badge>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-4 [&_a]:no-underline">
                      <div className="space-y-4">
                        {item.groups.map((group) => (
                          <div key={group.title} className="space-y-2">
                            <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{group.title}</p>
                            <div className="grid gap-2">
                              {group.items.map((link) => {
                                const Icon = link.icon
                                const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(`${link.href}/`))

                                return (
                                  <Link
                                    key={`${group.title}-${link.label}`}
                                    href={link.href}
                                    onClick={() => setOpen(false)}
                                    style={{ textDecoration: "none" }}
                                    className={cn(
                                      "group flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 no-underline shadow-xs transition-all duration-200 active:scale-[0.98]",
                                      isActive
                                        ? "border-primary/40 bg-primary/10 text-primary"
                                        : "border-border/80 bg-background text-foreground hover:border-primary/35 hover:bg-primary/[0.04] hover:shadow-sm dark:bg-slate-900/90 dark:hover:bg-slate-800/90"
                                    )}
                                  >
                                    <span className="flex min-w-0 items-center gap-3">
                                      <span
                                        className={cn(
                                          "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-200",
                                          isActive
                                            ? "border-primary/30 bg-primary text-primary-foreground"
                                            : "border-primary/15 bg-primary/8 text-primary group-hover:border-primary/25 group-hover:bg-primary group-hover:text-primary-foreground"
                                        )}
                                      >
                                        {Icon ? (
                                          <Icon className="size-4" aria-hidden="true" />
                                        ) : (
                                          <ArrowRightIcon className="size-4" aria-hidden="true" />
                                        )}
                                      </span>
                                      <span className="truncate text-sm font-semibold">{link.label}</span>
                                    </span>
                                    <ArrowRightIcon
                                      className={cn(
                                        "size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5",
                                        isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary"
                                      )}
                                      aria-hidden="true"
                                    />
                                  </Link>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                )
              }

              return (
                <Link
                  key={`${item.label}-${item.href}`}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "group flex items-center justify-between rounded-2xl border px-4 py-4 text-base font-semibold no-underline shadow-xs transition-all duration-200 active:scale-[0.98]",
                    pathname === item.href
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-surface text-foreground hover:border-primary/30 hover:bg-hover hover:shadow-sm"
                  )}
                >
                  {item.label}
                  <ArrowRightIcon className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                </Link>
              )
            })}
          </Accordion>

          <div className="rounded-[1.25rem] border border-border bg-[linear-gradient(135deg,rgba(37,99,235,0.08),rgba(14,165,233,0.03))] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Connect</p>
            <div className="mt-3 space-y-2 text-sm text-muted-foreground">
              <a href={`mailto:${navigationConfig.contact.email}`} className="flex items-center gap-2 hover:text-foreground">
                <MailIcon className="size-4" aria-hidden="true" />
                {navigationConfig.contact.email}
              </a>
              <a href={`tel:${navigationConfig.contact.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 hover:text-foreground">
                <PhoneCallIcon className="size-4" aria-hidden="true" />
                {navigationConfig.contact.phone}
              </a>
              <div className="flex items-center gap-2">
                <MessageCircleIcon className="size-4" aria-hidden="true" />
                {navigationConfig.contact.address}
              </div>
            </div>
          </div>

          <div className="mt-auto grid gap-3 sm:grid-cols-2">
            <Link href="/book-consultation" onClick={() => setOpen(false)} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
              Book consultation
            </Link>
            <Link href="/contact" onClick={() => setOpen(false)} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}>
              Contact sales
            </Link>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-3">
              <a href="https://www.linkedin.com" className="transition-colors hover:text-foreground">LinkedIn</a>
              <a href="https://github.com" className="transition-colors hover:text-foreground">GitHub</a>
              <a href="https://x.com" className="transition-colors hover:text-foreground">X</a>
            </div>
            <Button variant="ghost" size="icon-sm" className="shrink-0">
              <SearchIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export { MobileNavigation }
