"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Sparkles,
  ArrowRight,
  Brain,
  Layers,
  GraduationCap,
  MessageCircleQuestion,
  Code2,
  DatabaseZap,
  CalendarCheck,
  BarChart3,
  BookOpen,
  ShieldCheck,
  WifiOff,
  Key,
  CheckCircle2,
  Menu,
  X,
  ChevronRight,
  Sparkle,
} from "lucide-react";
import { KnowledgeUniverseHero } from "@/components/three/knowledge-universe-hero";

export default function ModernHomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-secondary/20 selection:text-secondary">
      {/* 4.1 Sticky Translucent Navigation */}
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto px-4 md:px-8 h-18 flex items-center justify-between">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-md transition-transform group-hover:scale-105">
              <Sparkles className="w-5 h-5 text-accent" />
            </div>
            <div className="flex flex-col">
              <span className="font-headline font-bold text-xl tracking-tight text-foreground leading-none">
                Study <span className="text-secondary">AI+</span>
              </span>
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground mt-0.5">
                Academic Edition
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <Link href="#features" className="hover:text-foreground transition-colors">
              Features
            </Link>
            <Link href="#how-it-works" className="hover:text-foreground transition-colors">
              How It Works
            </Link>
            <Link href="#benefits" className="hover:text-foreground transition-colors">
              Why Study AI+
            </Link>
            <Link href="#faq" className="hover:text-foreground transition-colors">
              FAQ
            </Link>
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <Button asChild variant="ghost" className="text-sm font-semibold">
              <Link href="/login">Log In</Link>
            </Button>
            <Button asChild className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-5 shadow-sm">
              <Link href="/signup">
                Get Started Free <ArrowRight className="w-4 h-4 ml-1.5" />
              </Link>
            </Button>
          </div>

          {/* Mobile Hamburger Toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </Button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-border bg-background/95 backdrop-blur-xl px-6 py-6 space-y-4 animate-in slide-in-from-top-2">
            <nav className="flex flex-col space-y-3 text-base font-medium">
              <Link
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-muted-foreground hover:text-foreground"
              >
                Features
              </Link>
              <Link
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-muted-foreground hover:text-foreground"
              >
                How It Works
              </Link>
              <Link
                href="#benefits"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-muted-foreground hover:text-foreground"
              >
                Why Study AI+
              </Link>
              <Link
                href="#faq"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 text-muted-foreground hover:text-foreground"
              >
                FAQ
              </Link>
            </nav>
            <div className="pt-4 border-t border-border flex flex-col gap-2.5">
              <Button asChild variant="outline" className="w-full justify-center">
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>Log In</Link>
              </Button>
              <Button asChild className="w-full justify-center bg-primary text-primary-foreground">
                <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>Get Started Free</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 4.2 Hero Section */}
        <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-32 bg-gradient-to-b from-background via-academic-cloud/40 to-background border-b border-border/40">
          <div className="container mx-auto px-4 md:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Left Column: Headlines & CTA */}
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary/10 border border-secondary/20 text-secondary text-xs font-semibold tracking-wide">
                  <Sparkle className="w-3.5 h-3.5 text-accent" />
                  <span>Version 2.0 • Offline-First Academic Learning</span>
                </div>

                <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold font-headline text-foreground tracking-tight leading-[1.12]">
                  Learn Smarter. <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-secondary to-accent">
                    Achieve More.
                  </span> <br />
                  Powered by AI.
                </h1>

                <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto lg:mx-0 font-normal leading-relaxed">
                  Your personal AI-powered learning companion. Create flashcards, practice quizzes, summarize study materials, ask questions, and track your progress — all in one intelligent workspace.
                </p>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                  <Button asChild size="lg" className="w-full sm:w-auto h-13 px-8 text-base bg-primary hover:bg-primary/95 text-primary-foreground font-semibold shadow-lg hover:shadow-primary/20 transition-all">
                    <Link href="/signup">
                      Start Learning Free <ArrowRight className="w-5 h-5 ml-2" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="w-full sm:w-auto h-13 px-7 text-base font-semibold border-border hover:bg-muted/50">
                    <Link href="#features">Explore Features</Link>
                  </Button>
                </div>

                {/* Sub-badges */}
                <div className="pt-6 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-muted-foreground font-medium">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-secondary" />
                    <span>Bring Your Own Gemini Key</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <WifiOff className="w-4 h-4 text-secondary" />
                    <span>Works Offline (Saved Materials)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-secondary" />
                    <span>Encrypted & Private</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Three.js 3D Hero */}
              <div className="lg:col-span-5 h-[380px] md:h-[480px] w-full relative rounded-3xl bg-card/40 backdrop-blur-sm border border-border/60 shadow-xl overflow-hidden flex items-center justify-center">
                <KnowledgeUniverseHero />
              </div>
            </div>
          </div>
        </section>

        {/* 4.3 Feature Showcase */}
        <section id="features" className="py-24 md:py-32 bg-background border-b border-border/50">
          <div className="container mx-auto px-4 md:px-8 space-y-16">
            <div className="text-center max-w-3xl mx-auto space-y-4">
              <h2 className="text-xs uppercase tracking-widest font-bold text-secondary">
                Comprehensive Educational Suite
              </h2>
              <p className="text-3xl md:text-5xl font-extrabold font-headline text-foreground tracking-tight">
                Tools Designed for True Mastery
              </p>
              <p className="text-muted-foreground text-base md:text-lg">
                Study AI+ combines advanced Gemini AI reasoning with cognitive science principles like spaced repetition and active recall.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Feature 1 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <MessageCircleQuestion className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">Ask Mr Know — AI Tutor</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    Engage in contextual, step-by-step academic conversations. Ask questions, explore nuances, and get patient guidance adapted to your level.
                  </CardDescription>
                </CardContent>
              </Card>

              {/* Feature 2 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Layers className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">Smart Flashcards</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    Generate structured flashcards from any document or topic. Study with 3D flip cards powered by the SuperMemo SM-2 spaced repetition scheduler.
                  </CardDescription>
                </CardContent>
              </Card>

              {/* Feature 3 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-accent/20 text-accent-foreground flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Brain className="w-6 h-6 text-foreground" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">AI Quiz Generator</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    Create tailored multiple-choice and short-answer quizzes. Take tests in a distraction-free environment and review mistake explanations.
                  </CardDescription>
                </CardContent>
              </Card>

              {/* Feature 4 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-ai-indigo/15 text-foreground flex items-center justify-center group-hover:scale-110 transition-transform">
                    <DatabaseZap className="w-6 h-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">AI Summaries</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    Distill dense textbooks, research papers, and notes into concise summaries, bullet points, or high-yield exam revision guides.
                  </CardDescription>
                </CardContent>
              </Card>

              {/* Feature 5 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Code2 className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">Code Wiz</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    Inspect, debug, and explain programming code with step-by-step logic breakdown, syntax guidance, and performance optimization.
                  </CardDescription>
                </CardContent>
              </Card>

              {/* Feature 6 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <CalendarCheck className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">Study Planner & Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    Organize your academic goals, task deadlines, and notes by subject. Convert notes into quizzes or flashcard sets with one click.
                  </CardDescription>
                </CardContent>
              </Card>

              {/* Feature 7 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-accent/20 text-accent-foreground flex items-center justify-center group-hover:scale-110 transition-transform">
                    <BarChart3 className="w-6 h-6 text-foreground" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">Learning Analytics</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    Accurate study time tracking, genuine quiz score trends, subject mastery breakdowns, and timezone-aware learning streak measurement.
                  </CardDescription>
                </CardContent>
              </Card>

              {/* Feature 8 */}
              <Card className="hover:shadow-lg transition-all duration-300 border-border/70 hover:border-secondary/40 group">
                <CardHeader className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center group-hover:scale-110 transition-transform">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-xl font-headline font-bold">Personal Learning Library</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    A centralized repository of all your saved flashcards, quizzes, notes, and summaries with instant full-text search and offline availability.
                  </CardDescription>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* 4.4 How It Works (3 Steps) */}
        <section id="how-it-works" className="py-24 bg-academic-cloud/40 border-b border-border/50">
          <div className="container mx-auto px-4 md:px-8 space-y-16">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <h2 className="text-xs uppercase tracking-widest font-bold text-secondary">Simple Setup</h2>
              <p className="text-3xl md:text-4xl font-extrabold font-headline text-foreground">
                How Study AI+ Works
              </p>
              <p className="text-muted-foreground">
                Three effortless steps to transform the way you study and retain information.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
              {/* Step 1 */}
              <div className="bg-card p-8 rounded-2xl border border-border shadow-sm flex flex-col items-center text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl font-headline shadow-md">
                  1
                </div>
                <h3 className="text-xl font-bold font-headline text-foreground">Create Your Free Account</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Register in seconds. Set your educational level, primary subjects of interest, and study goals.
                </p>
              </div>

              {/* Step 2 */}
              <div className="bg-card p-8 rounded-2xl border border-border shadow-sm flex flex-col items-center text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-secondary text-secondary-foreground flex items-center justify-center font-bold text-xl font-headline shadow-md">
                  2
                </div>
                <h3 className="text-xl font-bold font-headline text-foreground">Connect Your Gemini Key</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Paste your Google AI Studio API key. Keys are encrypted server-side and never exposed. Free tier quotas apply directly to your account.
                </p>
              </div>

              {/* Step 3 */}
              <div className="bg-card p-8 rounded-2xl border border-border shadow-sm flex flex-col items-center text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-accent text-accent-foreground flex items-center justify-center font-bold text-xl font-headline shadow-md">
                  3
                </div>
                <h3 className="text-xl font-bold font-headline text-foreground">Learn & Save Automatically</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Generate quizzes, review flashcards, and take notes. All materials are saved locally in your browser for fast, offline access.
                </p>
              </div>
            </div>

            <p className="text-center text-xs text-muted-foreground max-w-xl mx-auto">
              Eligible Gemini free-tier usage depends on Google&apos;s available quotas and terms of service. You control your key at all times.
            </p>
          </div>
        </section>

        {/* 4.5 Learning Benefits & Local-First Philosophy */}
        <section id="benefits" className="py-24 bg-background border-b border-border/50">
          <div className="container mx-auto px-4 md:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary/10 text-secondary text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Local-First Educational Privacy</span>
                </div>
                <h2 className="text-3xl md:text-5xl font-extrabold font-headline text-foreground tracking-tight leading-tight">
                  Your Learning Data Stays in Your Hands
                </h2>
                <p className="text-muted-foreground text-base md:text-lg leading-relaxed">
                  Unlike traditional platforms that lock your notes and records on remote servers, Study AI+ uses browser-grade IndexedDB storage.
                </p>

                <div className="space-y-4 pt-2">
                  <div className="flex items-start gap-3.5">
                    <div className="p-1 rounded-full bg-secondary/15 text-secondary mt-0.5">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground text-sm">Offline-Ready Revision</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">Study your generated flashcards, review quiz answers, and edit notes even when the power or internet cuts out.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="p-1 rounded-full bg-secondary/15 text-secondary mt-0.5">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground text-sm">One-Click Full JSON Export</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">Export your entire learning database anytime to a versioned backup file. You own every flashcard, attempt, and summary.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="p-1 rounded-full bg-secondary/15 text-secondary mt-0.5">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground text-sm">Multilingual & Ethiopian Script Support</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">Full support for Amharic and Ethiopian educational curricula from secondary education to higher university levels.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Decorative Showcase Card */}
              <div className="p-8 rounded-3xl bg-gradient-to-br from-academic-navy via-academic-teal to-academic-navy text-primary-foreground shadow-2xl space-y-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-accent">Active Session Summary</span>
                  <span className="text-xs bg-white/20 px-2.5 py-1 rounded-full font-mono">Status: Connected</span>
                </div>
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10">
                    <p className="text-xs text-white/70">Topic Under Review</p>
                    <p className="text-base font-bold font-headline mt-0.5">Data Structures & Graph Algorithms</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                      <p className="text-xs text-white/70">Cards Mastered</p>
                      <p className="text-2xl font-bold font-headline mt-0.5 text-accent">24 / 30</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                      <p className="text-xs text-white/70">Quiz Accuracy</p>
                      <p className="text-2xl font-bold font-headline mt-0.5 text-emerald-300">92%</p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-white/80 italic text-center">
                  &ldquo;Knowledge increases by sharing, but mastery comes through consistent active review.&rdquo;
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4.6 Frequently Asked Questions */}
        <section id="faq" className="py-24 bg-academic-cloud/30 border-b border-border/50">
          <div className="container mx-auto px-4 md:px-8 max-w-4xl space-y-12">
            <div className="text-center space-y-3">
              <h2 className="text-xs uppercase tracking-widest font-bold text-secondary">Questions & Answers</h2>
              <p className="text-3xl md:text-4xl font-extrabold font-headline text-foreground">
                Frequently Asked Questions
              </p>
              <p className="text-muted-foreground text-sm md:text-base">
                Everything you need to know about Study AI+, Bring Your Own Key, and local storage.
              </p>
            </div>

            <Accordion type="single" collapsible className="w-full space-y-3">
              <AccordionItem value="item-1" className="border rounded-2xl bg-card px-5 py-1">
                <AccordionTrigger className="text-left font-headline font-bold text-base hover:no-underline text-foreground">
                  How does the Bring Your Own Gemini Key model work?
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  Google provides free-tier Gemini API access to developers and learners via Google AI Studio. You simply paste your key into Study AI+. We validate it with minimal quota, encrypt it in a secure HTTP-only server session, and use it exclusively for your AI requests. Your key is never exposed on client devices.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-2" className="border rounded-2xl bg-card px-5 py-1">
                <AccordionTrigger className="text-left font-headline font-bold text-base hover:no-underline text-foreground">
                  Can I continue studying when I don&apos;t have an internet connection?
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  Yes! All previously generated flashcards, quiz questions, mistake explanations, study notes, and summaries are permanently stored in your browser&apos;s IndexedDB database. You can review cards, retake saved quizzes, and edit notes completely offline.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-3" className="border rounded-2xl bg-card px-5 py-1">
                <AccordionTrigger className="text-left font-headline font-bold text-base hover:no-underline text-foreground">
                  How does spaced repetition work in Study AI+?
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  We use an implementation of the SuperMemo SM-2 algorithm. When you rate cards as &quot;Again&quot;, &quot;Hard&quot;, &quot;Good&quot;, or &quot;Easy&quot;, the scheduler calculates optimal intervals based on your past recall history, ensuring you review items right before you are likely to forget them.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-4" className="border rounded-2xl bg-card px-5 py-1">
                <AccordionTrigger className="text-left font-headline font-bold text-base hover:no-underline text-foreground">
                  Is my study data isolated from other users on a shared device?
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  Yes. All local database records are strictly scoped by your authenticated user ID. When you log in as a different user, Study AI+ filters database queries exclusively to your account.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="py-20 md:py-28 bg-gradient-to-r from-academic-navy via-academic-teal to-academic-navy text-primary-foreground text-center relative overflow-hidden">
          <div className="container mx-auto px-4 md:px-8 space-y-6 relative z-10 max-w-3xl mx-auto">
            <h2 className="text-3xl md:text-5xl font-extrabold font-headline tracking-tight">
              Ready to Upgrade Your Academic Performance?
            </h2>
            <p className="text-base md:text-lg text-white/80 max-w-xl mx-auto leading-relaxed">
              Join students and independent learners using Study AI+ to learn faster, test their knowledge, and retain more.
            </p>
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button asChild size="lg" className="w-full sm:w-auto h-13 px-8 text-base bg-accent hover:bg-accent/90 text-accent-foreground font-bold shadow-xl">
                <Link href="/signup">
                  Create Free Account <ArrowRight className="w-5 h-5 ml-2" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto h-13 px-7 text-base font-semibold border-white/30 text-white hover:bg-white/10">
                <Link href="/login">Sign In</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Professional Footer */}
      <footer className="border-t border-border bg-card py-12 text-sm text-muted-foreground">
        <div className="container mx-auto px-4 md:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-secondary" />
            <span className="font-headline font-bold text-base text-foreground">Study AI+</span>
            <span className="text-xs text-muted-foreground ml-2">© {new Date().getFullYear()} Study AI+. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-6 text-xs">
            <Link href="#features" className="hover:text-foreground transition-colors">Features</Link>
            <Link href="#how-it-works" className="hover:text-foreground transition-colors">How It Works</Link>
            <Link href="#benefits" className="hover:text-foreground transition-colors">Privacy & Data</Link>
            <Link href="/login" className="hover:text-foreground transition-colors">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
