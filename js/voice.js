// Dainiki (दैनिकी) — Web Speech API helper for voice typing in the note field

import { getSpeechLang } from './i18n.js';

export function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isVoiceSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

/**
 * Start a single voice recognition session.
 * Returns a controller with stop().
 */
export function startVoiceInput({ lang, currency, onStart, onResult, onError, onEnd }) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    onError?.('unsupported');
    return null;
  }

  if (!navigator.onLine) {
    onError?.('offline');
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = getSpeechLang(lang, currency);
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  recognition.onstart = () => onStart?.();

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || '';
    if (transcript) {
      onResult?.(transcript.trim());
    }
  };

  recognition.onerror = (event) => {
    const code = event?.error || 'unknown';
    if (code === 'network') onError?.('offline');
    else onError?.(code);
  };

  recognition.onend = () => onEnd?.();

  try {
    recognition.start();
  } catch {
    onError?.('failed');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore if already stopped
      }
    }
  };
}
