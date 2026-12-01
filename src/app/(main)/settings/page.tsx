"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  Key,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Unlink,
} from "lucide-react";
import { useGeminiConnection } from "@/hooks/use-gemini-connection";
import { GeminiKeyDialog } from "@/components/ai/gemini-key-dialog";
import { GeminiModelSelector } from "@/components/ai/gemini-model-selector";

export default function AiSettingsPage() {
  const { connected, source, maskedKey, model, checkConnection, disconnect } = useGeminiConnection();
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();

  const handleDisconnect = async () => {
    await disconnect();
    toast({
      title: "AI Key Disconnected",
      description: "Your session key has been removed from this browser.",
    });
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="pb-2 border-b border-border/60">
        <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
          <Key className="w-8 h-8 text-primary" />
          <span>AI Settings (BYOK)</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your personal Google Gemini AI API credentials and connectivity.
        </p>
      </div>

      {/* Main Connection Status Card */}
      <Card className="rounded-2xl border shadow-sm bg-card">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-secondary">
              Active Provider
            </span>
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1 ${
                connected
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30"
              }`}
            >
              {connected ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" /> Not Connected
                </>
              )}
            </span>
          </div>
          <CardTitle className="text-xl font-headline font-bold">
            Google Gemini Generative AI
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Fast, multimodal reasoning for academic explanations, flashcards, summaries, and quizzes.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          {connected ? (
            <div className="p-4 rounded-xl bg-muted/40 border border-border/80 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-semibold">Active Key:</span>
                <span className="font-mono text-foreground font-bold">{maskedKey || "Configured"}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-semibold">Connection Source:</span>
                <span className="font-medium text-secondary">
                  {source === "user_provided" ? "Your Custom Gemini Key" : "System Environment Key"}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-semibold">Active Model:</span>
                <span className="font-mono text-foreground font-bold">{model || "No verified model"}</span>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-muted/40 border border-border/80 text-xs text-muted-foreground space-y-2">
              <p>
                No active personal Gemini key detected. Connect your free API key from Google AI Studio to unlock full AI functionality.
              </p>
            </div>
          )}

          {/* Security Notice */}
          <div className="p-3.5 rounded-xl bg-secondary/10 border border-secondary/20 flex items-center gap-2.5 text-xs text-secondary font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Your API key is stored encrypted on the server in an HTTP-only secure cookie. It is never exposed in client bundles or public storage.
            </span>
          </div>
        </CardContent>

        <CardFooter className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            Google AI Studio Key Manager <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex items-center gap-2">
            {connected && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDisconnect}
                className="text-xs text-destructive hover:bg-destructive/10"
              >
                <Unlink className="w-3.5 h-3.5 mr-1.5" /> Disconnect Key
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => setDialogOpen(true)}
              className="bg-primary text-primary-foreground font-semibold shadow-sm text-xs"
            >
              <Key className="w-3.5 h-3.5 mr-1.5" />
              {connected ? "Change API Key" : "Connect Gemini Key"}
            </Button>
          </div>
        </CardFooter>
      </Card>

      {/* Dynamic Gemini Model Selection Section */}
      <GeminiModelSelector
        connected={connected}
        onModelChanged={() => checkConnection()}
      />

      <GeminiKeyDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={() => checkConnection()}
      />
    </div>
  );
}
