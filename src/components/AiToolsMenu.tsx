import React from "react";
import { Sparkles, Wand2, Languages, Briefcase, Smile, Minimize2 } from "lucide-react";

interface AiToolsMenuProps {
  onSelectOption: (option: string) => void;
  lang: "fa" | "en";
  isLoading: boolean;
}

export const AiToolsMenu: React.FC<AiToolsMenuProps> = ({
  onSelectOption,
  lang,
  isLoading,
}) => {
  const isFa = lang === "fa";

  const tools = [
    {
      id: "professional",
      icon: Briefcase,
      label: isFa ? "لحن رسمی و اداری" : "Make Professional",
    },
    {
      id: "friendly",
      icon: Smile,
      label: isFa ? "لحن صمیمی" : "Make Friendly",
    },
    {
      id: "concise",
      icon: Minimize2,
      label: isFa ? "خلاصه و کوتاه" : "Make Concise",
    },
    {
      id: "translate_fa",
      icon: Languages,
      label: isFa ? "ترجمه به فارسی" : "Translate to Persian",
    },
    {
      id: "translate_en",
      icon: Languages,
      label: isFa ? "ترجمه به انگلیسی" : "Translate to English",
    },
  ];

  return (
    <div className="absolute bottom-full mb-2 right-0 bg-white border border-slate-200/80 rounded-xl p-2 shadow-xl z-30 w-56 text-xs space-y-1">
      <div className="px-2.5 py-1 text-[10px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-1.5">
        <Wand2 className="w-3.5 h-3.5" />
        {isFa ? "ابزارهای هوش مصنوعی" : "Gemini AI Helper"}
      </div>

      {tools.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.id}
            disabled={isLoading}
            onClick={() => onSelectOption(t.id)}
            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 flex items-center gap-2 transition-colors disabled:opacity-50 font-medium"
          >
            <Icon className="w-3.5 h-3.5 text-indigo-600" />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
};
