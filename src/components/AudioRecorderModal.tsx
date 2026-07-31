import React, { useState, useRef, useEffect } from "react";
import { Mic, Square, Play, Pause, RefreshCw, Send, Check, Sparkles, Volume2, X } from "lucide-react";

interface AudioRecorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (audioDataUrl: string, transcribedText: string) => void;
  lang: "fa" | "en";
}

export const AudioRecorderModal: React.FC<AudioRecorderModalProps> = ({
  isOpen,
  onClose,
  onComplete,
  lang,
}) => {
  const isFa = lang === "fa";
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribedText, setTranscribedText] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopRecording();
      setAudioBlob(null);
      setAudioUrl(null);
      setTranscribedText("");
      setRecordingTime(0);
    }
  }, [isOpen]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(audioBlob);
        setAudioBlob(audioBlob);
        setAudioUrl(url);
        // Automatically start transcribing with Gemini
        transcribeAudioWithGemini(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Microphone access denied or error:", err);
      alert(isFa ? "خطا در دسترسی به میکروفون. لطفاً مجوز را بررسی کنید." : "Microphone access denied. Please allow microphone permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      clearInterval(timerRef.current);
    }
  };

  const transcribeAudioWithGemini = async (blob: Blob) => {
    setIsTranscribing(true);
    try {
      // Convert blob to base64
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64Data = reader.result as string;
        const response = await fetch("/api/ai/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: base64Data,
            mimeType: blob.type || "audio/webm",
          }),
        });

        const data = await response.json();
        if (data.text) {
          setTranscribedText(data.text);
        } else {
          setTranscribedText(isFa ? "پیامی تشخیص داده نشد." : "No clear speech detected.");
        }
        setIsTranscribing(false);
      };
    } catch (error) {
      console.error("Transcription error:", error);
      setIsTranscribing(false);
    }
  };

  const togglePlayback = () => {
    if (!audioElementRef.current && audioUrl) {
      audioElementRef.current = new Audio(audioUrl);
      audioElementRef.current.onended = () => setIsPlaying(false);
    }

    if (audioElementRef.current) {
      if (isPlaying) {
        audioElementRef.current.pause();
        setIsPlaying(false);
      } else {
        audioElementRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const handleSend = () => {
    if (!audioUrl && !transcribedText) return;
    onComplete(audioUrl || "", transcribedText);
    onClose();
  };

  if (!isOpen) return null;

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200/80 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5 text-slate-800 relative">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-1">
          <h3 className="text-base font-bold text-slate-900 flex items-center justify-center gap-2">
            <Mic className="w-5 h-5 text-indigo-600" />
            {isFa ? "ضبط صدای پیام و تبدیل به متن" : "Record Voice & Transcribe"}
          </h3>
          <p className="text-xs text-slate-500">
            {isFa
              ? "صدای خود را ضبط کنید تا هوش مصنوعی Gemini آن را به متن تبدیل کند."
              : "Record your voice; Gemini AI will accurately transcribe it."}
          </p>
        </div>

        {/* Recording Visual Stage */}
        <div className="bg-slate-50 rounded-xl p-6 border border-slate-200 flex flex-col items-center justify-center space-y-4 shadow-2xs">
          {/* Timer Display */}
          <div className="font-mono text-2xl font-bold tracking-wider text-indigo-600">
            {formatTimer(recordingTime)}
          </div>

          {/* Waveform / Mic Button */}
          {isRecording ? (
            <div className="flex flex-col items-center gap-3">
              <div className="relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75"></span>
                <button
                  onClick={stopRecording}
                  className="relative w-16 h-16 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg shadow-rose-200 hover:scale-105 transition-transform"
                >
                  <Square className="w-6 h-6 fill-current" />
                </button>
              </div>
              <span className="text-xs text-rose-600 font-bold animate-pulse">
                {isFa ? "در حال ضبط... (برای اتمام کلیک کنید)" : "Recording... (Click to stop)"}
              </span>
            </div>
          ) : audioUrl ? (
            <div className="flex items-center gap-4">
              <button
                onClick={togglePlayback}
                className="w-12 h-12 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-200 hover:bg-indigo-700 transition-colors"
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <button
                onClick={startRecording}
                className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 transition-colors shadow-2xs"
              >
                <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                {isFa ? "ضبط مجدد" : "Record Again"}
              </button>
            </div>
          ) : (
            <button
              onClick={startRecording}
              className="w-16 h-16 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-lg shadow-indigo-200 hover:scale-105 transition-transform"
            >
              <Mic className="w-7 h-7" />
            </button>
          )}
        </div>

        {/* Gemini Speech-to-Text Transcription Box */}
        {(isTranscribing || transcribedText) && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-indigo-700">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                {isFa ? "متن پیاده‌شده با Gemini 3.5 Flash:" : "Speech-to-Text Transcript:"}
              </span>
              {isTranscribing && (
                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin text-indigo-600" />
                  {isFa ? "در حال پردازش..." : "Transcribing..."}
                </span>
              )}
            </div>

            <textarea
              value={transcribedText}
              onChange={(e) => setTranscribedText(e.target.value)}
              placeholder={isFa ? "متن پیاده‌شده اینجا ظاهر می‌شود..." : "Transcribed text will appear here..."}
              rows={3}
              className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 resize-none leading-relaxed shadow-2xs"
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-colors"
          >
            {isFa ? "انصراف" : "Cancel"}
          </button>
          <button
            onClick={handleSend}
            disabled={!audioUrl && !transcribedText}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-200 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {isFa ? "تأیید و افزودن به پیام" : "Use Audio & Transcript"}
          </button>
        </div>
      </div>
    </div>
  );
};
