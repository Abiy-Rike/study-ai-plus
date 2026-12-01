"use client";

import { useState, useEffect, useCallback } from "react";

export interface GeminiConnectionState {
  connected: boolean;
  source?: 'user_provided' | 'system_default';
  maskedKey?: string;
  model?: string;
  isLoading: boolean;
  checkConnection: () => Promise<boolean>;
  disconnect: () => Promise<void>;
}

export async function clearGeminiConnection(): Promise<void> {
  const response = await fetch("/api/ai/gemini-key", {method: "DELETE"});
  if (!response.ok) throw new Error("Could not disconnect Gemini. Please retry.");
  localStorage.removeItem("studyai_byok_gemini_key");
}

export function useGeminiConnection(): GeminiConnectionState {
  const [connected, setConnected] = useState(false);
  const [source, setSource] = useState<'user_provided' | 'system_default' | undefined>(undefined);
  const [maskedKey, setMaskedKey] = useState<string | undefined>(undefined);
  const [model, setModel] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/ai/gemini-key", { method: "GET", cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.connected) {
          localStorage.removeItem("studyai_byok_gemini_key");
          setConnected(true);
          setSource(data.source);
          setMaskedKey(data.maskedKey);
          setModel(data.model);
          return true;
        }
      }

      // If server doesn't have it, check client-side backup and re-sync
      if (typeof window !== "undefined") {
        const localKey = localStorage.getItem("studyai_byok_gemini_key");
        if (localKey && localKey.trim()) {
          const syncRes = await fetch("/api/ai/gemini-key", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ apiKey: localKey.trim() }),
          });
          if (syncRes.ok) {
            const syncData = await syncRes.json();
            if (syncData.success) {
              localStorage.removeItem("studyai_byok_gemini_key");
              setConnected(true);
              setSource("user_provided");
              setMaskedKey(localKey.slice(0, 4) + "••••••••••••" + localKey.slice(-4));
              setModel(syncData.model);
              return true;
            }
          }
        }
      }

      setConnected(false);
      return false;
    } catch {
      setConnected(false);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await clearGeminiConnection();
      setConnected(false);
      setSource(undefined);
      setMaskedKey(undefined);
    } catch (e) {
      console.error("Failed to disconnect Gemini:", e);
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  return {
    connected,
    source,
    maskedKey,
    model,
    isLoading,
    checkConnection,
    disconnect,
  };
}
