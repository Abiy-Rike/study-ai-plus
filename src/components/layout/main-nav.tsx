"use client";

import { endGoogleSession } from "@/lib/auth-logout";
import { clearGeminiConnection } from "@/hooks/use-gemini-connection";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Brain,
  Layers,
  MessageCircleQuestion,
  Wand2,
  Sparkles,
  FileText,
  CalendarCheck,
  BookOpen,
  History,
  BarChart3,
  Key,
  Database,
  User,
  LogOut,
  FolderKanban,
  Code2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavSection {
  title?: string;
  items: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const navSections: NavSection[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "AI Learning",
    items: [
      { href: "/ask-mr-know/chat", label: "Ask Mr Know", icon: MessageCircleQuestion },
      { href: "/flashcards", label: "Smart Flashcards", icon: Layers },
      { href: "/quiz-session/new", label: "Quiz Generator", icon: Brain },
      { href: "/knowledge-base/manage", label: "AI Summaries", icon: FolderKanban },
      { href: "/code-wiz", label: "Code Wiz", icon: Wand2 },
      { href: "/interactive-tutor/select", label: "Interactive Tutor", icon: Sparkles },
    ],
  },
  {
    title: "My Learning",
    items: [
      { href: "/notes", label: "Study Notes", icon: FileText },
      { href: "/planner", label: "Study Planner", icon: CalendarCheck },
      { href: "/library", label: "Learning Library", icon: BookOpen },
      { href: "/history", label: "Completed Quizzes", icon: History },
    ],
  },
  {
    title: "Progress & Account",
    items: [
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/settings", label: "AI Settings (BYOK)", icon: Key },
      { href: "/settings/data", label: "Data Management", icon: Database },
      { href: "/profile", label: "My Profile", icon: User },
    ],
  },
];

export function MainNav() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await clearGeminiConnection();
      await endGoogleSession();
    } catch {
      window.alert("Could not disconnect Gemini before signing out. Check your connection and retry.");
      return;
    }
    if (typeof window !== "undefined") {
      // Clear active auth session without wiping IndexedDB history
      localStorage.removeItem("isLoggedIn");
      // Clear active temporary session pointers
      localStorage.removeItem("activeTutorSession");
      localStorage.removeItem("activeFlashcardSession");
      localStorage.removeItem("activeDynamicTutorSessionNew");
      localStorage.removeItem("activeAskMrKnowSession");
      localStorage.removeItem("activeCodeTeachingSession");
      localStorage.removeItem("activeCodeWizSession");
      window.dispatchEvent(new Event("storage"));
    }
    router.push("/");
  };

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  return (
    <nav className="flex flex-col gap-6 py-2 px-1">
      {navSections.map((section, idx) => (
        <div key={idx} className="space-y-1">
          {section.title && (
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-sidebar-foreground/50">
              {section.title}
            </p>
          )}
          <div className="space-y-1">
            {section.items.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Button
                  key={item.href}
                  variant="ghost"
                  size="sm"
                  asChild
                  className={cn(
                    "w-full justify-start text-xs font-medium h-9 px-3 rounded-lg transition-colors",
                    active
                      ? "bg-sidebar-accent text-sidebar-foreground font-semibold shadow-sm"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                  )}
                >
                  <Link href={item.href}>
                    <Icon className={cn("w-4 h-4 mr-2.5 shrink-0", active ? "text-accent" : "opacity-80")} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </Button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="pt-2 border-t border-sidebar-border mt-auto">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="w-full justify-start text-xs text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground h-9 px-3"
        >
          <LogOut className="w-4 h-4 mr-2.5 text-destructive shrink-0" />
          <span>Log Out</span>
        </Button>
      </div>
    </nav>
  );
}
