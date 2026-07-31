import React from "react";
import { Sparkles, X, FileText } from "lucide-react";

interface SummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: string;
  isLoading: boolean;
  lang: "fa" | "en";
}

export const SummaryModal: React.FC<SummaryModalProps> = ({
  isOpen,
  onClose,
  summary,
  isLoading,
  lang,
}) => {
  const isFa = lang === "fa";

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200/80 w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-4 text-slate-800 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-2xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isFa ? "خلاصه هوشمند گفتگو (Gemini Summary)" : "AI Thread Summary"}
            </h3>
            <p className="text-xs text-slate-500">
              {isFa ? "چکیده نکات مهم این گفتگو" : "Key points summarized by Gemini AI"}
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-h-[120px] text-xs leading-relaxed text-slate-700">
          {isLoading ? (
            <div className="flex items-center justify-center h-28 text-slate-500 gap-2">
              <Sparkles className="w-4 h-4 animate-spin text-indigo-600" />
              <span>{isFa ? "در حال خلاصه کردن گفتگو..." : "Generating AI summary..."}</span>
            </div>
          ) : (
            <div className="whitespace-pre-line">{summary}</div>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
          >
            {isFa ? "بستن" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
};
