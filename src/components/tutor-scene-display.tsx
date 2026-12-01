"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles, Lightbulb, Zap, BookOpen, Brain, Palette, FileText, DatabaseZap, Edit3, Layers, GraduationCap, MessageCircleQuestion, Code2, AlertCircle, HelpCircle, CheckCircle, XCircle, DivideCircle, Volume2
} from 'lucide-react';
import type { LucideProps } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TutorSceneData {
  title: string;
  description: string;
  iconName: string;
  bgColorClass: string;
  textColorClass: string;
  id: string;
}

interface TutorSceneDisplayProps {
  scene: TutorSceneData | null;
  isTtsMuted: boolean;
  isPaused: boolean;
  onSpeechEnd?: (isCompleted: boolean) => void;
}

const iconMap: { [key: string]: React.ComponentType<LucideProps> } = {
  Sparkles, Lightbulb, Zap, BookOpen, Brain, Palette, FileText, DatabaseZap, Edit3, Layers, GraduationCap, MessageCircleQuestion, Code2, AlertCircle, HelpCircle, CheckCircle, XCircle, DivideCircle,
  Default: Sparkles,
};

export const TutorSceneDisplay: React.FC<TutorSceneDisplayProps> = ({
  scene,
  isTtsMuted,
  isPaused,
  onSpeechEnd,
}) => {
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const currentSegmentIndexRef = useRef(0);
  const segmentsRef = useRef<string[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const sceneIdRef = useRef<string | null>(null);
  const speechTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setIsMounted(true);
    
    // Ensure voices are loaded
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        if (voices.length === 0) {
          window.speechSynthesis.addEventListener('voiceschanged', loadVoices, { once: true });
        }
      };
      loadVoices();
      
      window.speechSynthesis.cancel();
      if (utteranceRef.current) {
        utteranceRef.current.onend = null;
        utteranceRef.current.onerror = null;
        utteranceRef.current = null;
      }
    }
    
    return () => {
      setIsMounted(false);
      if (speechTimeoutRef.current) {
        clearTimeout(speechTimeoutRef.current);
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        if (utteranceRef.current) {
          utteranceRef.current.onend = null;
          utteranceRef.current.onerror = null;
        }
        window.speechSynthesis.cancel();
        utteranceRef.current = null;
      }
    };
  }, []);

  const speakNextSegment = useCallback(() => {
    if (!isMounted || !scene || sceneIdRef.current !== scene.id) {
      return;
    }

    if (isPaused) {
      if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) {
        window.speechSynthesis.pause();
      }
      return;
    } else {
      if (typeof window !== 'undefined' && window.speechSynthesis?.paused) {
        window.speechSynthesis.resume();
        return;
      }
    }

    if (isTtsMuted || typeof window === 'undefined' || !window.speechSynthesis) {
      if (currentSegmentIndexRef.current >= segmentsRef.current.length && onSpeechEnd) {
        onSpeechEnd(true);
      }
      return;
    }

    if (currentSegmentIndexRef.current >= segmentsRef.current.length) {
      if (onSpeechEnd) {
        onSpeechEnd(true);
      }
      return;
    }

    const segmentText = segmentsRef.current[currentSegmentIndexRef.current];
    if (!segmentText || !segmentText.trim()) {
      currentSegmentIndexRef.current++;
      speakNextSegment();
      return;
    }

    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(segmentText);
    utteranceRef.current = utterance;

    utterance.lang = 'en-US';
    utterance.rate = 0.95;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const preferredVoice = voices.find(v => 
        v.lang.startsWith('en') && 
        (v.name.includes('Google') || v.name.includes('Microsoft') || v.name.includes('Samantha') || v.name.includes('Alex'))
      );
      utterance.voice = preferredVoice || voices.find(v => v.lang.startsWith('en')) || voices[0];
    }

    utterance.onend = () => {
      if (isMounted && sceneIdRef.current === scene?.id) {
        currentSegmentIndexRef.current++;
        speechTimeoutRef.current = setTimeout(() => {
          speakNextSegment();
        }, 350);
      }
    };

    utterance.onerror = (event) => {
      if (event.error !== 'interrupted' && event.error !== 'canceled') {
        console.warn("TTS error:", event.error);
      }
      if (isMounted && sceneIdRef.current === scene?.id) {
        currentSegmentIndexRef.current++;
        speakNextSegment();
      }
    };

    window.speechSynthesis.speak(utterance);
  }, [isMounted, scene, isPaused, isTtsMuted, onSpeechEnd]);

  useEffect(() => {
    if (scene && isMounted) {
      sceneIdRef.current = scene.id;
      currentSegmentIndexRef.current = 0;

      if (speechTimeoutRef.current) {
        clearTimeout(speechTimeoutRef.current);
      }

      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }

      // Break description into conversational audio segments
      const textToSplit = scene.description || scene.title;
      const rawSentences = textToSplit.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [textToSplit];
      segmentsRef.current = rawSentences.map(s => s.trim()).filter(Boolean);

      speechTimeoutRef.current = setTimeout(() => {
        if (isMounted && scene && sceneIdRef.current === scene.id && !isPaused) {
          speakNextSegment();
        }
      }, 300);
      
      return () => {
        if (speechTimeoutRef.current) {
          clearTimeout(speechTimeoutRef.current);
        }
      };
    } else if (!scene && isMounted) {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      sceneIdRef.current = null;
    }
  }, [scene, isMounted, speakNextSegment, isPaused]);

  if (!scene) {
    return (
      <div className={cn(
        "w-full h-full min-h-[22rem] rounded-2xl shadow-md flex flex-col items-center justify-center p-8 text-center",
        "bg-slate-800 text-slate-100"
      )}>
        <Sparkles className="w-12 h-12 animate-pulse text-primary mb-3" />
        <p className="text-lg font-semibold">Preparing your next interactive lesson scene...</p>
        <p className="text-xs text-slate-400 mt-1">Generating adaptive explanations and conceptual questions</p>
      </div>
    );
  }

  const SceneIcon = iconMap[scene.iconName] || iconMap.Default;

  // Format description into natural paragraphs
  const descriptionParagraphs = (scene.description && scene.description.trim().length > 0)
    ? scene.description.split(/\n\s*\n/).filter(p => p.trim().length > 0)
    : [
        `Let's explore the fundamental principles of ${scene.title}. In this module, we will break down the essential concepts step-by-step so you gain complete mastery and practical understanding.`,
        `Pay close attention to how each component connects together. When you are ready, use the controls below to quiz yourself or proceed to the next teaching step.`
      ];

  return (
    <motion.div
      key={scene.id}
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "flex flex-col justify-start rounded-2xl p-6 sm:p-8 shadow-lg min-h-[22rem] max-h-[38rem] overflow-y-auto border border-white/10",
        scene.bgColorClass,
        scene.textColorClass
      )}
    >
      {/* 1. Compact Header Bar (Less title space, focused on educational stage) */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/20">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-white/20 text-white shadow-sm shrink-0">
            <SceneIcon aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-wider uppercase opacity-80 block">Current Teaching Scene</span>
            <h2 className="text-lg sm:text-xl font-bold leading-tight tracking-tight text-white">{scene.title}</h2>
          </div>
        </div>
        {!isTtsMuted && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-white text-xs font-medium">
            <Volume2 className="h-3.5 w-3.5 animate-pulse" />
            <span className="hidden sm:inline">Audio Guide</span>
          </div>
        )}
      </div>

      {/* 2. Expansive Workable Teaching Body */}
      <div className="w-full space-y-4 leading-relaxed text-sm sm:text-base text-white/95 font-sans">
        {descriptionParagraphs.map((para, idx) => (
          <p key={`para-${idx}`} className="leading-relaxed sm:text-lg last:mb-0">
            {para}
          </p>
        ))}
      </div>
    </motion.div>
  );
};
