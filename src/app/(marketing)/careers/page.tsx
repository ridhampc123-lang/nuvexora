"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Section, SectionTitle, Container, CTA } from "@/components/sections";
import { getPublicOpenPositions } from "@/lib/api/recruitment-api";
import { ArrowRight, Briefcase, Clock, Loader2, MapPin } from "lucide-react";

interface PublicCareerItem {
  title: string;
  department: string;
  location: string;
  employmentType: string;
  workArrangement: string;
  experienceRequirement: string;
  applicationDeadline?: string | null;
  applicationToken: string;
  description?: string;
}

export default function CareersPage() {
  const [jobs, setJobs] = useState<PublicCareerItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPublicOpenPositions()
      .then((list) => setJobs(list))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Section>
      <SectionTitle
        as="h1"
        eyebrow="Careers"
        title="Build the next generation of product experiences."
        description="We hire sharp thinkers who care about craft, systems, and outcomes."
      />
      <Container className="mt-8 space-y-6">
        {loading ? (
          <div className="py-12 text-center text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
            <p className="text-sm">Loading open roles...</p>
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-8 rounded-2xl border border-border bg-card text-center text-muted-foreground text-sm">
            There are currently no open public positions listed. Check back soon or reach out via our contact page.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {jobs.map((job) => (
              <div
                key={job.applicationToken}
                className="p-6 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between gap-4 hover:border-blue-500/50 transition-all"
              >
                <div className="space-y-2.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                    {job.department}
                  </span>
                  <h3 className="text-xl font-extrabold text-foreground">{job.title}</h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location} ({job.workArrangement})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="w-3.5 h-3.5" />
                      {job.employmentType}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {job.experienceRequirement}
                    </span>
                  </div>
                  {job.description && (
                    <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                      {job.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-border/60 flex items-center justify-end">
                  <Link
                    href={`/careers/apply/${job.applicationToken}`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors"
                  >
                    <span>Apply Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Container>
      <CTA />
    </Section>
  );
}
