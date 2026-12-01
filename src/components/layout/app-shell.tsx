"use client";

import { useState, useEffect } from "react";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { MainNav } from "./main-nav";
import { UserNav } from "./user-nav";
import { Sparkles, Key, Search, WifiOff, ShieldCheck, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useGeminiConnection } from "@/hooks/use-gemini-connection";
import { GeminiKeyDialog } from "@/components/ai/gemini-key-dialog";
import { GlobalSearchDialog } from "./global-search-dialog";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { connected, checkConnection } = useGeminiConnection();
  const [keyDialogOpen, setKeyDialogOpen] = useState(false);
  const [searchDialogOpen, setSearchDialogOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsOnline(navigator.onLine);
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);

      // Keyboard shortcut for Cmd+K / Ctrl+K search
      const handleKeyDown = (e: KeyboardEvent) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "k") {
          e.preventDefault();
          setSearchDialogOpen((prev) => !prev);
        }
      };
      window.addEventListener("keydown", handleKeyDown);

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, []);

  return (
    <SidebarProvider defaultOpen>
      <Sidebar className="border-r border-sidebar-border bg-sidebar-background">
        <SidebarHeader className="p-4 border-b border-sidebar-border">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
              <Sparkles className="w-5 h-5 text-accent" />
            </div>
            <div className="flex flex-col">
              <span className="font-headline font-bold text-lg text-sidebar-foreground tracking-tight leading-none">
                Study <span className="text-secondary">AI+</span>
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-sidebar-foreground/60 mt-0.5">
                V2.0 Academic
              </span>
            </div>
          </Link>
        </SidebarHeader>

        <SidebarContent className="p-2 overflow-y-auto">
          <MainNav />
        </SidebarContent>

        <SidebarFooter className="p-3 border-t border-sidebar-border">
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-sidebar-accent/40 text-[11px] text-sidebar-foreground/75">
            <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="truncate">IndexedDB Local-First</span>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="bg-background">
        {/* Sticky Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-8 border-b border-border/70 bg-background/85 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <SidebarTrigger className="md:hidden" />
            {/* Universal Quick Search Trigger */}
            <button
              onClick={() => setSearchDialogOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-muted/60 hover:bg-muted text-xs text-muted-foreground border border-border/80 transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="hidden sm:inline">Search Library...</span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] bg-background border px-1.5 py-0.5 rounded shadow-xs">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {/* Offline Status indicator */}
            {!isOnline && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-medium">
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Offline Mode</span>
              </div>
            )}

            {/* AI Connection Status Pill */}
            <button
              onClick={() => setKeyDialogOpen(true)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                connected
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                  : "bg-primary/10 border-primary/30 text-primary hover:bg-primary/20"
              }`}
            >
              {connected ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Gemini AI Active</span>
                </>
              ) : (
                <>
                  <Key className="w-3.5 h-3.5" />
                  <span>Connect Gemini AI</span>
                </>
              )}
            </button>

            {/* User Dropdown */}
            <UserNav />
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          {children}
        </main>
      </SidebarInset>

      {/* Global Modals */}
      <GeminiKeyDialog
        open={keyDialogOpen}
        onOpenChange={setKeyDialogOpen}
        onSuccess={() => checkConnection()}
      />
      <GlobalSearchDialog
        open={searchDialogOpen}
        onOpenChange={setSearchDialogOpen}
      />
    </SidebarProvider>
  );
}
