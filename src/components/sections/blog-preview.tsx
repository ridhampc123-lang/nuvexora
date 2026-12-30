"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Container } from "@/components/ui/container";
import { AnimatedGradientText } from "@/components/ui/animated-gradient-text";
import { ArrowRight, Clock, Calendar } from "lucide-react";

import { usePublicBlogsQuery } from "@/hooks/use-api-queries";
import { blogPosts } from "@/data/blog";

const defaultArticles = blogPosts.slice(0, 3).map((post) => ({
  title: post.title,
  category: post.category,
  readTime: post.readTime,
  date: new Date(post.publishedAt).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }),
  excerpt: post.excerpt,
  href: `/blog/${post.slug}`,
  coverImage: "",
}));

export function BlogPreviewSection() {
  const { data: dbBlogs } = usePublicBlogsQuery();

  const articlesToDisplay = dbBlogs && dbBlogs.length > 0
    ? dbBlogs.slice(0, 3).map((b: any) => ({
        title: b.title,
        category: b.category,
        readTime: b.readTime || "5 min read",
        date: new Date(b.publishedAt || b.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        excerpt: b.summary || "Technical analysis and engineering breakdown by Softverra.",
        href: `/blog/${b.slug || b._id}`,
        coverImage: b.coverImage || "",
      }))
    : defaultArticles;

  return (
    <section className="py-8 sm:py-10 lg:py-12 bg-slate-50/60 dark:bg-slate-950/60 border-y border-slate-200/80 dark:border-slate-800/80 relative overflow-hidden">
      <Container size="2xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 sm:mb-12 gap-6">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 text-xs font-semibold uppercase tracking-wider border border-blue-200/60 dark:border-blue-800/80">
              Technical Insights & Thoughts
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Latest From Our{" "}
              <AnimatedGradientText variant="multicolor">Engineering Lab</AnimatedGradientText>
            </h2>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 font-normal leading-relaxed">
              Deep dives into AI engineering, React server components, cloud scalability, and modern software design.
            </p>
          </div>

          <Link
            href="/blog"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 text-slate-900 dark:text-slate-100 font-bold text-sm shadow-sm hover:shadow transition-all group shrink-0"
          >
            <span>Explore All Articles</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Grid or Empty State */}
        {articlesToDisplay.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {articlesToDisplay.map((article: any, idx: number) => (
              <motion.div
                key={article.title + idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                whileHover={{ y: -6 }}
                className="group bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 rounded-3xl overflow-hidden shadow-sm hover:shadow-xl hover:shadow-blue-900/5 transition-all duration-300 flex flex-col justify-between"
              >
                {article.coverImage && (
                  <div className="relative w-full h-44 overflow-hidden bg-slate-950 shrink-0">
                    <img
                      src={article.coverImage}
                      alt={article.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-transparent to-transparent" />
                  </div>
                )}

                <div className="p-6 sm:p-8 flex flex-col justify-between flex-1">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 text-xs font-semibold uppercase tracking-wider border border-blue-200/60 dark:border-blue-800/80">
                        {article.category}
                      </span>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{article.readTime}</span>
                      </div>
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug line-clamp-2">
                      {article.title}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed mb-6 line-clamp-3">
                      {article.excerpt}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {article.date}
                    </span>
                    <Link
                      href={article.href}
                      className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>Read Article</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="w-full p-12 flex flex-col items-center justify-center bg-slate-100/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-3xl text-center">
            <p className="text-slate-500 dark:text-slate-400 font-medium mb-2">New engineering articles are currently being written.</p>
            <p className="text-sm text-slate-400 dark:text-slate-500">Subscribe to our newsletter to be notified when we publish.</p>
          </div>
        )}
      </Container>
    </section>
  );
}
