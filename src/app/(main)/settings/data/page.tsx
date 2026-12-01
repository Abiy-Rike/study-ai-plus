"use client";

import { useState, useEffect } from "react";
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
  Database,
  Download,
  Upload,
  Trash2,
  HardDrive,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  exportAllLearningData,
  importLearningData,
} from "@/lib/db/repository";
import { db } from "@/lib/db";
import { SyncSettings } from '@/components/sync-settings';

export default function DataManagementPage() {
  const { toast } = useToast();

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [storageEstimate, setStorageEstimate] = useState<{ usedMb: number; totalMb: number } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then((est) => {
        const used = Math.round((est.usage || 0) / (1024 * 1024));
        const total = Math.round((est.quota || 0) / (1024 * 1024));
        setStorageEstimate({ usedMb: used, totalMb: total });
      });
    }
  }, []);

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const jsonStr = await exportAllLearningData();
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `StudyAI_Backup_${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Backup Exported Successfully!",
        description: "Your entire learning history has been saved as a JSON backup.",
      });
    } catch (err: any) {
      toast({
        title: "Export Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const text = await file.text();
      const res = await importLearningData(text);

      if (res.success) {
        toast({
          title: "Restore Completed",
          description: res.message,
        });
      } else {
        toast({
          title: "Restore Failed",
          description: res.message,
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Import Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
      e.target.value = "";
    }
  };

  const handleClearAllData = async () => {
    try {
      await db.delete();
      await db.open();
      toast({
        title: "Local Database Reset",
        description: "All local educational records have been wiped.",
      });
      window.location.reload();
    } catch (err: any) {
      toast({ title: "Failed to reset", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="pb-2 border-b border-border/60">
        <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
          <Database className="w-8 h-8 text-primary" />
          <span>Local Data Management & Backups</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Export, restore, and manage your private browser-local educational library.
        </p>
      </div>

      <SyncSettings />
      {/* Storage Health & Info Card */}
      <Card className="rounded-2xl border shadow-sm bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-headline font-bold flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-secondary" />
            <span>Browser Storage Health</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Study AI+ stores all your study cards, quiz records, and notes in IndexedDB.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {storageEstimate ? (
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/80 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Approximate Storage Used:</span>
              <span className="font-mono font-bold text-foreground">
                {storageEstimate.usedMb} MB / {storageEstimate.totalMb} MB
              </span>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Storage estimation active.</p>
          )}

          <div className="p-3 rounded-xl bg-secondary/10 border border-secondary/20 flex items-center gap-2 text-xs text-secondary font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Backups never include API keys or passwords. Your learning data is 100% portable.
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Export & Restore Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Export */}
        <Card className="rounded-2xl border shadow-sm bg-card flex flex-col justify-between">
          <CardHeader className="space-y-1">
            <CardTitle className="text-base font-headline font-bold flex items-center gap-2">
              <Download className="w-5 h-5 text-primary" />
              <span>Export Full Backup</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Download your entire study history (flashcards, quizzes, notes, summaries) as a single JSON file.
            </CardDescription>
          </CardHeader>
          <CardFooter className="pt-4 border-t border-border">
            <Button
              type="button"
              onClick={handleExportBackup}
              disabled={isExporting}
              className="w-full bg-primary text-primary-foreground font-semibold shadow-sm text-xs"
            >
              {isExporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
              Export All Learning Data (.json)
            </Button>
          </CardFooter>
        </Card>

        {/* Import */}
        <Card className="rounded-2xl border shadow-sm bg-card flex flex-col justify-between">
          <CardHeader className="space-y-1">
            <CardTitle className="text-base font-headline font-bold flex items-center gap-2">
              <Upload className="w-5 h-5 text-secondary" />
              <span>Restore from Backup</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Import a previously exported Study AI+ backup file to restore your decks, quizzes, and notes.
            </CardDescription>
          </CardHeader>
          <CardFooter className="pt-4 border-t border-border">
            <label className="w-full">
              <input
                type="file"
                accept=".json"
                onChange={handleImportFile}
                disabled={isImporting}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                disabled={isImporting}
                className="w-full text-xs font-semibold cursor-pointer"
                asChild
              >
                <span>
                  {isImporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                  Select Backup File to Import
                </span>
              </Button>
            </label>
          </CardFooter>
        </Card>
      </div>

      {/* Danger Zone */}
      <Card className="rounded-2xl border border-destructive/30 bg-destructive/[0.02]">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-headline font-bold text-destructive flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-destructive" />
            <span>Danger Zone</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Delete locally saved data from this browser. Synced data remains on the server and downloads again on sign-in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground leading-relaxed">
            This will permanently erase all flashcard decks, quiz attempts, summaries, notes, and activity history from your device. Export a backup first if you wish to retain your materials.
          </p>
        </CardContent>
        <CardFooter className="pt-2 border-t border-destructive/20 flex justify-end">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" className="text-xs font-semibold">
                <Trash2 className="w-4 h-4 mr-1.5" /> Wipe All Local Data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. All your locally saved study materials, flashcards, quizzes, and learning statistics will be permanently removed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleClearAllData} className="bg-destructive text-destructive-foreground">
                  Confirm Wipe
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      </Card>
    </div>
  );
}
