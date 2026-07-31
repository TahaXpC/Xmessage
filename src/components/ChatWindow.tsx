import React, { useState, useEffect, useRef } from "react";
import { ChatContact, ChatMessage } from "../types";
import {
  Send,
  Mic,
  Sparkles,
  Bot,
  User,
  Wand2,
  Search,
  Brain,
  FileText,
  Volume2,
  Copy,
  Check,
  ExternalLink,
  Paperclip,
  RefreshCw,
} from "lucide-react";
import { AudioRecorderModal } from "./AudioRecorderModal";
import { SummaryModal } from "./SummaryModal";
import { AiToolsMenu } from "./AiToolsMenu";

interface ChatWindowProps {
  contact: ChatContact | null;
  messages: ChatMessage[];
  onSendMessage: (
    body: string,
    audioDataUrl?: string,
    transcribedText?: string
  ) => Promise<void>;
  lang: "fa" | "en";
  userAuthenticated: boolean;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  contact,
  messages,
  onSendMessage,
  lang,
  userAuthenticated,
}) => {
  const isFa = lang === "fa";
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);
  const [isAiMenuOpen, setIsAiMenuOpen] = useState(false);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [summaryText, setSummaryText] = useState("");
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);

  // Gemini specific controls
  const [useGrounding, setUseGrounding] = useState(false);
  const [useThinking, setUseThinking] = useState(false);

  // Audio & Transcribe attachment state
  const [attachedAudioUrl, setAttachedAudioUrl] = useState<string | null>(null);
  const [attachedTranscript, setAttachedTranscript] = useState<string | null>(null);

  // Smart Replies state
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Fetch Smart Replies when message thread changes
  useEffect(() => {
    if (messages.length > 0 && contact && !contact.isAi) {
      fetchSmartReplies();
    } else {
      setSmartReplies([]);
    }
  }, [messages, contact]);

  const fetchSmartReplies = async () => {
    try {
      setLoadingReplies(true);
      const res = await fetch("/api/ai/smart-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadMessages: messages.slice(-4),
          lang,
        }),
      });
      const data = await res.json();
      if (data.suggestions && Array.isArray(data.suggestions)) {
        setSmartReplies(data.suggestions);
      }
    } catch (e) {
      console.error("Smart replies error:", e);
    } finally {
      setLoadingReplies(false);
    }
  };

  const handleSend = async () => {
    if (!inputText.trim() && !attachedAudioUrl && !attachedTranscript) return;

    const body = inputText.trim() || attachedTranscript || (isFa ? "[پیام صوتی]" : "[Voice Message]");
    const audioUrl = attachedAudioUrl || undefined;
    const transcript = attachedTranscript || undefined;

    setInputText("");
    setAttachedAudioUrl(null);
    setAttachedTranscript(null);
    setIsSending(true);

    try {
      await onSendMessage(body, audioUrl, transcript);
    } catch (err) {
      console.error("Send error:", err);
    } finally {
      setIsSending(false);
    }
  };

  const handleAudioComplete = (audioUrl: string, transcript: string) => {
    if (audioUrl) setAttachedAudioUrl(audioUrl);
    if (transcript) {
      setAttachedTranscript(transcript);
      if (!inputText) {
        setInputText(transcript);
      }
    }
  };

  const handleAiToolOption = async (option: string) => {
    setIsAiMenuOpen(false);
    if (!inputText.trim()) return;

    setIsPolishing(true);
    try {
      let tone = "professional";
      let targetLang = isFa ? "fa" : "en";

      if (option === "friendly") tone = "friendly";
      if (option === "concise") tone = "concise";
      if (option === "translate_fa") targetLang = "fa";
      if (option === "translate_en") targetLang = "en";

      const res = await fetch("/api/ai/polish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draftText: inputText,
          tone,
          targetLang,
        }),
      });
      const data = await res.json();
      if (data.polishedText) {
        setInputText(data.polishedText);
      }
    } catch (err) {
      console.error("Polish error:", err);
    } finally {
      setIsPolishing(false);
    }
  };

  const handleSummarizeThread = async () => {
    setIsSummaryOpen(true);
    setIsSummarizing(true);
    try {
      const res = await fetch("/api/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
      });
      const data = await res.json();
      setSummaryText(data.summary || (isFa ? "خلاصه‌ای دریافت نشد." : "No summary available."));
    } catch (e) {
      console.error("Summarize error:", e);
      setSummaryText(isFa ? "خطا در برقراری ارتباط با هوش مصنوعی." : "Error calling Gemini summary.");
    } finally {
      setIsSummarizing(false);
    }
  };

  if (!contact) {
    return (
      <div className="flex-1 bg-slate-50/50 flex flex-col items-center justify-center text-center p-6 text-slate-500">
        <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 shadow-sm">
          <Bot className="w-8 h-8" />
        </div>
        <h3 className="text-sm font-bold text-slate-800">
          {isFa ? "یک گفتگو را از لیست انتخاب کنید" : "Select a conversation to start messaging"}
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm">
          {isFa
            ? "می‌توانید با دستیار هوشمند Gemini گفتگو کنید یا با هر آدرس ایمیل واقعی پیام تبادل نمایید."
            : "Chat with Gemini AI assistant or exchange emails with any real address."}
        </p>
      </div>
    );
  }

  const isAiContact = contact.isAi;

  return (
    <div className="flex-1 bg-[#f8fafc] flex flex-col h-full min-w-0 relative">
      {/* Header Bar */}
      <div className="h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 flex items-center justify-between shrink-0 shadow-2xs z-10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            {isAiContact ? (
              <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shadow-xs">
                <Bot className="w-5 h-5" />
              </div>
            ) : contact.picture ? (
              <img
                src={contact.picture}
                alt={contact.name}
                className="w-10 h-10 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-sm border border-slate-200">
                {contact.name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate flex items-center gap-2">
              {contact.name}
              {isAiContact && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-600" />
                  Gemini AI
                </span>
              )}
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              {isAiContact ? (isFa ? "دستیار هوش مصنوعی (ارسال ایمیل)" : "Official AI Buddy") : contact.email}
            </p>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-2">
          {/* AI Grounding / Thinking Toggles for AI Chat */}
          {isAiContact && (
            <div className="hidden sm:flex items-center gap-2 mr-2">
              <button
                onClick={() => setUseGrounding(!useGrounding)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-all ${
                  useGrounding
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-2xs"
                    : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                }`}
                title={isFa ? "فعالسازی جستجوی آنلاین گوگل در Gemini" : "Enable Google Search Grounding"}
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isFa ? "جستجوی گوگل" : "Search"}</span>
              </button>

              <button
                onClick={() => setUseThinking(!useThinking)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-all ${
                  useThinking
                    ? "bg-purple-50 text-purple-700 border-purple-300 shadow-2xs"
                    : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                }`}
                title={isFa ? "حالت تفکر عمیق (Thinking High)" : "High Thinking Mode"}
              >
                <Brain className="w-3.5 h-3.5 text-purple-600" />
                <span>{isFa ? "تفکر عمیق" : "Deep Think"}</span>
              </button>
            </div>
          )}

          {/* Summarize button */}
          {!isAiContact && messages.length > 0 && (
            <button
              onClick={handleSummarizeThread}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden sm:inline">
                {isFa ? "خلاصه گفتگو" : "Summarize Thread"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <Sparkles className="w-8 h-8 text-indigo-400/60 mb-2" />
            <p className="text-xs">
              {isFa
                ? "هنوز پیامی در این گفتگو وجود ندارد. نخستین پیام را بفرستید!"
                : "No messages in this thread yet. Say hello!"}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.isMe;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMe ? "items-end" : "items-start"} space-y-1`}
              >
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400 px-1 font-medium">
                  <span>{msg.senderName}</span>
                  <span>•</span>
                  <span>
                    {new Date(msg.timestamp).toLocaleTimeString(isFa ? "fa-IR" : "en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs leading-relaxed space-y-2 shadow-xs ${
                    isMe
                      ? "bg-indigo-600 text-white rounded-br-xs shadow-md shadow-indigo-100"
                      : msg.isAi
                      ? "bg-indigo-50/90 border border-indigo-100 text-slate-800 rounded-bl-xs shadow-2xs"
                      : "bg-white border border-slate-200/80 text-slate-800 rounded-bl-xs shadow-2xs"
                  }`}
                >
                  {/* Subject if available */}
                  {msg.subject && !isAiContact && (
                    <div className={`text-[11px] font-bold pb-1.5 mb-1 border-b ${isMe ? "border-indigo-500/50 text-indigo-100" : "border-slate-200 text-indigo-700"}`}>
                      {msg.subject}
                    </div>
                  )}

                  {/* Body text */}
                  <div className="whitespace-pre-line dir-auto leading-relaxed">
                    {msg.body}
                  </div>

                  {/* Audio Player Card if available */}
                  {msg.audioDataUrl && (
                    <div className={`p-2.5 rounded-xl flex items-center gap-3 border ${isMe ? "bg-indigo-700/60 border-indigo-500/40" : "bg-slate-50 border-slate-200"}`}>
                      <Volume2 className={`w-4 h-4 shrink-0 ${isMe ? "text-indigo-200" : "text-indigo-600"}`} />
                      <audio controls src={msg.audioDataUrl} className="w-full h-7 rounded" />
                    </div>
                  )}

                  {/* Speech-to-Text Transcript Badge */}
                  {msg.transcribedText && (
                    <div className={`p-2.5 rounded-xl border space-y-1 text-[11px] ${isMe ? "bg-indigo-700/50 border-indigo-400/40 text-indigo-100" : "bg-slate-50 border-slate-200 text-slate-700"}`}>
                      <div className={`flex items-center gap-1 font-bold text-[10px] ${isMe ? "text-indigo-200" : "text-indigo-700"}`}>
                        <Sparkles className="w-3 h-3" />
                        {isFa ? "متن پیاده‌شده از صدای ضبط‌شده:" : "Transcribed Audio:"}
                      </div>
                      <p className="italic">"{msg.transcribedText}"</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Smart Reply Floating Chips */}
      {smartReplies.length > 0 && !isAiContact && (
        <div className="px-4 py-2 bg-white border-t border-slate-200/80 flex items-center gap-2 overflow-x-auto shrink-0 shadow-2xs">
          <span className="text-[10px] font-bold text-indigo-600 shrink-0 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            {isFa ? "پیشنهاد پاسخ:" : "Smart Replies:"}
          </span>
          {smartReplies.map((reply, idx) => (
            <button
              key={idx}
              onClick={() => setInputText(reply)}
              className="px-3 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 text-xs shrink-0 transition-all font-medium"
            >
              {reply}
            </button>
          ))}
        </div>
      )}

      {/* Attachment Preview Chip if recorded audio attached */}
      {(attachedAudioUrl || attachedTranscript) && (
        <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-200 flex items-center justify-between text-xs text-indigo-900">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-indigo-600" />
            <span className="font-medium">
              {isFa
                ? "پیام صوتی آماده ارسال است"
                : "Voice recording attached"}
            </span>
          </div>
          <button
            onClick={() => {
              setAttachedAudioUrl(null);
              setAttachedTranscript(null);
            }}
            className="text-xs text-rose-600 hover:underline font-bold"
          >
            {isFa ? "حذف" : "Remove"}
          </button>
        </div>
      )}

      {/* Composer Input Footer */}
      <div className="p-3 border-t border-slate-200/80 bg-white relative shrink-0 shadow-lg">
        {/* AI Tools Popup Menu */}
        {isAiMenuOpen && (
          <AiToolsMenu
            onSelectOption={handleAiToolOption}
            lang={lang}
            isLoading={isPolishing}
          />
        )}

        <div className="flex items-end gap-2">
          {/* AI Draft Polish Tool Button */}
          <button
            onClick={() => setIsAiMenuOpen(!isAiMenuOpen)}
            disabled={isPolishing}
            className={`p-2.5 rounded-xl border transition-all ${
              isAiMenuOpen
                ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-100"
                : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
            }`}
            title={isFa ? "کمک‌یار هوش مصنوعی (ترجمه، تنظیم لحن)" : "AI Draft Assistant"}
          >
            <Wand2 className={`w-4 h-4 ${isPolishing ? "animate-spin text-indigo-500" : "text-indigo-600"}`} />
          </button>

          {/* Audio Recorder Trigger */}
          <button
            onClick={() => setIsRecorderOpen(true)}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
            title={isFa ? "ضبط صدا و تبدیل به متن" : "Record voice & transcribe"}
          >
            <Mic className="w-4 h-4 text-indigo-600" />
          </button>

          {/* Text Input Area */}
          <div className="flex-1 relative">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                isAiContact
                  ? isFa
                    ? "از Gemini هر سوالی داری بپرس یا بگو برات ایمیل بنویسه..."
                    : "Ask Gemini AI anything or request an email draft..."
                  : isFa
                  ? "پیام خود را بنویسید (Enter برای ارسال)..."
                  : "Type your message (Enter to send)..."
              }
              rows={1}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100/60 resize-none max-h-32 leading-relaxed transition-all placeholder-slate-400"
            />
          </div>

          {/* Send Button */}
          <button
            onClick={handleSend}
            disabled={isSending || (!inputText.trim() && !attachedAudioUrl)}
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-all shadow-md shadow-indigo-200 disabled:opacity-40 shrink-0"
            title={isFa ? "ارسال پیام" : "Send Message"}
          >
            {isSending ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Modals */}
      <AudioRecorderModal
        isOpen={isRecorderOpen}
        onClose={() => setIsRecorderOpen(false)}
        onComplete={handleAudioComplete}
        lang={lang}
      />

      <SummaryModal
        isOpen={isSummaryOpen}
        onClose={() => setIsSummaryOpen(false)}
        summary={summaryText}
        isLoading={isSummarizing}
        lang={lang}
      />
    </div>
  );
};
