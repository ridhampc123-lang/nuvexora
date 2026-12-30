"use client";

import React, { useCallback, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileCheck2,
  HelpCircle,
  Lock,
  MessageSquare,
  PhoneCall,
  Route,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { CareerAssistanceRegistrationFlow } from "./career-assistance-registration-flow";

const CAREER_CHALLENGES = [
  "Resume not getting shortlisted",
  "Difficulty clearing HR interviews",
  "Technical interview difficulties",
  "Weak communication skills",
  "Lack of practical project experience",
  "Poor portfolio or GitHub presentation",
  "Uncertainty about career direction",
  "Difficulty identifying skill gaps",
];

const SERVICES_PROVIDED = [
  {
    icon: FileCheck2,
    title: "Resume & Profile Review",
    desc: "We check your resume, LinkedIn, and GitHub to spot why applications get skipped.",
  },
  {
    icon: Compass,
    title: "Career Guidance",
    desc: "Clear advice on which job roles match your qualification and current experience.",
  },
  {
    icon: UserCheck,
    title: "Interview Preparation Guidance",
    desc: "Practical tips to handle both HR screening questions and technical rounds calmly.",
  },
  {
    icon: Wrench,
    title: "Technical Skill Recommendations",
    desc: "Know exactly which topics or real-world projects you should build next.",
  },
  {
    icon: MessageSquare,
    title: "Communication Guidance",
    desc: "Simple ways to explain your background and projects clearly to interviewers.",
  },
  {
    icon: Route,
    title: "Personalized Improvement Roadmap",
    desc: "A practical step-by-step action plan tailored to your target job role.",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "1",
    title: "Fill Quick Profile",
    desc: "Tap a few options and upload your resume (takes ~2 mins).",
  },
  {
    step: "2",
    title: "Pay ₹299 Once",
    desc: "Safe one-time checkout via Razorpay. No hidden charges.",
  },
  {
    step: "3",
    title: "We Review Your Profile",
    desc: "Our team reads your resume, links, and career challenges.",
  },
  {
    step: "4",
    title: "Our Team Contacts You",
    desc: "We reach out by email, phone, or WhatsApp for your session.",
  },
  {
    step: "5",
    title: "Get Your Roadmap",
    desc: "Receive honest feedback and clear next steps to improve.",
  },
];

const FEE_INCLUDES = [
  "Initial assessment of your background & target role",
  "Resume / profile review (plus LinkedIn / GitHub if shared)",
  "Identification of your career challenges & skill gaps",
  "One personalized 1-on-1 guidance interaction",
  "Initial improvement recommendations you can act on immediately",
];

const FAQ_ITEMS = [
  {
    q: "Who can apply?",
    a: "Students, freshers, unemployed job seekers, and working professionals looking to grow or switch roles can apply.",
  },
  {
    q: "Is this suitable for freshers?",
    a: "Yes. Freshers benefit most because fixing resume mistakes and project framing early saves months of rejected applications.",
  },
  {
    q: "Can experienced candidates apply?",
    a: "Yes. Experienced professionals looking for role clarity, better interview conversion, or a career switch are welcome.",
  },
  {
    q: "Is the registration fee refundable?",
    a: "Yes, under our Refund Policy. You can request a full refund within 48 hours if your review and guidance session have not started, or if we cannot reach you within 14 business days. Duplicate payments are always refunded in full.",
  },
  {
    q: "What happens after payment?",
    a: "As soon as Razorpay verifies your ₹299 payment, you receive a Registration Reference and confirmation email. Your profile enters our review queue immediately.",
  },
  {
    q: "When will the Softverra team contact me?",
    a: "Our team normally reviews your profile and contacts you via email, phone, or WhatsApp within 2 to 4 business days.",
  },
  {
    q: "Does this program guarantee a job?",
    a: "No. Job placement, interview selection, and employment are NOT guaranteed. We provide honest profile review, interview guidance, and improvement recommendations.",
  },
  {
    q: "Are additional paid services compulsory?",
    a: "No. Any additional paid services, extended mentoring, or training are 100% optional, separately disclosed, and require your explicit agreement.",
  },
];

export function CareerAssistanceLanding() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const scrollToRegistration = useCallback(() => {
    const el = document.getElementById("career-assistance-register");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  return (
    <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* A. HERO SECTION */}
      <section className="relative border-b border-slate-200/80 dark:border-slate-800/80 bg-gradient-to-b from-blue-50/60 via-white to-white dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
        <Container className="py-12 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100/80 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 text-xs font-bold">
                  Softverra Career Assistance Program
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-xs font-extrabold">
                  ₹299 – One-Time Payment
                </span>
              </div>

              <h1 className="font-heading text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.12]">
                Your Career. Your Potential.{" "}
                <span className="text-blue-600 dark:text-blue-400">Our Guidance.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed">
                Applying for jobs but not getting shortlisted? Facing difficulties during
                interviews? Not sure which skills you need to improve?
              </p>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                Softverra Technologies helps you find what is holding your profile back, fix your
                resume and interview gaps, and move forward with a clear plan.
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
                <Button
                  type="button"
                  size="lg"
                  onClick={scrollToRegistration}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm sm:text-base px-7 h-12 rounded-xl shadow-md shadow-blue-600/20 cursor-pointer"
                >
                  <span>Get Career Assistance</span>
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Simple 2-minute registration
                  </div>
                  <div>No hidden fees · Verified by Razorpay</div>
                </div>
              </div>

              {/* HIGHLIGHTED PROFESSIONAL CONTACT & JOB-READINESS PROMISE */}
              <div className="rounded-2xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/80 dark:bg-blue-950/40 p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white">
                    Our Professionals Personally Contact You &amp; Guide You Step-by-Step
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    We do not just leave you with a PDF. A real Softverra professional calls you to
                    discuss your situation, fix your weak areas, and help make you properly job-ready.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                  <FileCheck2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Human Resume Review</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                  <UserCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>1-on-1 Guidance Call</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 px-3 py-2.5">
                  <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Private Resume Storage</span>
                </div>
              </div>
            </motion.div>

            {/* Real Hero Photograph */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg bg-slate-100 dark:bg-slate-900">
                <Image
                  src="/images/career-assistance/hero-mentoring.jpg"
                  alt="Senior mentor reviewing a candidate resume and laptop portfolio at Softverra Technologies"
                  width={1200}
                  height={800}
                  priority
                  className="w-full h-[320px] sm:h-[420px] object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-5 sm:p-6 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-300">
                        Softverra Guidance Team
                      </p>
                      <p className="text-sm sm:text-base font-bold">
                        Honest profile review &amp; practical next steps — for ₹299
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-xs font-bold">
                      One-Time Fee
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </Container>
      </section>

      {/* HIGHLIGHT BANNER: PERSONAL CONTACT, DISCUSSION & JOB READINESS */}
      <section className="py-10 sm:py-14 bg-slate-950 text-white border-b border-slate-800">
        <Container>
          <div className="rounded-3xl border border-blue-500/30 bg-gradient-to-r from-blue-950/70 via-slate-900 to-slate-900 p-6 sm:p-10 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" /> Personal Mentor Support
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Our professionals contact you directly to discuss, guide, and make you properly job-ready.
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  After you register, our team personally reviews your background, reaches out to
                  you 1-on-1, discusses what is blocking your selection, and guides you on every
                  practical step needed to become interview-ready and confident.
                </p>
              </div>
              <Button
                type="button"
                size="lg"
                onClick={scrollToRegistration}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-7 h-12 rounded-xl shrink-0 cursor-pointer"
              >
                <span>Get Career Assistance</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                  1. Direct Contact
                </p>
                <p className="text-sm font-bold text-white">Our team reaches out to you</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  We connect with you via call, WhatsApp, or video session so you never feel left
                  alone after registering.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                  2. Deep 1-on-1 Discussion
                </p>
                <p className="text-sm font-bold text-white">We listen &amp; diagnose your gaps</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Discuss your past rejections, resume layout, communication confidence, and
                  technical interview challenges openly.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  3. Job-Ready Direction
                </p>
                <p className="text-sm font-bold text-white">Actionable guidance to get ready</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Walk away with clear corrections for your CV, project presentation, and
                  interview preparation so you become properly job-ready.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* TRUST & CLARITY VISUAL SHOWCASE */}
      <section className="py-14 sm:py-18 border-b border-slate-200/70 dark:border-slate-800/70">
        <Container className="space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 overflow-hidden flex flex-col">
              <Image
                src="/images/career-assistance/resume-review.jpg"
                alt="Detailed resume and portfolio review workspace"
                width={900}
                height={600}
                className="w-full h-56 sm:h-64 object-cover"
              />
              <div className="p-6 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  Step Inside Your Review
                </span>
                <h2 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">
                  We actually read your resume &amp; projects
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  No automated bots or generic templates. Our team checks why recruiters skip your
                  CV and shows you exactly what to fix.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 overflow-hidden flex flex-col">
              <Image
                src="/images/career-assistance/interview-guidance.jpg"
                alt="1-on-1 online career guidance interaction with a mentor"
                width={900}
                height={600}
                className="w-full h-56 sm:h-64 object-cover"
              />
              <div className="p-6 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  Direct Human Interaction
                </span>
                <h2 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">
                  Personal guidance tailored to your goal
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Talk directly with our team to understand your interview mistakes, skill gaps, and
                  the smartest way to target your desired job role.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* B. COMMON CAREER CHALLENGES */}
      <section className="py-14 sm:py-18 bg-slate-50/70 dark:bg-slate-900/20 border-b border-slate-200/70 dark:border-slate-800/70">
        <Container className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
              Common Career Challenges
            </p>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              Are you facing any of these problems?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              You do not have to guess what is going wrong anymore. This program directly addresses:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {CAREER_CHALLENGES.map((challenge) => (
              <div
                key={challenge}
                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 shadow-2xs"
              >
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {challenge}
                </span>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* C. WHAT WE PROVIDE */}
      <section className="py-14 sm:py-18 border-b border-slate-200/70 dark:border-slate-800/70">
        <Container className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
              What We Provide
            </p>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              Everything focused on making you job-ready
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SERVICES_PROVIDED.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.title}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-6 space-y-3 shadow-2xs"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900 flex items-center justify-center text-blue-600">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {service.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {service.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* D. HOW IT WORKS */}
      <section className="py-14 sm:py-18 bg-slate-50/70 dark:bg-slate-900/20 border-b border-slate-200/70 dark:border-slate-800/70">
        <Container className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
              How It Works
            </p>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              5 simple steps from start to guidance
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {HOW_IT_WORKS_STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 space-y-2"
              >
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-extrabold">
                  {s.step}
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{s.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* E. PROGRAM FEE */}
      <section className="py-14 sm:py-18 border-b border-slate-200/70 dark:border-slate-800/70">
        <Container>
          <div className="max-w-4xl mx-auto rounded-3xl border border-blue-200 dark:border-blue-900 bg-gradient-to-br from-blue-50/60 via-white to-slate-50 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 p-6 sm:p-10 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-5 space-y-3 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 pb-6 md:pb-0 md:pr-8">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-blue-600">
                <ShieldCheck className="w-4 h-4" /> One Clear Price
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-heading text-5xl font-extrabold text-slate-950 dark:text-white">
                  ₹299
                </span>
                <span className="text-xs font-semibold text-slate-500">One-Time Fee</span>
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                ₹299 – One-Time Registration &amp; Initial Guidance Fee
              </p>
              <Button
                type="button"
                size="lg"
                onClick={scrollToRegistration}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer mt-2"
              >
                Get Career Assistance
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>

            <div className="md:col-span-7 space-y-3.5">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                What your ₹299 covers
              </h3>
              <ul className="space-y-2.5">
                {FEE_INCLUDES.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                Any additional paid services, extended mentoring, or training are optional, separately
                disclosed, and require your explicit agreement.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* REGISTRATION FLOW SECTION */}
      <section
        id="career-assistance-register"
        className="py-14 sm:py-20 bg-slate-50/70 dark:bg-slate-900/20 border-b border-slate-200/70 dark:border-slate-800/70 scroll-mt-20"
      >
        <Container className="max-w-4xl space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
              Quick Application
            </p>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              Register in 2 minutes
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Just tap the options that match you, upload your resume, and pay ₹299 securely via
              Razorpay Checkout.
            </p>
          </div>

          <CareerAssistanceRegistrationFlow />
        </Container>
      </section>

      {/* F. FAQ SECTION */}
      <section className="py-14 sm:py-18">
        <Container className="max-w-3xl space-y-8">
          <div className="text-center space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">FAQ</p>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-slate-950 dark:text-white">
              Common Questions
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Transparency note: Job placement, interview selection, and employment are not guaranteed.
            </p>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm sm:text-base font-bold text-slate-900 dark:text-white hover:bg-slate-50/70 dark:hover:bg-slate-900/50 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <HelpCircle className="w-4 h-4 text-blue-600 shrink-0" />
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80">
                      <p className="pt-3">{item.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-center pt-4 space-y-4">
            <Button
              type="button"
              size="lg"
              onClick={scrollToRegistration}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
            >
              Get Career Assistance
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-500">
              <span>{siteConfig.name}</span>
              <a href={`mailto:${siteConfig.contactEmail}`} className="hover:underline">
                {siteConfig.contactEmail}
              </a>
              <a
                href={`tel:${siteConfig.contactPhone.replace(/[^\d+]/g, "")}`}
                className="hover:underline"
              >
                {siteConfig.contactPhone}
              </a>
              <Link href="/privacy-policy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:underline">
                Terms &amp; Conditions
              </Link>
              <Link href="/refund-policy" className="hover:underline">
                Refund &amp; Cancellation Policy
              </Link>
              <Link href="/data-deletion" className="hover:underline">
                Data Deletion Request
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
