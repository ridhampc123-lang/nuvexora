"use client";

import React, { useState, useMemo } from "react";
import { Section, Container, CTA } from "@/components/sections";
import { usePublicBlogsQuery } from "@/hooks/use-api-queries";
import { motion } from "framer-motion";
import Link from "next/link";
import { Clock, ArrowRight, User, Search, Sparkles, BookOpen, Tag } from "lucide-react";
import type { BlogPost } from "@/types/blog";

interface BlogListingClientProps {
  initialPosts: BlogPost[];
}

export function BlogListingClient({ initialPosts }: BlogListingClientProps) {
  const { data: dbBlogs, isLoading } = usePublicBlogsQuery();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const articlesList: Array<BlogPost & { _id?: string; coverImage?: string; createdAt?: string }> = useMemo(() => {
    const liveBlogs = Array.isArray(dbBlogs) ? dbBlogs : [];
    const seenSlugs = new Set(liveBlogs.map((b: { slug?: string }) => b.slug).filter(Boolean));
    const merged = [...liveBlogs];
    for (const post of initialPosts) {
      if (!seenSlugs.has(post.slug)) {
        merged.push(post);
      }
    }
    return merged;
  }, [dbBlogs, initialPosts]);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    articlesList.forEach((blog) => {
      if (blog.category) cats.add(blog.category);
    });
    return ["All", ...Array.from(cats)];
  }, [articlesList]);

  const filteredArticles = useMemo(() => {
    return articlesList.filter((blog) => {
      const matchesCategory = selectedCategory === "All" || blog.category === selectedCategory;
      const summaryText = blog.summary || blog.excerpt || "";
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        q === "" ||
        blog.title?.toLowerCase().includes(q) ||
        summaryText.toLowerCase().includes(q) ||
        blog.category?.toLowerCase().includes(q) ||
        (Array.isArray(blog.tags) && blog.tags.some((t: string) => t.toLowerCase().includes(q)));
      return matchesCategory && matchesSearch;
    });
  }, [articlesList, selectedCategory, searchQuery]);

  const featuredArticle = useMemo(() => {
    if (filteredArticles.length === 0) return null;
    return filteredArticles.find((a) => a.featured) || filteredArticles[0];
  }, [filteredArticles]);

  return (
    <>
      <Section className="py-12 sm:py-16 lg:py-20 bg-slate-950 text-white relative overflow-hidden min-h-screen">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-blue-600/10 blur-[140px] pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[300px] bg-indigo-600/10 blur-[130px] pointer-events-none" />

        <Container size="2xl" className="relative z-10">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold uppercase tracking-wider">
              Softverra Tech Insights
            </span>
            <h1 className="text-white font-extrabold tracking-tight text-3xl sm:text-4xl lg:text-5xl">
              Insights on strategy, engineering, and scale.
            </h1>
            <p className="text-slate-400 text-base sm:text-lg max-w-3xl leading-relaxed">
              Practical engineering guides, software architecture breakdowns, and business automation insights from the Softverra team.
            </p>
          </div>

          {articlesList.length > 0 && (
            <div className="mt-8 mb-12 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-4 rounded-2xl backdrop-blur-xl shadow-xl">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                      selectedCategory === cat
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/25"
                        : "bg-slate-950/60 text-slate-400 hover:text-white hover:bg-slate-800/80 border border-slate-800/50"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[260px]">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  aria-label="Search blog articles"
                  placeholder="Search articles..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all font-mono"
                />
              </div>
            </div>
          )}

          {isLoading && articlesList.length === 0 && (
            <div className="space-y-8 mt-8">
              <div className="animate-pulse bg-slate-900/60 rounded-3xl h-80 border border-slate-800" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="animate-pulse bg-slate-900/50 rounded-3xl h-96 border border-slate-800" />
                ))}
              </div>
            </div>
          )}

          {articlesList.length > 0 && filteredArticles.length === 0 && (
            <div className="text-center py-20 bg-slate-900/40 rounded-3xl border border-slate-800 p-8 max-w-xl mx-auto space-y-4">
              <BookOpen className="w-12 h-12 text-slate-500 mx-auto" />
              <h2 className="text-lg font-bold text-white">No matching articles found</h2>
              <p className="text-xs text-slate-400">
                No published articles matched &ldquo;{searchQuery}&rdquo;. Try selecting &ldquo;All&rdquo; categories or clearing your search query.
              </p>
              <button
                onClick={() => {
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}

          {selectedCategory === "All" && searchQuery === "" && featuredArticle && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mb-16 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 border border-slate-800 hover:border-blue-500/40 transition-all overflow-hidden shadow-2xl group grid grid-cols-1 lg:grid-cols-12 gap-0"
            >
              {featuredArticle.coverImage && (
                <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[420px] overflow-hidden bg-slate-950">
                  <img
                    src={featuredArticle.coverImage}
                    alt={featuredArticle.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-slate-900 via-slate-900/40 to-transparent" />
                  <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/90 text-white text-[11px] font-bold uppercase tracking-wider backdrop-blur-md shadow-md">
                    <Sparkles className="w-3 h-3 text-cyan-300" />
                    <span>Featured Publication</span>
                  </div>
                </div>
              )}

              <div className={`p-8 sm:p-10 lg:p-12 flex flex-col justify-between ${featuredArticle.coverImage ? "lg:col-span-6" : "lg:col-span-12"}`}>
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-bold uppercase tracking-wider">
                      {featuredArticle.category}
                    </span>
                    <span className="flex items-center text-xs text-slate-400 font-mono">
                      <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                      {featuredArticle.readTime || "5 min read"}
                    </span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white mb-4 leading-snug group-hover:text-blue-300 transition-colors">
                    {featuredArticle.title}
                  </h2>

                  <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-6">
                    {featuredArticle.summary || featuredArticle.excerpt}
                  </p>

                  {Array.isArray(featuredArticle.tags) && featuredArticle.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-6">
                      {featuredArticle.tags.slice(0, 3).map((tag: string) => (
                        <span key={tag} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-mono bg-slate-800/80 text-slate-300 border border-slate-700/60">
                          <Tag className="w-2.5 h-2.5 text-blue-400" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-6 border-t border-slate-800 flex items-center justify-between">
                  <div className="flex items-center text-xs text-slate-300 font-medium gap-2">
                    <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-white">
                        {typeof featuredArticle.author === "string"
                          ? featuredArticle.author
                          : "Softverra Engineering Team"}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {new Date(featuredArticle.publishedAt || featuredArticle.createdAt || "2026-12-01").toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/blog/${featuredArticle.slug || featuredArticle._id}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg shadow-blue-600/20 transition-all group-hover:translate-x-1"
                  >
                    <span>Read Article</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </motion.div>
          )}

          {filteredArticles.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredArticles.map((blog, idx: number) => (
                <article
                  key={blog._id || blog.slug || idx}
                  className="group flex flex-col h-full bg-slate-900/60 hover:bg-slate-900/90 rounded-3xl border border-slate-800/90 hover:border-blue-500/40 transition-all duration-300 overflow-hidden shadow-xl relative"
                >
                  {blog.coverImage && (
                    <div className="relative w-full h-48 overflow-hidden bg-slate-950 shrink-0">
                      <img
                        src={blog.coverImage}
                        alt={blog.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  )}
                  <div className="p-7 flex flex-col justify-between flex-1 space-y-5">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-semibold">
                          {blog.category || "Engineering"}
                        </span>
                        <span className="text-slate-400 font-mono">{blog.readTime || "5 min read"}</span>
                      </div>
                      <h2 className="text-xl font-extrabold text-white leading-snug group-hover:text-blue-300 transition-colors">
                        <Link href={`/blog/${blog.slug || blog._id}`}>{blog.title}</Link>
                      </h2>
                      <p className="text-sm text-slate-400 line-clamp-3 leading-relaxed">
                        {blog.summary || blog.excerpt}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
                      <span className="text-slate-400 font-mono">
                        {new Date(blog.publishedAt || blog.createdAt || "2026-12-01").toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      <Link
                        href={`/blog/${blog.slug || blog._id}`}
                        className="inline-flex items-center gap-1.5 font-bold text-blue-400 hover:text-blue-300"
                      >
                        <span>Read More</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </Section>
      <CTA />
    </>
  );
}
