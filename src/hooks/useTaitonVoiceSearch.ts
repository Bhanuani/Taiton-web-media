import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PluginListenerHandle } from '@capacitor/core';
import type { ProductRecord } from '../domain/catalogModels';
import type { VoiceLocale, VoiceSearchStatus } from '../components/VoiceSearchSiriOverlay';
import {
  addNativeVoiceListener,
  cancelNativeSpeechRecognition,
  checkNativeSpeechAvailability,
  requestNativeMicrophonePermission,
  startNativeSpeechRecognition,
} from '../native/taitonMediaBridge';
import { isNativeAndroid } from '../native/capacitorBridge';
import { normalizeSpokenSearchQuery } from '../utils/voiceSearchMatcher';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionConstructor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export type VoiceAnimationPhase = 'idle' | 'listening' | 'closing';

interface UseTaitonVoiceSearchOptions {
  products: ProductRecord[];
  language?: VoiceLocale;
  closingDurationMs?: number;
  onResult: (normalizedQuery: string, rawText: string) => void;
  onPartial?: (partialText: string) => void;
  onUnavailable?: () => void;
}

/**
 * Shared native-Android (SpeechRecognizer) + Web Speech API voice search hook.
 * Requests microphone permission strictly on tap and tracks live RMS & closing animation phases.
 */
export function useTaitonVoiceSearch({
  products,
  language = 'en-IN',
  closingDurationMs = 520,
  onResult,
  onPartial,
  onUnavailable,
}: UseTaitonVoiceSearchOptions) {
  const [status, setStatus] = useState<VoiceSearchStatus>('idle');
  const [rmsLevel, setRmsLevel] = useState(0);
  const [animPhase, setAnimPhase] = useState<VoiceAnimationPhase>('idle');

  const speechCtor = useMemo(() => getSpeechRecognitionConstructor(), []);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const nativeVoiceListenerRef = useRef<PluginListenerHandle | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const wasActiveRef = useRef(false);
  const sessionOwnedRef = useRef(false);

  const productsRef = useRef(products);
  productsRef.current = products;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const onPartialRef = useRef(onPartial);
  onPartialRef.current = onPartial;
  const onUnavailableRef = useRef(onUnavailable);
  onUnavailableRef.current = onUnavailable;

  const isListening =
    status === 'listening' || status === 'requesting_permission' || status === 'processing';

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isListening) {
      wasActiveRef.current = true;
      setAnimPhase('listening');
      return;
    }

    if (wasActiveRef.current) {
      wasActiveRef.current = false;
      setAnimPhase('closing');
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setAnimPhase('idle');
      }, closingDurationMs);
    }
  }, [closingDurationMs, isListening]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      sessionOwnedRef.current = false;
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      void cancelNativeSpeechRecognition();
      void nativeVoiceListenerRef.current?.remove();
      nativeVoiceListenerRef.current = null;
    };
  }, []);

  const releaseNativeListener = useCallback(() => {
    sessionOwnedRef.current = false;
    const handle = nativeVoiceListenerRef.current;
    nativeVoiceListenerRef.current = null;
    if (handle) {
      void handle.remove();
    }
  }, []);

  const applyRecognizedSpeech = useCallback(
    (rawText: string) => {
      releaseNativeListener();
      const normalized = normalizeSpokenSearchQuery(rawText, productsRef.current);
      onResultRef.current(normalized, rawText);
      setRmsLevel(0);
      setStatus(normalized ? 'results_found' : 'no_match');
    },
    [releaseNativeListener],
  );

  const cancelVoiceSearch = useCallback(async () => {
    sessionOwnedRef.current = false;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    await cancelNativeSpeechRecognition();
    await nativeVoiceListenerRef.current?.remove();
    nativeVoiceListenerRef.current = null;
    setRmsLevel(0);
    setStatus('cancelled');
  }, []);

  const startVoiceSession = useCallback(
    async (langOverride?: VoiceLocale | 'en-US') => {
      const activeLang = langOverride ?? language;
      setRmsLevel(0);

      if (isNativeAndroid()) {
        const availability = await checkNativeSpeechAvailability();
        if (!availability.available) {
          setStatus('unavailable');
          onUnavailableRef.current?.();
          return;
        }

        if (availability.permission !== 'granted') {
          setStatus('requesting_permission');
          const perm = await requestNativeMicrophonePermission();
          if (!perm.granted) {
            setStatus('permission_denied');
            return;
          }
        }

        await nativeVoiceListenerRef.current?.remove();
        sessionOwnedRef.current = true;
        nativeVoiceListenerRef.current = await addNativeVoiceListener((evt) => {
          if (!sessionOwnedRef.current) return;
          if (evt.type === 'ready' || evt.type === 'speech_start') {
            setStatus('listening');
          } else if (evt.type === 'rms') {
            setRmsLevel(evt.level);
          } else if (evt.type === 'partial') {
            onPartialRef.current?.(evt.text);
          } else if (evt.type === 'processing') {
            setStatus('processing');
          } else if (evt.type === 'result') {
            applyRecognizedSpeech(evt.text);
          } else if (evt.type === 'cancelled') {
            releaseNativeListener();
            setRmsLevel(0);
            setStatus('cancelled');
          } else if (evt.type === 'error') {
            if (evt.code === 'language_unavailable' && activeLang !== 'en-US') {
              releaseNativeListener();
              setRmsLevel(0);
              void startVoiceSession('en-US');
              return;
            }
            releaseNativeListener();
            setRmsLevel(0);
            setStatus(
              evt.code === 'permission_denied'
                ? 'permission_denied'
                : evt.code === 'no_match'
                  ? 'no_match'
                  : 'unavailable',
            );
          }
        });

        try {
          setStatus('listening');
          await startNativeSpeechRecognition({ language: activeLang, partialResults: true });
        } catch {
          releaseNativeListener();
          setStatus('unavailable');
        }
        return;
      }

      if (!speechCtor) {
        setStatus('unavailable');
        onUnavailableRef.current?.();
        return;
      }

      try {
        const recognition = new speechCtor();
        recognition.lang = activeLang;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;
        recognition.onresult = (event) => {
          const latest = event.results?.[event.results.length - 1];
          const transcript = latest?.[0]?.transcript?.trim() || '';
          const isFinal = (latest as unknown as { isFinal?: boolean })?.isFinal ?? true;
          if (!transcript) return;
          if (!isFinal) {
            onPartialRef.current?.(transcript);
          } else {
            applyRecognizedSpeech(transcript);
          }
        };
        recognition.onerror = () => {
          setRmsLevel(0);
          setStatus('no_match');
          recognitionRef.current = null;
        };
        recognition.onend = () => {
          setRmsLevel(0);
          setStatus((prev) =>
            prev === 'listening' || prev === 'processing' ? 'no_match' : prev,
          );
          recognitionRef.current = null;
        };
        recognitionRef.current = recognition;
        setStatus('listening');
        recognition.start();
      } catch {
        setStatus('unavailable');
        recognitionRef.current = null;
      }
    },
    [applyRecognizedSpeech, language, releaseNativeListener, speechCtor],
  );

  const toggleVoiceSearch = useCallback(() => {
    if (isListening) {
      void cancelVoiceSearch();
      return;
    }
    void startVoiceSession();
  }, [cancelVoiceSearch, isListening, startVoiceSession]);

  return {
    status,
    setStatus,
    rmsLevel,
    isListening,
    animPhase,
    startVoiceSession,
    cancelVoiceSearch,
    toggleVoiceSearch,
  };
}
