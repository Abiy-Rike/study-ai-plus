"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Cpu,
  RefreshCw,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShieldCheck,
  Check,
  Sparkles,
  Info,
} from "lucide-react";
import type { GeminiModelInfo } from "@/lib/ai/model-manager";

interface GeminiModelSelectorProps {
  connected: boolean;
  onModelChanged?: (modelId: string) => void;
}

export function GeminiModelSelector({ connected, onModelChanged }: GeminiModelSelectorProps) {
  const [availableModels, setAvailableModels] = useState<GeminiModelInfo[]>([]);
  const [activeModel, setActiveModel] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [autoSelectFree, setAutoSelectFree] = useState(true);
  const freeModels = availableModels.filter(m => m.isFreeTierEligible);
  const [usage, setUsage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    latencyMs?: number;
    error?: string;
    modelUsed?: string;
  } | null>(null);

  const { toast } = useToast();

  const loadModels = useCallback(async (forceRefresh: boolean = false) => {
    if (!connected) { setAvailableModels([]); setSelectedModel(""); setActiveModel(""); setTestResult(null); return; }

    if (forceRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const res = await fetch(`/api/ai/models${forceRefresh ? "?refresh=true" : ""}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setAvailableModels(data.availableModels || []);
        setActiveModel(data.activeModel || "");
        setSelectedModel(data.activeModel || "");
        setAutoSelectFree(data.autoSelectFree === true);
        setUsage(`Estimated requests today for the active model: ${data.requestsToday || 0}. Last rate-limit error: ${data.lastError || 'None recorded'}`);
      } else {
        setAvailableModels([]);
        setSelectedModel("");
        setActiveModel("");
        setUsage((await res.json()).error || "Model discovery failed.");
      }
    } catch (err) {
      setAvailableModels([]); setSelectedModel(""); setActiveModel("");
      setUsage("Could not load models. Please refresh and try again.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [connected]);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const handleTestModel = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/ai/models/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: selectedModel, autoSelectFree }),
      });

      const data = await res.json();
      setTestResult(data);

      if (data.success) {
        toast({
          title: "Model Verified",
          description: `${data.modelUsed || selectedModel} responded successfully in ${data.latencyMs}ms.`,
        });
      } else {
        toast({
          title: "Model Test Failed",
          description: data.error || "Could not reach this model. Try an alternative model.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        error: err.message || "Network test failed.",
        modelUsed: selectedModel,
      });
      toast({
        title: "Test Connection Error",
        description: err.message || "Network failure during test.",
        variant: "destructive",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveSelection = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/ai/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: selectedModel, autoSelectFree }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setActiveModel(selectedModel);
        if (typeof window !== "undefined") {
          localStorage.setItem("studyai_preferred_gemini_model", selectedModel);
        }
        toast({
          title: "Model Preference Saved",
          description: autoSelectFree ? `Automatic routing enabled across ${freeModels.length} eligible models.` : `All AI features will now use ${selectedModel}.`,
        });
        if (onModelChanged) onModelChanged(selectedModel);
      } else {
        toast({
          title: "Save Failed",
          description: data.error || "Could not save model preference.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Save Error",
        description: err.message || "Failed to update preferred model.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!connected) {
    return (
      <Card className="rounded-2xl border shadow-sm bg-card/60">
        <CardHeader>
          <CardTitle className="text-xl font-headline font-bold flex items-center gap-2">
            <Cpu className="w-5 h-5 text-primary" />
            <span>Gemini AI Usage &amp; Model Settings</span>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Connect your Gemini API key above to view and choose from the models authorized for your account.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border shadow-sm bg-card">
      <CardHeader className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-secondary">
            AI Engine Configuration
          </span>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[11px] font-mono bg-primary/5 text-primary border-primary/20">
              {autoSelectFree ? `Auto pool · ${freeModels.length} models` : `Manual · ${activeModel || "No verified model"}`}
            </Badge>
          </div>
        </div>
        <CardTitle className="text-xl font-headline font-bold flex items-center gap-2">
          <Cpu className="w-5 h-5 text-primary" />
          <span>Gemini AI Usage &amp; Model Settings</span>
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Select and test which Google Gemini model powers your Study AI+ tutoring, summaries, quizzes, and code assistance.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 pt-2">
        <label className="flex items-center justify-between gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <span><span className="block text-sm font-semibold text-primary">Auto-Select &amp; Rotate Free Models</span>
            <span className="block text-xs text-muted-foreground mt-1">Try each eligible model once when quota limits or temporary overload prevent an answer. Save Selection to apply changes.</span></span>
          <input type="checkbox" className="h-5 w-5 accent-primary" checked={autoSelectFree}
            disabled={isLoading || isRefreshing || isSaving || isTesting || !freeModels.length}
            onChange={e => { setAutoSelectFree(e.target.checked); setTestResult(null); if (e.target.checked) setSelectedModel(freeModels[0]?.id || ''); }} />
        </label>
        <p className="text-xs">{usage}</p>
        {isLoading ? (
          <div className="p-8 text-center space-y-3">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
            <p className="text-xs text-muted-foreground">Discovering available models for your Gemini key...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {availableModels.length === 0 && <p className="text-sm text-muted-foreground">No verified free-tier text models are available for this key. Try Refresh Models or check your key in AI Settings.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableModels.map((m) => {
                const isSelected = selectedModel === m.id;
                const isInAutoPool = autoSelectFree && m.isFreeTierEligible;
                const isActive = activeModel === m.id;

                return (
                  <div
                    key={m.id}
                    role="button" tabIndex={0}
                    aria-pressed={isSelected || isInAutoPool}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!isSaving && !isTesting && !isRefreshing) { setAutoSelectFree(false); setSelectedModel(m.id); setTestResult(null); } } }}
                    onClick={() => { if (!isSaving && !isTesting && !isRefreshing) { setAutoSelectFree(false); setSelectedModel(m.id); setTestResult(null); } }}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected || isInAutoPool
                        ? "border-primary bg-primary/5 ring-1 ring-primary/40 shadow-xs"
                        : "border-border/80 bg-card hover:bg-muted/40 hover:border-border"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-foreground">{m.displayName}</span>
                          {isActive && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/20">
                              Active
                            </span>
                          )}
                          {isInAutoPool && <Badge variant="outline">Auto-Pool</Badge>}
                          {m.isFreeTierEligible && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/20">
                              Free-Tier Eligible
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-muted-foreground truncate">{m.id}</p>
                        <p className="text-xs text-muted-foreground/90 line-clamp-2 mt-1">
                          {m.description}
                        </p>
                      </div>

                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected || isInAutoPool
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40"
                        }`}
                      >
                        {(isSelected || isInAutoPool) && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                    </div>

                    {/* Capability Tags */}
                    <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-border/40">
                      {m.capabilities.map((cap) => (
                        <span
                          key={cap}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium"
                        >
                          {cap}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Test Feedback Alert */}
            {testResult && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  testResult.success
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                    : "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  {testResult.success ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  )}
                  <span>
                    {testResult.success
                      ? `Inference test passed (${testResult.modelUsed}). Response time: ${testResult.latencyMs}ms.`
                      : `Inference test failed: ${testResult.error}`}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Free Tier Info */}
        <div className="p-3 rounded-xl bg-muted/40 border border-border/60 text-xs text-muted-foreground flex items-center gap-2">
          <Info className="w-4 h-4 text-secondary shrink-0" />
          <span>
            Other apps sharing your Google project also use its quota. Local counts are estimates. Check billing in AI Studio before using a billing-enabled project.
          </span>
        </div>
      </CardContent>

      <CardFooter className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => loadModels(true)}
          disabled={isRefreshing || isLoading || isSaving || isTesting}
          className="text-xs"
        >
          {isRefreshing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          )}
          Refresh Models
        </Button>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleTestModel}
            disabled={isTesting || isLoading || isRefreshing || isSaving || !selectedModel}
            className="text-xs"
          >
            {isTesting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <Zap className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
            )}
            {autoSelectFree ? "Test Auto-Pool" : "Test Model"}
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleSaveSelection}
            disabled={isSaving || isLoading || isRefreshing || isTesting || !selectedModel}
            className="text-xs font-semibold"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <Check className="w-3.5 h-3.5 mr-1.5" />
            )}
            Save Selection
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
