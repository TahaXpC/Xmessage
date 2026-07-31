import React from "react";
import { UserProfile } from "../types";
import { Mail, Sparkles, LogIn, LogOut, Globe, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";

interface HeaderProps {
  user: UserProfile | null;
  lang: "fa" | "en";
  setLang: (lang: "fa" | "en") => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  lang,
  setLang,
  onRefresh,
  isLoading,
}) => {
  const isFa = lang === "fa";

  const handleGoogleLogin = () => {
    window.location.href = "/api/auth/google";
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.reload();
    } catch (e) {
      console.error("Logout failed:", e);
    }
  };

  return (
    <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 text-slate-800 px-4 flex items-center justify-between shrink-0 shadow-xs z-10">
      {/* Brand & Logo */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200 text-white font-bold">
          <Mail className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-lg tracking-tight text-slate-800">
              {isFa ? "ایمیلگرام (MailMessenger)" : "MailMessenger"}
            </h1>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-500" /> AI Powered
            </span>
          </div>
          <p className="text-xs text-slate-500 font-normal">
            {isFa ? "گفتگو، ضبط صوت و تبدیل به متن با جمی‌نای" : "Email Messenger with Speech-to-Text & Gemini AI"}
          </p>
        </div>
      </div>

      {/* Center status / Refresh */}
      <div className="hidden md:flex items-center gap-3 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200/80 text-xs shadow-2xs">
        {user?.isAuthenticated ? (
          <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            {isFa ? "متصل به جیمیل واقعی" : "Gmail Connected"}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-amber-600 font-medium">
            <AlertCircle className="w-4 h-4 text-amber-500" />
            {isFa ? "حالت پیش‌نمایش (جهت ارسال واقعی وارد شوید)" : "Preview Mode (Sign in for real Gmail)"}
          </span>
        )}
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="p-1 hover:bg-slate-200/70 text-slate-600 rounded-full transition-transform active:rotate-180"
          title={isFa ? "بروزرسانی پیام‌ها" : "Refresh Messages"}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-indigo-600" : ""}`} />
        </button>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2">
        {/* Language Switcher */}
        <button
          onClick={() => setLang(isFa ? "en" : "fa")}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-xs font-semibold flex items-center gap-1.5 border border-slate-200 transition-colors"
          title={isFa ? "تغییر زبان به انگلیسی" : "Switch language to Persian"}
        >
          <Globe className="w-3.5 h-3.5 text-indigo-600" />
          <span>{isFa ? "English" : "فارسی"}</span>
        </button>

        {/* User Account Login/Logout */}
        {user?.isAuthenticated ? (
          <div className="flex items-center gap-2 bg-slate-100 pl-1.5 pr-3 py-1 rounded-full border border-slate-200">
            {user.picture ? (
              <img src={user.picture} alt={user.name} className="w-7 h-7 rounded-full object-cover border border-indigo-400" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="hidden sm:block text-left text-xs max-w-[120px] truncate">
              <div className="font-semibold text-slate-800 truncate">{user.name}</div>
              <div className="text-[10px] text-slate-500 truncate">{user.email}</div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1 hover:bg-rose-100 text-slate-500 hover:text-rose-600 rounded-full transition-colors ml-1"
              title={isFa ? "خروج از حساب" : "Logout"}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={handleGoogleLogin}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-200 transition-all hover:scale-105"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{isFa ? "ورود با گوگل" : "Sign in with Google"}</span>
          </button>
        )}
      </div>
    </header>
  );
};
