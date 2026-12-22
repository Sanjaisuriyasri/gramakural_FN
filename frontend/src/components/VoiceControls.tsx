import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import type { Language } from '../types/index.ts';
import { useDict } from '../i18n/translations.ts';

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceInputButton({
  language,
  onTranscript,
}: {
  language: Language;
  onTranscript: (text: string) => void;
}) {
  const t = useDict(language);
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      recRef.current?.stop();
    };
  }, []);

  if (!supported) {
    return (
      <span className="text-xs text-[#4A6058]">
        {t.voice.unavailableTitle}
      </span>
    );
  }

  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const results: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        results.push(event.results[i][0].transcript);
      }
      const combined = results.join(' ').trim();
      if (combined) onTranscript(combined);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    try {
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
        listening
          ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
          : 'border-[#DCE5E0] bg-white text-[#145A3E] hover:bg-[#E6F0EC]'
      }`}
    >
      {listening ? <MicOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Mic className="h-3.5 w-3.5" aria-hidden="true" />}
      <span>{listening ? t.stopSpeaking : t.speakIssue}</span>
    </button>
  );
}

export function ReadAloudButton({ text, language }: { text: string; language: Language }) {
  const t = useDict(language);
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return null;

  const speak = () => {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis error gracefully
    }
  };

  return (
    <button
      type="button"
      onClick={speak}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0E7478] hover:bg-[#E6F2F3] transition-colors cursor-pointer whitespace-nowrap"
      aria-label={t.readAloud}
    >
      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{t.readAloud}</span>
    </button>
  );
}
