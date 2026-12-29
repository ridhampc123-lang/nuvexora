"use client"

import { motion } from "framer-motion"
import { usePathname } from "next/navigation"

function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <motion.div
      key={pathname}
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="flex-1 w-full flex flex-col"
    >
      {children}
    </motion.div>
  )
}

export { PageTransition }
