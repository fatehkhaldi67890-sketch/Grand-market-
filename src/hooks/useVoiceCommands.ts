import {useCallback, useRef, useState} from 'react';
import {normalizeArabic} from './useArabicSearch';

export interface ParsedVoiceCommand {
  rawText: string;
  action: 'add' | 'sell';
  quantity: number;
  query: string;
}

const ARABIC_NUMBERS: Record<string, number> = {
  واحد: 1,
  واحدة: 1,
  اثنين: 2,
  اثنان: 2,
  زوج: 2,
  ثلاثة: 3,
  ثلاث: 3,
  اربعة: 4,
  اربع: 4,
  خمسة: 5,
  خمس: 5,
  ستة: 6,
  ست: 6,
  سبعة: 7,
  سبع: 7,
  ثمانية: 8,
  تسعة: 9,
  عشرة: 10,
  نصف: 0.5,
  نص: 0.5,
  ربع: 0.25,
};

export function parseArabicVoiceCommand(transcript: string): ParsedVoiceCommand | null {
  const normalized = normalizeArabic(transcript);
  if (!normalized) return null;

  const isSell = /^(بعت|بيع|سجل بيع|احسب)/.test(normalized);
  const cleaned = normalized
    .replace(/^(اضف|ضيف|زود|حط|بعت|بيع|سجل بيع|احسب)\s+/g, '')
    .trim();

  const words = cleaned.split(' ').filter(Boolean);
  if (words.length === 0) return null;

  let quantity = 1;
  let queryWords = words;

  const firstNum = parseFloat(words[0].replace(/[^\d.]/g, ''));
  if (!Number.isNaN(firstNum) && firstNum > 0) {
    quantity = firstNum;
    queryWords = words.slice(1);
  } else if (ARABIC_NUMBERS[words[0]] !== undefined) {
    quantity = ARABIC_NUMBERS[words[0]];
    queryWords = words.slice(1);
  }

  const query = queryWords.join(' ').trim();
  if (!query) return null;

  return {
    rawText: transcript,
    action: isSell ? 'sell' : 'add',
    quantity,
    query,
  };
}

export function useVoiceCommands() {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingCommand, setPendingCommand] = useState<ParsedVoiceCommand | null>(null);
  const recognitionRef = useRef<{stop: () => void} | null>(null);

  const isSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const startListening = useCallback(() => {
    setError(null);
    const SpeechRec =
      (window as unknown as {SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown})
        .SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: new () => unknown}).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('المتصفح لا يدعم الأوامر الصوتية المباشرة — يمكنك كتابة الأمر أدناه.');
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onstart: () => void;
        onend: () => void;
        onerror: (ev: {error: string}) => void;
        onresult: (ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
        start: () => void;
        stop: () => void;
      };
      rec.lang = 'ar-DZ';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setIsListening(true);
      rec.onend = () => setIsListening(false);
      rec.onerror = () => {
        setIsListening(false);
        setError('تعذر التقاط الصوت. تأكد من صلاحية الميكروفون.');
      };
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        const parsed = parseArabicVoiceCommand(transcript);
        if (parsed) {
          setPendingCommand(parsed);
        } else {
          setError(`لم أفهم الأمر: "${transcript}". جرب مثلاً: أضف 3 حليب`);
        }
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setError('تعذر تشغيل الميكروفون.');
    }
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const parseManualText = useCallback((text: string) => {
    setError(null);
    const parsed = parseArabicVoiceCommand(text);
    if (parsed) {
      setPendingCommand(parsed);
    } else {
      setError('اكتب أمراً مثل: أضف 5 حليب أو بعت 3 خبز');
    }
  }, []);

  const clearPending = useCallback(() => setPendingCommand(null), []);

  return {
    isSupported,
    isListening,
    error,
    pendingCommand,
    startListening,
    stopListening,
    parseManualText,
    clearPending,
  };
}
