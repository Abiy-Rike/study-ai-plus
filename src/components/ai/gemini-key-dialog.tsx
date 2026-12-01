"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import {
  Sparkles,
  ExternalLink,
  Eye,
  EyeOff,
  ClipboardPaste,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Key,
} from "lucide-react";

interface GeminiKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function GeminiKeyDialog({
  open,
  onOpenChange,
  onSuccess,
}: GeminiKeyDialogProps) {
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setError(null);
      setSuccessInfo(null);

    }
  }, [open]);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setApiKey(text.trim());
        setError(null);
      }
    } catch {
      toast({
        title: "Clipboard Access",
        description: "Please manually paste your key into the field.",
      });
    }
  };

  const handleVerifyAndActivate = async () => {
    if (!apiKey.trim()) {
      setError("Please enter a valid Gemini API key.");
      return;
    }

    setIsValidating(true);
    setError(null);
    setSuccessInfo(null);

    try {
      const res = await fetch("/api/ai/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.message || data.error || "Failed to validate key.");
        return;
      }

      setSuccessInfo(data.message || "Gemini AI activated successfully!");
      setApiKey("");
      toast({
        title: "AI Assistant Connected",
        description: data.message || "Your Gemini AI key is verified and safely stored.",
      });

      setTimeout(() => {
        onOpenChange(false);
        if (onSuccess) onSuccess();
      }, 1200);
    } catch (err: any) {
      setError(err.message || "Network error. Please try again.");
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-6 bg-card border shadow-2xl rounded-2xl">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <DialogTitle className="text-2xl font-bold font-headline text-foreground">
                Connect Your AI Learning Assistant
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground mt-0.5">
                Connect your own Gemini API key to activate Study AI+ intelligent learning tools.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Quick instructions banner */}
          <div className="p-3.5 rounded-xl bg-muted/60 border border-border/80 text-xs text-muted-foreground space-y-2">
            <div className="font-semibold text-foreground flex items-center justify-between">
              <span>How to get your free key:</span>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                Get My Gemini API Key
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <ol className="list-decimal list-inside space-y-1 pl-1">
              <li>Click &quot;Get My Gemini API Key&quot; to open Google AI Studio in a new tab.</li>
              <li>Sign in with your Google account and click &quot;Create API key&quot;.</li>
              <li>Choose a free-tier project and paste its key below. Google may charge for requests made with a billing-enabled project.</li>
            </ol>
          </div>

          {/* Key Input */}
          <div className="space-y-2">
            <Label htmlFor="gemini-key-input" className="text-sm font-medium">
              Gemini API Key
            </Label>
            <div className="relative flex items-center">
              <Input
                id="gemini-key-input"
                type={showKey ? "text" : "password"}
                placeholder="AIzaSy..."
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setError(null);
                }}
                disabled={isValidating}
                className="pr-20 font-mono text-sm h-11 bg-background"
              />
              <div className="absolute right-1 flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handlePaste}
                  title="Paste from clipboard"
                  className="h-8 px-2 text-muted-foreground hover:text-foreground"
                >
                  <ClipboardPaste className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowKey(!showKey)}
                  title={showKey ? "Hide key" : "Show key"}
                  className="h-8 px-2 text-muted-foreground hover:text-foreground"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>

          {/* Security Assurance */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="w-4 h-4 text-secondary shrink-0" />
            <span>
              Your key is encrypted on the server in an HTTP-only secure session. It is never exposed in client bundles or public storage.
            </span>
          </div>

          {/* Error Message */}
          {error && (
            <Alert variant="destructive" className="py-2.5">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle className="text-sm font-semibold">Connection Issue</AlertTitle>
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          {/* Success Message */}
          {successInfo && (
            <Alert className="py-2.5 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <AlertTitle className="text-sm font-semibold">Connected!</AlertTitle>
              <AlertDescription className="text-xs">{successInfo}</AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isValidating}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleVerifyAndActivate}
            disabled={isValidating || !apiKey.trim()}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-5 shadow-md"
          >
            {isValidating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Verifying Key...
              </>
            ) : (
              <>
                <Key className="w-4 h-4 mr-2" />
                Verify & Activate
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
