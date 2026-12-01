"use client";

import { useEffect, useState, useRef, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { listChatSources, readChatSource } from "@/lib/chat-sources";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  MessageCircleQuestion,
  Plus,
  Send,
  Loader2,
  Copy,
  Pin,
  Trash2,
  Sparkles,
  Bot,
  User,
  Search,
  Volume2,
  RefreshCcw,
  Key,
  BookOpen,
  Layers,
  Brain,
  X,
  Globe,
} from "lucide-react";
import {
  db,
  getCurrentUserId,
  generateUUID,
  type ChatSource,
  type ChatSession,
  type ChatMessage,
} from "@/lib/db";
import { recordActivityEvent, logStudySession } from "@/lib/db/repository";
import { chatWithStudyEthiopiaAI } from "@/ai/flows/ask-mr-know-flow";
import { useGeminiConnection } from "@/hooks/use-gemini-connection";
import { GeminiKeyDialog } from "@/components/ai/gemini-key-dialog";
import { format } from "date-fns";

function AskMrKnowChatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const kbId = searchParams.get("kbId");
  const { toast } = useToast();
  const { connected } = useGeminiConnection();

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sources, setSources] = useState<Awaited<ReturnType<typeof listChatSources>>>([]);
  const [draftSource, setDraftSource] = useState<ChatSource | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [keyDialogOpen, setKeyDialogOpen] = useState(false);
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [newTitleText, setNewTitleText] = useState("");

  const scrollBottomRef = useRef<HTMLDivElement>(null);
  const sessionStartTimeRef = useRef<number>(Date.now());
  const abortControllerRef = useRef<AbortController | null>(null);

  const loadSessions = useCallback(async () => {
    const rows = await db.chatSessions.where("userId").equals(getCurrentUserId())
      .filter(session => session.feature === "ask-mr-know").reverse().sortBy("updatedAt");
    setSessions(rows);
    return rows;
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    Promise.all([loadSessions(), listChatSources(getCurrentUserId())]).then(([rows, options]) => {
      if (!active) return;
      setSources(options);
      if (kbId) {
        const selected = options.find(item => item.kind === "summary" && item.id === kbId);
        setDraftSource(selected);
        setCurrentSessionId(null);
        if (!selected) toast({ title: "This document is unavailable. You can still start a general chat." });
      } else {
        setCurrentSessionId(rows[0]?.id ?? null);
      }
    }).catch(() => toast({ title: "Could not load your saved chats and sources.", variant: "destructive" }))
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [loadSessions, kbId, toast]);

  useEffect(() => {
    let active = true;
    setMessages([]);
    if (currentSessionId) {
      db.chatMessages.where("sessionId").equals(currentSessionId).sortBy("createdAt")
        .then(rows => { if (active) setMessages(rows); });
    }
    return () => { active = false; };
  }, [currentSessionId]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Time logging
  useEffect(() => {
    sessionStartTimeRef.current = Date.now();
    return () => {
      const seconds = Math.round((Date.now() - sessionStartTimeRef.current) / 1000);
      if (seconds > 10) {
        logStudySession("chat", seconds);
      }
    };
  }, [currentSessionId]);

  const currentSource = currentSessionId
    ? sessions.find(session => session.id === currentSessionId)?.source
    : draftSource;
  const sourceKey = (source?: ChatSource) => source ? source.kind + ":" + source.id : "";

  const handleSourceChange = async (selectedKey: string) => {
    const selected = sources.find(s => sourceKey(s) === selectedKey);
    if (currentSessionId) {
      await db.chatSessions.update(currentSessionId, { source: selected });
      setSessions(prev => prev.map(s => s.id === currentSessionId ? { ...s, source: selected } : s));
    } else {
      setDraftSource(selected);
    }
  };

  const handleDetachSource = async () => {
    if (currentSessionId) {
      await db.chatSessions.update(currentSessionId, { source: undefined });
      setSessions(prev => prev.map(s => s.id === currentSessionId ? { ...s, source: undefined } : s));
    } else {
      setDraftSource(undefined);
    }
  };

  const handleNewSession = () => {
    setCurrentSessionId(null);
    setDraftSource(undefined);
    setMessages([]);
    setInputText("");
  };

  const sendingRef = useRef(false);
  const handleSendMessage = async () => {
    if (isLoading || sendingRef.current || !inputText.trim()) return;

    if (!connected) {
      setKeyDialogOpen(true);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    sendingRef.current = true;
    setIsSending(true);
    try {
      const userId = getCurrentUserId();
      const sessionId = currentSessionId ?? generateUUID();
      const sourceContext = currentSource ? await readChatSource(currentSource, userId) : {};
      const textToSend = inputText.trim();

      const userMsg: ChatMessage = {
        id: generateUUID(),
        sessionId,
        userId,
        role: "user",
        content: textToSend,
        createdAt: new Date().toISOString(),
      };

      // Map prior messages for context
      const previous = currentSessionId
        ? await db.chatMessages.where("sessionId").equals(currentSessionId).sortBy("createdAt")
        : [];
      const chatHistoryForAi = previous.slice(-8).map((m) => ({
        role: (m.role === "assistant" ? "model" : m.role) as "user" | "model",
        parts: [{ text: m.content }],
      }));

      const aiResult = await chatWithStudyEthiopiaAI({
        ...sourceContext,
        chatHistory: chatHistoryForAi,
        userQuery: textToSend,
      });

      if (controller.signal.aborted) return;
      if ("error" in aiResult) {
        throw new Error(aiResult.error);
      }

      const responseText = aiResult.response || "I apologize, but I could not formulate an answer.";

      const aiMsg: ChatMessage = {
        id: generateUUID(),
        sessionId,
        userId,
        role: "model",
        content: responseText,
        createdAt: new Date().toISOString(),
      };

      abortControllerRef.current = null;
      await db.transaction("rw", db.chatSessions, db.chatMessages, async () => {
        if (!currentSessionId) {
          await db.chatSessions.add({
            id: sessionId, userId, title: textToSend.slice(0, 48), source: currentSource,
            feature: "ask-mr-know", createdAt: userMsg.createdAt, updatedAt: aiMsg.createdAt,
          });
        } else {
          await db.chatSessions.update(sessionId, { updatedAt: aiMsg.createdAt });
        }
        await db.chatMessages.bulkPut([userMsg, aiMsg]);
      });
      await loadSessions();
      setCurrentSessionId(sessionId);
      setMessages([...previous, userMsg, aiMsg]);
      setInputText("");
      if (kbId) router.replace("/ask-mr-know/chat");

      await recordActivityEvent("study_session_started", sessionId, { feature: "ask-mr-know" });
    } catch (err: any) {
      toast({
        title: "Tutor Response Error",
        description: err.message || "Could not fetch AI response. Please check your Gemini connection.",
        variant: "destructive",
      });
    } finally {
      if (!controller.signal.aborted) {
        abortControllerRef.current = null;
        sendingRef.current = false;
        setIsSending(false);
      }
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  const handleDeleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await db.chatMessages.where("sessionId").equals(sessionId).delete();
      await db.chatSessions.delete(sessionId);
      toast({ title: "Conversation deleted" });
      if (currentSessionId === sessionId) {
        handleNewSession();
      }
      loadSessions();
    } catch (err) {
      console.error(err);
    }
  };

  const handleTogglePinSession = async (session: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await db.chatSessions.update(session.id, {
        isPinned: !session.isPinned,
      });
      loadSessions();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveRename = async (sessionId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitleText.trim()) return;
    try {
      await db.chatSessions.update(sessionId, {
        title: newTitleText.trim(),
      });
      setEditingTitleId(null);
      loadSessions();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveAnswerAsNote = async (content: string) => {
    try {
      const userId = getCurrentUserId();
      const noteTitle = `Tutor Insight: ${content.slice(0, 30).replace(/[#*`\n]/g, "")}...`;
      await db.studyNotes.add({
        id: generateUUID(),
        userId,
        title: noteTitle,
        subject: "AI Tutor",
        content: `### Tutor Explanation\n\n${content}\n\n*Saved from Ask Mr Know session on ${new Date().toLocaleDateString()}*`,
        tags: ["ai-tutor", "mr-know"],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      toast({
        title: "Saved to Study Notes",
        description: "You can find and review this explanation in your Study Notes workspace.",
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleStopGeneration = () => {
    if (!abortControllerRef.current) return;
    abortControllerRef.current.abort();
    abortControllerRef.current = null;
    sendingRef.current = false;
    setIsSending(false);
    toast({ title: "Response discarded" });
  };

  const handleRegenerateResponse = async () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMsg) return;
    setInputText(lastUserMsg.content);
    toast({ title: "Prompt reloaded", description: "Press Send to ask Mr Know again." });
  };

  const speakText = (text: string) => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    }
  };

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-[calc(100vh-8.5rem)] flex flex-col md:flex-row gap-6 max-w-6xl mx-auto">
      {/* 12.1 Left Sidebar: History, Search, New Chat */}
      <div className="w-full md:w-72 flex flex-col gap-3 bg-card border rounded-2xl p-3 shadow-xs shrink-0">
        <Button
          disabled={isSending || isLoading}
          onClick={handleNewSession}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-sm text-xs h-9 justify-start"
        >
          <Plus className="w-4 h-4 mr-2" /> New Chat
        </Button>

        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 pointer-events-none" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-xs bg-background"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {filteredSessions.length === 0 ? (
            <p className="text-[11px] text-muted-foreground py-8 text-center">
              {searchQuery ? "No matching chats." : "No saved chats. Click New Chat above."}
            </p>
          ) : (
            filteredSessions.map((s) => {
              const active = currentSessionId === s.id;
              const isEditing = editingTitleId === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => { if (!sendingRef.current) setCurrentSessionId(s.id); }}
                  className={`w-full text-left p-2 rounded-xl text-xs transition-colors group cursor-pointer flex items-center justify-between gap-1.5 ${
                    active
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    {isEditing ? (
                      <form onSubmit={(e) => handleSaveRename(s.id, e)} onClick={(e) => e.stopPropagation()}>
                        <Input
                          value={newTitleText}
                          onChange={(e) => setNewTitleText(e.target.value)}
                          onBlur={(e) => handleSaveRename(s.id, e)}
                          autoFocus
                          className="h-6 text-xs px-1.5 py-0 bg-background"
                        />
                      </form>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {s.isPinned && <Pin className="w-3 h-3 text-secondary fill-secondary shrink-0" />}
                        <p className="truncate text-xs">{s.title}</p>
                      </div>
                    )}
                    <span className="text-[10px] text-muted-foreground/80 font-mono block mt-0.5">
                      {format(new Date(s.updatedAt), "MMM d, HH:mm")}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleTogglePinSession(s, e)}
                      title={s.isPinned ? "Unpin chat" : "Pin chat"}
                      className="p-1 hover:text-foreground text-muted-foreground rounded"
                    >
                      <Pin className={`w-3 h-3 ${s.isPinned ? "fill-secondary text-secondary" : ""}`} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingTitleId(s.id);
                        setNewTitleText(s.title);
                      }}
                      title="Rename"
                      className="p-1 hover:text-foreground text-muted-foreground rounded text-[10px]"
                    >
                      âœŽ
                    </button>
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={(e) => handleDeleteSession(s.id, e)}
                      title="Delete chat"
                      className="p-1 hover:text-destructive text-muted-foreground rounded"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Conversation Area */}
      <div className="flex-1 flex flex-col bg-card border rounded-2xl shadow-xs overflow-hidden">
        {/* Chat Header */}
        <div className="p-3.5 border-b border-border flex items-center justify-between bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-headline font-bold text-sm text-foreground">
                Ask Mr Know â€” AI Tutor
              </h3>
              <p className="text-[10px] text-muted-foreground">
                General chat and study help
              </p>
            </div>
          </div>

          {!connected && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setKeyDialogOpen(true)}
              className="text-xs h-7 text-primary border-primary/30"
            >
              <Key className="w-3 h-3 mr-1" /> Connect Gemini Key
            </Button>
          )}
        </div>

        {/* Source Configuration Bar */}
        <div className="px-4 py-2.5 border-b border-border/70 bg-muted/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-1 min-w-[240px]">
            <span className="text-muted-foreground font-medium shrink-0 flex items-center gap-1.5">
              {currentSource ? (
                currentSource.kind === "summary" ? <BookOpen className="w-3.5 h-3.5 text-primary" /> :
                currentSource.kind === "quiz" ? <Brain className="w-3.5 h-3.5 text-secondary" /> :
                <Layers className="w-3.5 h-3.5 text-accent" />
              ) : (
                <Globe className="w-3.5 h-3.5 text-primary" />
              )}
              Study Source:
            </span>
            <select
              className="flex-1 rounded-md border border-border/80 bg-background px-2.5 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary shadow-xs"
              value={sourceKey(currentSource)}
              disabled={isLoading || isSending}
              onChange={(e) => handleSourceChange(e.target.value)}
            >
              <option value="">Open Academic Tutor (General Knowledge &amp; Concepts)</option>
              {sources.filter(s => s.kind === "summary").length > 0 && (
                <optgroup label="Saved AI Summaries &amp; Documents">
                  {sources.filter(s => s.kind === "summary").map(s => (
                    <option key={sourceKey(s)} value={sourceKey(s)}>
                      {s.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {sources.filter(s => s.kind === "quiz").length > 0 && (
                <optgroup label="Saved Quizzes">
                  {sources.filter(s => s.kind === "quiz").map(s => (
                    <option key={sourceKey(s)} value={sourceKey(s)}>
                      {s.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {sources.filter(s => s.kind === "deck").length > 0 && (
                <optgroup label="Flashcard Decks">
                  {sources.filter(s => s.kind === "deck").map(s => (
                    <option key={sourceKey(s)} value={sourceKey(s)}>
                      {s.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {currentSource && (
            <div className="flex items-center gap-1.5 bg-primary/10 text-primary px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0">
              <span className="truncate max-w-[160px]">{sources.find(s => sourceKey(s) === sourceKey(currentSource))?.title || "Attached"}</span>
              <button
                type="button"
                onClick={handleDetachSource}
                title="Detach document (Switch to Open Tutor)"
                className="hover:text-destructive p-0.5 ml-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
              <MessageCircleQuestion className="w-12 h-12 text-muted-foreground/60" />
              <p className="text-base font-bold font-headline text-foreground">
                Welcome to Ask Mr Know
              </p>
              <p className="text-xs text-muted-foreground max-w-sm">
                Ask about any topic, concept (like OOP, algorithms, physics), or choose a saved summary or quiz above to study from specific material.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isUser = m.role === "user";
              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold ${
                      isUser
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>

                  <div
                    className={`max-w-[82%] sm:max-w-[75%] p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? "bg-primary text-primary-foreground rounded-tr-xs"
                        : "bg-muted/50 border border-border/80 text-foreground rounded-tl-xs"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>

                    {!isUser && (
                      <div className="flex flex-wrap items-center gap-2.5 mt-2 pt-2 border-t border-border/40 text-[10px] text-muted-foreground">
                        <button
                          type="button"
                          onClick={() => handleCopy(m.content)}
                          className="hover:text-foreground flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => speakText(m.content)}
                          className="hover:text-foreground flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" /> Read
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveAnswerAsNote(m.content)}
                          className="hover:text-secondary flex items-center gap-1 text-secondary/80 font-medium"
                          title="Save this answer directly into your Study Notes workspace"
                        >
                          <Sparkles className="w-3 h-3" /> Save as Note
                        </button>
                        <button
                          type="button"
                          onClick={handleRegenerateResponse}
                          className="hover:text-foreground flex items-center gap-1"
                          title="Ask again or refine prompt"
                        >
                          <RefreshCcw className="w-3 h-3" /> Ask Again
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          {isSending && (
            <div className="flex items-center justify-between p-2 rounded-xl bg-muted/40 border border-border/60 text-xs text-muted-foreground">
              <div className="flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin text-secondary" />
                <span>Mr Know is formulating your explanation...</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStopGeneration}
                className="h-6 text-[10px] text-destructive hover:bg-destructive/10"
              >
                Stop
              </Button>
            </div>
          )}
          <div ref={scrollBottomRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3 border-t border-border bg-background flex items-center gap-2">
          <Input
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder="Ask Mr Know anything..."
            disabled={isSending}
            className="flex-1 h-10 text-xs sm:text-sm bg-muted/30"
          />
          <Button
            type="button"
            onClick={handleSendMessage}
            aria-label="Send message"
            disabled={isLoading || isSending || !inputText.trim()}
            className="h-10 px-4 bg-primary text-primary-foreground font-semibold shadow-sm"
          >
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <GeminiKeyDialog open={keyDialogOpen} onOpenChange={setKeyDialogOpen} />
    </div>
  );
}

export default function AskMrKnowChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-muted-foreground">Loading tutor chat...</p>
          </div>
        </div>
      }
    >
      <AskMrKnowChatContent />
    </Suspense>
  );
}
