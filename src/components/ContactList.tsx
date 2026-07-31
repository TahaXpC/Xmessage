import React, { useState } from "react";
import { ChatContact } from "../types";
import { Search, Plus, Sparkles, User, MessageSquare, Bot } from "lucide-react";

interface ContactListProps {
  contacts: ChatContact[];
  activeContactEmail: string;
  onSelectContact: (contact: ChatContact) => void;
  onOpenNewChatModal: () => void;
  lang: "fa" | "en";
}

export const ContactList: React.FC<ContactListProps> = ({
  contacts,
  activeContactEmail,
  onSelectContact,
  onOpenNewChatModal,
  lang,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const isFa = lang === "fa";

  const filteredContacts = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatTime = (ts: number) => {
    const date = new Date(ts);
    return date.toLocaleTimeString(isFa ? "fa-IR" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="w-full md:w-80 bg-white border-l md:border-l-0 md:border-r border-slate-200 flex flex-col h-full shrink-0 shadow-xs">
      {/* Search & Add Bar */}
      <div className="p-4 border-b border-slate-100 space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFa ? "جستجو در گفتگوها..." : "Search chat or email..."}
              className="w-full bg-slate-50 text-slate-800 text-xs pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 transition-all placeholder-slate-400"
            />
          </div>
          <button
            onClick={onOpenNewChatModal}
            className="p-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-all flex items-center justify-center shrink-0 shadow-md shadow-indigo-100"
            title={isFa ? "ارسال ایمیل به مخاطب جدید" : "New Email Chat"}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Contacts List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100/70 p-2 space-y-1">
        {filteredContacts.length === 0 ? (
          <div className="p-6 text-center text-slate-400 text-xs">
            {isFa ? "مخاطبی یافت نشد." : "No contacts found."}
          </div>
        ) : (
          filteredContacts.map((contact) => {
            const isActive = contact.email === activeContactEmail;
            return (
              <button
                key={contact.email}
                onClick={() => onSelectContact(contact)}
                className={`w-full p-3 text-left flex items-start gap-3 rounded-xl transition-all ${
                  isActive
                    ? "bg-indigo-50/70 border-r-4 border-indigo-600 shadow-2xs"
                    : "hover:bg-slate-50"
                }`}
              >
                {/* Avatar */}
                <div className="relative shrink-0">
                  {contact.isAi ? (
                    <div className="w-11 h-11 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold shadow-xs">
                      <Bot className="w-6 h-6" />
                    </div>
                  ) : contact.picture ? (
                    <img
                      src={contact.picture}
                      alt={contact.name}
                      className="w-11 h-11 rounded-full object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold flex items-center justify-center text-sm">
                      {contact.name ? contact.name.charAt(0).toUpperCase() : <User className="w-4 h-4 text-slate-500" />}
                    </div>
                  )}
                  {contact.isAi && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-indigo-600 rounded-full flex items-center justify-center text-[9px] text-white font-bold border-2 border-white">
                      <Sparkles className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <h3 className={`text-xs font-bold truncate ${isActive ? "text-slate-900" : "text-slate-800"}`}>
                      {contact.name}
                    </h3>
                    <span className="text-[10px] text-slate-400 shrink-0 ml-1">
                      {formatTime(contact.lastTimestamp)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate leading-relaxed">
                    {contact.lastMessage || (isFa ? "بدون پیام" : "No messages")}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1">
                    {contact.isAi && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700">
                        {isFa ? "دستیار AI" : "AI Assistant"}
                      </span>
                    )}
                    {contact.email !== "gemini-assistant@ai.studio" && (
                      <span className="text-[9px] text-slate-400 truncate max-w-[140px]">
                        {contact.email}
                      </span>
                    )}
                  </div>
                </div>

                {/* Unread count */}
                {contact.unreadCount > 0 && (
                  <span className="bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 shadow-2xs">
                    {contact.unreadCount}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Footer info banner */}
      <div className="p-3 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-2">
        <MessageSquare className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
        <span>
          {isFa ? "ارسال و دریافت پیام‌ها بر بستر ایمیل واقعی جیمیل" : "All messages synced over real Gmail protocol"}
        </span>
      </div>
    </div>
  );
};
