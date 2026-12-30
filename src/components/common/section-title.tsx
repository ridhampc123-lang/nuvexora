"use client";

import React from "react";
import { motion } from "framer-motion";
import { Container } from "@/components/common/container";
import { Heading } from "@/components/common/heading";
import { Paragraph } from "@/components/common/paragraph";
import { cn } from "@/lib/utils";

export function SectionTitle({
  as = "h2",
  eyebrow,
  title,
  description,
  className,
  titleClassName,
  descriptionClassName,
}: {
  as?: "h1" | "h2" | "h3";
  eyebrow?: string;
  title: string;
  description?: string;
  className?: string;
  titleClassName?: string;
  descriptionClassName?: string;
}) {
  return (
    <Container className={cn("mb-12", className)}>
      <div className="max-w-3xl space-y-4">
        {eyebrow && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 dark:border-blue-800/80 bg-blue-50/90 dark:bg-blue-950/70 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.28em] text-blue-700 dark:text-blue-300 backdrop-blur-md shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
              {eyebrow}
            </span>
          </motion.div>
        )}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.5, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
        >
          <Heading as={as} className={cn("text-slate-900 dark:text-white font-extrabold", titleClassName)}>
            {title}
          </Heading>
        </motion.div>
        {description && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <Paragraph className={cn("text-slate-600 dark:text-slate-300 font-normal", descriptionClassName)}>
              {description}
            </Paragraph>
          </motion.div>
        )}
      </div>
    </Container>
  );
}
