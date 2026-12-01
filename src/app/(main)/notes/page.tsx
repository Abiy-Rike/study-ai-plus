"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  FileText,
  Pin,
  Plus,
  Trash2,
  Search,
  Sparkles,
  Layers,
  Brain,
  Check,
  Save,
  ArrowRight,
  Download,
  Loader2,
  HelpCircle,
} from "lucide-react";
import { explainNoteGatewayAction } from "@/app/actions";
import {
  db,
  getCurrentUserId,
  generateUUID,
  type StudyNote,
} from "@/lib/db";
import { addKnowledgeBaseItem } from "@/lib/knowledge-base-store";
import { recordActivityEvent } from "@/lib/db/repository";
import { format } from "date-fns";

export default function StudyNotesPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [selectedNote, setSelectedNote] = useState<StudyNote | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAiProcessing, setIsAiProcessing] = useState(false);

  const handleAiAction = async (mode: 'summarize' | 'explain') => {
    if (!content.trim()) {
      toast({ title: "Note is empty", description: "Write some note content first.", variant: "destructive" });
      return;
    }
    setIsAiProcessing(true);
    try {
      const res = await explainNoteGatewayAction(content, mode);
      if (res.success && res.data) {
        const header = mode === 'summarize' ? '\n\n### 📝 AI Summary & Key Takeaways\n' : '\n\n### 💡 AI Academic Explanation\n';
        const updated = content + header + res.data;
        if (mode === 'summarize') {
          const now = new Date().toISOString();
          await addKnowledgeBaseItem({
            id: generateUUID(), documentName: title.trim() || "Study note", documentContent: content,
            summary: res.data, createdAt: now, updatedAt: now,
          });
        }
        setContent(updated);
        toast({
          title: mode === 'summarize' ? "Saved to AI Summaries" : "Explanation Added!",
          description: "AI insight appended to your note.",
        });
      } else {
        toast({ title: "AI Note Assistant", description: res.error || "Failed to process note.", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setIsAiProcessing(false);
    }
  };

  const handleExportMarkdown = () => {
    if (!selectedNote) return;
    const md = `# ${title}\n**Subject:** ${subject || "General"}\n**Date:** ${new Date().toLocaleDateString()}\n\n${content}`;
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-zA-Z0-9]/g, "_")}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "Note exported as Markdown file" });
  };

  const loadNotes = useCallback(async () => {
    try {
      const userId = getCurrentUserId();
      const list = await db.studyNotes.where("userId").equals(userId).reverse().sortBy("updatedAt");
      setNotes(list);
      if (list.length > 0 && !selectedNote) {
        setSelectedNote(list[0]);
        setTitle(list[0].title);
        setSubject(list[0].subject || "");
        setContent(list[0].content);
        setIsPinned(Boolean(list[0].isPinned));
      }
    } catch (err) {
      console.error(err);
    }
  }, [selectedNote]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleSelectNote = (note: StudyNote) => {
    setSelectedNote(note);
    setTitle(note.title);
    setSubject(note.subject || "");
    setContent(note.content);
    setIsPinned(Boolean(note.isPinned));
  };

  const handleNewNote = () => {
    const emptyNote: StudyNote = {
      id: generateUUID(),
      userId: getCurrentUserId(),
      title: "Untitled Study Note",
      subject: "General",
      content: "",
      isPinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setSelectedNote(emptyNote);
    setTitle(emptyNote.title);
    setSubject(emptyNote.subject || "");
    setContent("");
    setIsPinned(false);
  };

  const handleSaveNote = async () => {
    if (!title.trim()) {
      toast({ title: "Title required", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    try {
      const userId = getCurrentUserId();
      const noteId = selectedNote?.id || generateUUID();

      const noteToSave: StudyNote = {
        id: noteId,
        userId,
        title: title.trim(),
        subject: subject.trim() || "General",
        content,
        isPinned,
        createdAt: selectedNote?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await db.studyNotes.put(noteToSave);
      await recordActivityEvent("note_created", noteId, { title: noteToSave.title });

      toast({ title: "Note saved successfully" });
      setSelectedNote(noteToSave);
      loadNotes();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await db.studyNotes.delete(id);
      toast({ title: "Note removed" });
      setSelectedNote(null);
      loadNotes();
    } catch (err) {
      console.error(err);
    }
  };

  const handleConvertToFlashcards = () => {
    if (!content.trim()) {
      toast({ title: "Please enter some note content first", variant: "destructive" });
      return;
    }
    sessionStorage.setItem("flashcardsSourceNotes", content);
    sessionStorage.setItem("flashcardsSourceTopic", title);
    router.push(`/flashcards?topic=${encodeURIComponent(title)}`);
  };

  const handleConvertToQuiz = () => {
    if (!content.trim()) {
      toast({ title: "Please enter some note content first", variant: "destructive" });
      return;
    }
    sessionStorage.setItem("quizSourceNotes", content);
    sessionStorage.setItem("quizSourceTopic", title);
    router.push(`/quiz-session/new?topic=${encodeURIComponent(title)}`);
  };

  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (n.subject && n.subject.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
            <FileText className="w-8 h-8 text-primary" />
            <span>Study Notes</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Capture academic concepts, organize by subject, and convert to quizzes with AI.
          </p>
        </div>

        <Button onClick={handleNewNote} className="bg-primary text-primary-foreground font-semibold shadow-sm">
          <Plus className="w-4 h-4 mr-2" /> New Note
        </Button>
      </div>

      {/* Split layout: Sidebar list + Editor */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="md:col-span-4 space-y-4">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none" />
            <Input
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 bg-background text-sm"
            />
          </div>

          <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
            {filteredNotes.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">
                {searchQuery ? "No matching notes." : "No notes yet. Click + New Note above."}
              </p>
            ) : (
              filteredNotes.map((note) => {
                const isSelected = selectedNote?.id === note.id;
                return (
                  <div
                    key={note.id}
                    onClick={() => handleSelectNote(note)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border/70 hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-secondary px-2 py-0.5 rounded bg-secondary/10">
                        {note.subject || "General"}
                      </span>
                      {note.isPinned && <Pin className="w-3 h-3 text-accent fill-accent" />}
                    </div>
                    <h4 className="font-headline font-bold text-sm text-foreground mt-1.5 truncate">
                      {note.title}
                    </h4>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                      {note.content || "Empty note"}
                    </p>
                    <span className="text-[10px] text-muted-foreground font-mono mt-2 block">
                      {format(new Date(note.updatedAt), "MMM d, yyyy")}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Editor */}
        <div className="md:col-span-8">
          {selectedNote ? (
            <Card className="shadow-sm border-border/80">
              <CardHeader className="space-y-3 pb-3">
                <div className="flex items-center justify-between gap-4">
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Note Title..."
                    className="text-xl sm:text-2xl font-extrabold font-headline border-none shadow-none focus-visible:ring-0 p-0 h-auto"
                  />
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setIsPinned(!isPinned)}
                      title={isPinned ? "Unpin note" : "Pin note"}
                      className={`h-8 w-8 ${isPinned ? "text-accent" : "text-muted-foreground"}`}
                    >
                      <Pin className={`w-4 h-4 ${isPinned ? "fill-current" : ""}`} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteNote(selectedNote.id)}
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      title="Delete note"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject (e.g. History, Biology, CS)"
                    className="h-8 text-xs max-w-xs bg-muted/30"
                  />
                  <div className="flex items-center gap-1.5">
                    <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAiAction('summarize')}
                      disabled={isAiProcessing || !content.trim()}
                      className="text-xs h-8 text-secondary border-secondary/30 hover:bg-secondary/10"
                    >
                      {isAiProcessing ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                      AI Summarize
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleAiAction('explain')}
                      disabled={isAiProcessing || !content.trim()}
                      className="text-xs h-8 text-primary border-primary/30 hover:bg-primary/10"
                    >
                      {isAiProcessing ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <HelpCircle className="w-3 h-3 mr-1" />}
                      AI Explain
                    </Button>
                    </>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleExportMarkdown}
                      className="text-xs h-8 text-muted-foreground hover:text-foreground"
                      title="Download Markdown file"
                    >
                      <Download className="w-3.5 h-3.5 mr-1" /> Export
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Start typing your study notes, definitions, formula notes..."
                  className="min-h-[320px] font-sans text-sm leading-relaxed bg-background"
                />
              </CardContent>

              <CardFooter className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleConvertToFlashcards}
                    className="text-xs"
                  >
                    <Layers className="w-3.5 h-3.5 mr-1 text-primary" /> Create Flashcards
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleConvertToQuiz}
                    className="text-xs"
                  >
                    <Brain className="w-3.5 h-3.5 mr-1 text-secondary" /> Generate Quiz
                  </Button>
                </div>

                <Button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={isSaving}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-5 shadow-sm text-xs h-9"
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  {isSaving ? "Saving..." : "Save Note"}
                </Button>
              </CardFooter>
            </Card>
          ) : (
            <div className="p-16 border rounded-3xl text-center bg-card space-y-3">
              <FileText className="w-12 h-12 mx-auto text-muted-foreground" />
              <p className="text-base font-bold font-headline text-foreground">Select or create a study note</p>
              <Button onClick={handleNewNote} variant="outline" size="sm">
                + New Note
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
