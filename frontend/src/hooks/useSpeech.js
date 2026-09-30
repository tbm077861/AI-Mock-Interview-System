import { useCallback, useEffect, useRef, useState } from 'react';

const SPEECH_ERROR_MESSAGES = {
  'not-allowed': 'Bạn đã từ chối quyền dùng micro. Hãy cấp quyền micro cho trang web hoặc trả lời bằng cách gõ.',
  'service-not-allowed': 'Trình duyệt không cho phép dùng dịch vụ nhận giọng nói. Hãy trả lời bằng cách gõ.',
  'no-speech': 'Không nghe thấy giọng nói. Hãy nói gần micro hơn rồi thử lại.',
  'audio-capture': 'Không tìm thấy micro. Hãy kiểm tra thiết bị thu âm.',
  network: 'Mất kết nối tới dịch vụ nhận giọng nói. Hãy kiểm tra mạng rồi thử lại.',
};

// Nhận dạng giọng nói (Speech To Text) bằng Web Speech API của trình duyệt.
export function useSpeechRecognition(lang = 'vi-VN') {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [interim, setInterim] = useState('');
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
      let interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interimText += e.results[i][0].transcript;
      }
      setInterim(interimText);
      if (finalText && onResultRef.current) onResultRef.current(finalText);
    };
    rec.onerror = (e) => {
      if (e.error !== 'aborted') setError(SPEECH_ERROR_MESSAGES[e.error] || `Không nhận được giọng nói (${e.error}).`);
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
    };
    recognitionRef.current = rec;
    return () => {
      try { rec.stop(); } catch { /* bỏ qua */ }
    };
  }, [lang]);

  function start(onResult) {
    if (!recognitionRef.current) return;
    onResultRef.current = onResult;
    setError('');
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

  return { supported, listening, error, interim, start, stop };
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
