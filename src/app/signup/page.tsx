import Link from "next/link";
import { Sparkles, CheckCircle2 } from "lucide-react";
import { SignupForm } from "@/components/auth/signup-form";
import { AcademicSculptureAuth } from "@/components/three/academic-sculpture-auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account | Study AI+",
  description: "Create your free Study AI+ account and experience intelligent, offline-first learning.",
};

export default function SignupPage() {
  return (
    <main className="min-h-screen flex flex-col lg:flex-row bg-background">
      {/* Left Area: 3D Academic Sculpture & Motivational Identity */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-academic-navy via-academic-teal to-academic-navy text-primary-foreground p-12 flex-col justify-between relative overflow-hidden">
        {/* Brand Header */}
        <Link href="/" className="flex items-center gap-2.5 z-10 w-fit">
          <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-accent" />
          </div>
          <span className="font-headline font-bold text-2xl tracking-tight text-white">
            Study <span className="text-accent">AI+</span>
          </span>
        </Link>

        {/* Center 3D Sculpture & Headline */}
        <div className="my-auto z-10 space-y-6 max-w-lg">
          <div className="h-64 w-full relative">
            <AcademicSculptureAuth />
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl md:text-4xl font-extrabold font-headline text-white leading-tight">
              Start Your Journey Toward Academic Excellence.
            </h1>
            <p className="text-white/80 text-sm leading-relaxed">
              Transform textbooks, lectures, and notes into interactive quizzes, structured flashcards, and step-by-step AI tutorials.
            </p>
          </div>

          <div className="space-y-2.5 pt-2 text-xs text-white/90 font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-accent" />
              <span>Free account with local-first IndexedDB database</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-accent" />
              <span>Connect Google Gemini API with zero platform markups</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-accent" />
              <span>Export, backup, and take your notes anywhere</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="z-10 text-xs text-white/60">
          © {new Date().getFullYear()} Study AI+. Built for ambitious learners.
        </div>

        {/* Subtle background glow */}
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-secondary/30 blur-3xl pointer-events-none" />
      </div>

      {/* Right Area: Signup Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 md:p-16 overflow-y-auto">
        <SignupForm />
      </div>
    </main>
  );
}
