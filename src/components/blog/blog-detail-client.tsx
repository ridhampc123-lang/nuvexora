"use client";

import React from "react";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { CTA } from "@/components/sections";
import { usePublicBlogBySlugQuery } from "@/hooks/use-api-queries";
import { ArrowLeft, ArrowRight, Clock, User, Share2, Tag, BookOpen } from "lucide-react";
import { toast } from "sonner";
import type { BlogPost } from "@/types/blog";

interface BlogDetailClientProps {
  slug: string;
  initialPost?: BlogPost;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[2] && match[3]) {
      parts.push(
        <Link
          key={`link-${keyCounter++}`}
          href={match[3]}
          className="text-blue-400 hover:text-blue-300 underline underline-offset-4 font-semibold"
        >
          {match[2]}
        </Link>
      );
    } else if (match[4]) {
      parts.push(
        <strong key={`strong-${keyCounter++}`} className="text-white font-semibold">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      parts.push(
        <code
          key={`code-${keyCounter++}`}
          className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-blue-300 font-mono text-xs"
        >
          {match[5]}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export function BlogDetailClient({ slug, initialPost }: BlogDetailClientProps) {
  const { data: dbBlog, isLoading } = usePublicBlogBySlugQuery(slug);
  const blog = dbBlog || initialPost;

  const handleShare = () => {
    if (typeof window !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Article link copied to clipboard!");
    }
  };

  if (isLoading && !blog) {
    return (
      <main className="py-12 sm:py-16 lg:py-20 bg-slate-950 text-white min-h-screen relative overflow-hidden">
        <Container size="medium" className="relative z-10 space-y-8 animate-pulse">
          <div className="h-6 w-32 bg-slate-900 rounded-lg" />
          <div className="h-10 w-3/4 bg-slate-900 rounded-2xl" />
          <div className="h-6 w-1/2 bg-slate-900/60 rounded-xl" />
          <div className="h-72 w-full bg-slate-900/70 rounded-3xl" />
        </Container>
      </main>
    );
  }

  if (!blog) {
    return (
      <main className="py-20 sm:py-28 bg-slate-950 text-white min-h-screen relative flex items-center justify-center">
        <Container size="small" className="text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-400">
            <BookOpen className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Article Not Found</h1>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            The publication you are requesting does not exist or has not been approved for public release.
          </p>
          <div>
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-lg shadow-blue-600/25"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to All Publications</span>
            </Link>
          </div>
        </Container>
      </main>
    );
  }

  const authorName =
    typeof blog.author === "string"
      ? blog.author
      : blog.author?.name || "Softverra Engineering Team";
  const publishedDate = new Date(blog.publishedAt || blog.createdAt || "2026-12-01").toLocaleDateString("en-IN", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const renderContent = (content: string) => {
    if (!content) return null;
    const blocks = content.split("\n\n");
    return blocks.map((block, index) => {
      const trimmed = block.trim();
      if (!trimmed) return null;

      if (trimmed.startsWith("### ")) {
        return (
          <h3 key={index} className="text-xl sm:text-2xl font-extrabold text-white pt-6 pb-2 border-b border-slate-800/80">
            {trimmed.replace("### ", "")}
          </h3>
        );
      }

      if (trimmed.startsWith("## ")) {
        return (
          <h2 key={index} className="text-2xl sm:text-3xl font-extrabold text-white pt-8 pb-3 border-b border-slate-800">
            {trimmed.replace("## ", "")}
          </h2>
        );
      }

      if (trimmed.startsWith("```")) {
        const codeText = trimmed.replace(/^```[a-z]*\n?/, "").replace(/```$/, "");
        return (
          <div key={index} className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 font-mono text-xs sm:text-sm text-blue-300 overflow-x-auto shadow-inner my-4">
            <pre className="whitespace-pre">{codeText}</pre>
          </div>
        );
      }

      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        const items = trimmed.split("\n").filter((l) => l.trim().startsWith("- ") || l.trim().startsWith("* "));
        return (
          <ul key={index} className="space-y-2 list-disc list-inside text-slate-300 my-4 text-sm sm:text-base">
            {items.map((item, itemIdx) => (
              <li key={itemIdx} className="leading-relaxed">
                {renderInlineMarkdown(item.replace(/^[-*]\s+/, ""))}
              </li>
            ))}
          </ul>
        );
      }

      return (
        <p key={index} className="text-slate-300 text-sm sm:text-base leading-relaxed my-4">
          {renderInlineMarkdown(trimmed)}
        </p>
      );
    });
  };

  return (
    <>
      <main className="py-12 sm:py-16 lg:py-20 bg-slate-950 text-white min-h-screen relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-blue-600/10 blur-[150px] pointer-events-none" />

        <Container size="medium" className="relative z-10">
          <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-xs text-slate-400">
            <Link href="/" className="hover:text-white transition-colors">Home</Link>
            <span aria-hidden="true">/</span>
            <Link href="/blog" className="hover:text-white transition-colors">Blog</Link>
            <span aria-hidden="true">/</span>
            <span className="text-blue-400 truncate">{blog.title}</span>
          </nav>

          <div className="space-y-6 mb-10">
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-3.5 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-bold uppercase tracking-wider">
                {blog.category || "Technical Publication"}
              </span>
              <span className="flex items-center text-xs text-slate-400 font-mono">
                <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                {blog.readTime || "5 min read"}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
              {blog.title}
            </h1>

            {(blog.summary || blog.excerpt) && (
              <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
                {blog.summary || blog.excerpt}
              </p>
            )}

            <div className="pt-6 border-t border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-white text-sm">{authorName}</div>
                  <div className="text-xs text-slate-400 font-mono">Published on {publishedDate}</div>
                </div>
              </div>

              <button
                onClick={handleShare}
                aria-label="Share article link"
                className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">Share</span>
              </button>
            </div>
          </div>

          {blog.coverImage && (
            <div className="relative w-full h-[300px] sm:h-[450px] rounded-3xl overflow-hidden mb-12 border border-slate-800 shadow-2xl bg-slate-950">
              <img
                src={blog.coverImage}
                alt={blog.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-60" />
            </div>
          )}

          <article className="prose prose-invert max-w-none text-slate-300 leading-relaxed">
            {renderContent(blog.content)}
          </article>

          {Array.isArray(initialPost?.relatedServices) && initialPost.relatedServices.length > 0 && (
            <div className="mt-12 p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
              <h2 className="text-base font-bold text-white">Related Softverra Services</h2>
              <div className="flex flex-wrap gap-3">
                {initialPost.relatedServices.map((svc) => (
                  <Link
                    key={svc.href}
                    href={svc.href}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-300 text-xs font-bold transition-colors"
                  >
                    <span>{svc.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ))}
                <Link
                  href="/book-consultation"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors"
                >
                  <span>Book Technical Consultation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {Array.isArray(blog.tags) && blog.tags.length > 0 && (
            <div className="mt-10 pt-8 border-t border-slate-800">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Topic Categories</div>
              <div className="flex flex-wrap gap-2">
                {blog.tags.map((tag: string) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-mono bg-slate-900 border border-slate-800 text-slate-300"
                  >
                    <Tag className="w-3 h-3 text-blue-400" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-12 pt-8 border-t border-slate-800 flex items-center justify-between">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to All Articles</span>
            </Link>
          </div>
        </Container>
      </main>
      <CTA />
    </>
  );
}
