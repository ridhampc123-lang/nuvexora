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

          <Accordion className="space-y-2.5">
            {navigationConfig.primary.map((item) => {
              if ("groups" in item) {
                const totalItems = item.groups.reduce((acc, g) => acc + g.items.length, 0)
                return (
                  <AccordionItem
                    key={item.label}
                    value={item.label}
                    className="rounded-2xl border border-border bg-surface shadow-xs overflow-hidden"
                  >
                    <AccordionTrigger className="items-center gap-3 px-4 py-3.5 text-[15px] font-bold text-foreground hover:no-underline hover:bg-hover/60 transition-colors [&_[data-slot=accordion-trigger-icon]]:size-5 [&_[data-slot=accordion-trigger-icon]]:text-primary [&_[data-slot=accordion-trigger-icon]]:transition-transform [&_[data-slot=accordion-trigger-icon]]:duration-200 [&[aria-expanded=true]_[data-slot=accordion-trigger-icon]]:rotate-180 [&[aria-expanded=true]]:border-b [&[aria-expanded=true]]:border-border/70 [&[aria-expanded=true]]:bg-primary/[0.04]">
                      <span className="flex min-w-0 items-center gap-2.5 text-left">
                        <span className="whitespace-normal break-words leading-snug">{item.label}</span>
                        <Badge
                          variant="outline"
                          className="shrink-0 rounded-full border-primary/20 bg-primary/8 px-2 py-0.5 text-[10px] font-semibold text-primary"
                        >
                          {totalItems}
                        </Badge>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="bg-background/70 px-3 pt-3 pb-4 [&_a]:no-underline">
                      <div className="space-y-4">
                        {item.groups.map((group) => (
                          <div key={group.title} className="space-y-1.5">
                            <p className="px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                              {group.title}
                            </p>
                            <div className="ml-2 border-l-2 border-border/80 pl-2.5 space-y-0.5">
                              {group.items.map((link) => {
                                const Icon = link.icon
                                const isActive =
                                  pathname === link.href ||
                                  (link.href !== "/" && pathname.startsWith(`${link.href}/`))

                                return (
                                  <Link
                                    key={`${group.title}-${link.label}`}
                                    href={link.href}
                                    onClick={() => setOpen(false)}
                                    style={{ textDecoration: "none" }}
                                    className={cn(
                                      "flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-sm leading-snug no-underline transition-colors duration-150",
                                      isActive
                                        ? "bg-primary/10 font-semibold text-primary"
                                        : "font-medium text-foreground/85 hover:bg-hover hover:text-foreground"
                                    )}
                                  >
                                    {Icon ? (
                                      <Icon
                                        className={cn(
                                          "mt-0.5 size-4 shrink-0",
                                          isActive ? "text-primary" : "text-muted-foreground"
                                        )}
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <span
                                        className={cn(
                                          "mt-2 size-1.5 shrink-0 rounded-full",
                                          isActive ? "bg-primary" : "bg-muted-foreground/50"
                                        )}
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span className="min-w-0 flex-1 whitespace-normal break-words">
                                      {link.label}
                                    </span>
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
                    "group flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-[15px] font-bold no-underline shadow-xs transition-colors duration-150 active:scale-[0.99]",
                    pathname === item.href
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-surface text-foreground hover:border-primary/30 hover:bg-hover"
                  )}
                >
                  <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">
                    {item.label}
                  </span>
                  <ArrowRightIcon
                    className={cn(
                      "size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5",
                      pathname === item.href
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-primary"
                    )}
                    aria-hidden="true"
                  />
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
