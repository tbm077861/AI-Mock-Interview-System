import { useCallback, useEffect, useRef, useState } from 'react';

// Nhận dạng giọng nói (Speech To Text) bằng Web Speech API của trình duyệt.
export function useSpeechRecognition(lang = 'vi-VN') {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const onResultRef = useRef(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    setSupported(true);
    const rec = new SR();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let finalText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
      }
      if (finalText && onResultRef.current) onResultRef.current(finalText);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    return () => {
      try { rec.stop(); } catch { /* bỏ qua */ }
    };
  }, [lang]);

  function start(onResult) {
    if (!recognitionRef.current) return;
    onResultRef.current = onResult;
    try {
      recognitionRef.current.start();
      setListening(true);
    } catch { /* đang chạy rồi */ }
  }

  function stop() {
    if (!recognitionRef.current) return;
    try { recognitionRef.current.stop(); } catch { /* bỏ qua */ }
    setListening(false);
  }

  return { supported, listening, start, stop };
}

export function useTextToSpeech(lang = 'vi-VN') {
  const [supported] = useState(() => typeof window !== 'undefined' && 'speechSynthesis' in window);
  const [speaking, setSpeaking] = useState(false);
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const stop = useCallback(() => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const toggle = useCallback(
    (text) => {
      if (!supported || !text) return;
      if (window.speechSynthesis.speaking) {
        stop();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const currentLang = langRef.current;
      utterance.lang = currentLang;
      const voices = window.speechSynthesis.getVoices();
      const prefix = currentLang.slice(0, 2).toLowerCase();
      const voice =
        voices.find((v) => v.lang?.toLowerCase() === currentLang.toLowerCase()) ||
        voices.find((v) => v.lang?.toLowerCase().startsWith(prefix));
      if (voice) utterance.voice = voice;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [supported, stop]
  );

  return { supported, speaking, toggle, stop };
}
