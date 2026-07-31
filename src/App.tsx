import React, { useState, useEffect } from "react";
import { UserProfile, ChatContact, ChatMessage } from "./types";
import {
  INITIAL_MOCK_CONTACTS,
  INITIAL_MOCK_MESSAGES,
  GEMINI_CONTACT,
} from "./data/mockData";
import { Header } from "./components/Header";
import { ContactList } from "./components/ContactList";
import { ChatWindow } from "./components/ChatWindow";
import { NewChatModal } from "./components/NewChatModal";

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [lang, setLang] = useState<"fa" | "en">("fa");
  const [contacts, setContacts] = useState<ChatContact[]>(INITIAL_MOCK_CONTACTS);
  const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessage[]>>(INITIAL_MOCK_MESSAGES);
  const [activeContactEmail, setActiveContactEmail] = useState<string>("gemini-assistant@ai.studio");
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [isLoadingThreads, setIsLoadingThreads] = useState(false);

  // Fetch Auth Profile on load
  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (data.isAuthenticated) {
        setUser(data);
        fetchGmailThreads();
      } else {
        setUser({ email: "", name: "", isAuthenticated: false });
      }
    } catch (err) {
      console.error("Auth check failed:", err);
      setUser({ email: "", name: "", isAuthenticated: false });
    }
  };

  const fetchGmailThreads = async () => {
    setIsLoadingThreads(true);
    try {
      const res = await fetch("/api/gmail/threads");
      if (!res.ok) throw new Error("Failed to fetch threads");
      const data = await res.json();
      
      const gmailMessages: ChatMessage[] = data.messages || [];
      const newMessagesMap: Record<string, ChatMessage[]> = { ...messagesMap };
      const contactMap: Record<string, ChatContact> = {};

      // Retain Gemini contact always
      contactMap[GEMINI_CONTACT.email] = GEMINI_CONTACT;

      for (const msg of gmailMessages) {
        const contactEmail = msg.isMe ? msg.recipientEmail : msg.senderEmail;
        if (!contactEmail) continue;

        if (!newMessagesMap[contactEmail]) {
          newMessagesMap[contactEmail] = [];
        }
        
        // Prevent duplicate messages
        if (!newMessagesMap[contactEmail].some((m) => m.id === msg.id)) {
          newMessagesMap[contactEmail].push(msg);
        }

        // Build contact entry
        const contactName = msg.isMe ? contactEmail.split("@")[0] : msg.senderName || contactEmail;
        contactMap[contactEmail] = {
          email: contactEmail,
          name: contactName,
          lastMessage: msg.snippet || msg.body,
          lastTimestamp: msg.timestamp,
          unreadCount: msg.unread ? 1 : 0,
        };
      }

      setMessagesMap(newMessagesMap);

      // Convert contactMap to list
      const contactList = Object.values(contactMap).sort((a, b) => {
        if (a.isAi) return -1;
        if (b.isAi) return 1;
        return b.lastTimestamp - a.lastTimestamp;
      });

      setContacts(contactList);
    } catch (err) {
      console.error("Error fetching Gmail threads:", err);
    } finally {
      setIsLoadingThreads(false);
    }
  };

  const handleSendMessage = async (
    body: string,
    audioDataUrl?: string,
    transcribedText?: string
  ) => {
    const activeContact = contacts.find((c) => c.email === activeContactEmail);
    if (!activeContact) return;

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      threadId: `thread-${activeContactEmail}`,
      senderEmail: user?.email || "me",
      senderName: user?.name || (lang === "fa" ? "من" : "Me"),
      recipientEmail: activeContactEmail,
      subject: lang === "fa" ? "پیام جدید" : "New Message",
      body,
      snippet: body,
      timestamp: Date.now(),
      isMe: true,
      audioDataUrl,
      transcribedText,
    };

    // Update messages locally
    setMessagesMap((prev) => ({
      ...prev,
      [activeContactEmail]: [...(prev[activeContactEmail] || []), userMessage],
    }));

    // Update contact last message timestamp
    setContacts((prev) =>
      prev.map((c) =>
        c.email === activeContactEmail
          ? {
              ...c,
              lastMessage: body,
              lastTimestamp: Date.now(),
            }
          : c
      )
    );

    // If active contact is Gemini AI Assistant
    if (activeContact.isAi) {
      try {
        const currentHistory = [...(messagesMap[activeContactEmail] || []), userMessage];
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: currentHistory,
          }),
        });

        const data = await res.json();
        const aiReply: ChatMessage = {
          id: `ai-${Date.now()}`,
          threadId: `thread-gemini`,
          senderEmail: "gemini-assistant@ai.studio",
          senderName: "دستیار هوش مصنوعی Gemini",
          recipientEmail: user?.email || "me",
          subject: "پاسخ هوش مصنوعی",
          body: data.reply || "I am processing your request.",
          snippet: data.reply || "",
          timestamp: Date.now(),
          isMe: false,
          isAi: true,
        };

        setMessagesMap((prev) => ({
          ...prev,
          [activeContactEmail]: [...(prev[activeContactEmail] || []), aiReply],
        }));

        setContacts((prev) =>
          prev.map((c) =>
            c.email === activeContactEmail
              ? {
                  ...c,
                  lastMessage: data.reply || "",
                  lastTimestamp: Date.now(),
                }
              : c
          )
        );
      } catch (err) {
        console.error("Gemini AI error:", err);
      }
    } else if (user?.isAuthenticated) {
      // Send real email via Gmail API
      try {
        await fetch("/api/gmail/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: activeContactEmail,
            subject: "MailMessenger Message",
            body,
            audioDataUrl,
            transcribedText,
          }),
        });
      } catch (err) {
        console.error("Failed to send Gmail message:", err);
      }
    }
  };

  const handleAddContact = (email: string, name: string) => {
    const newContact: ChatContact = {
      email,
      name,
      lastMessage: lang === "fa" ? "شروع گفتگو" : "Conversation started",
      lastTimestamp: Date.now(),
      unreadCount: 0,
    };

    setContacts((prev) => [newContact, ...prev]);
    if (!messagesMap[email]) {
      setMessagesMap((prev) => ({ ...prev, [email]: [] }));
    }
    setActiveContactEmail(email);
  };

  const activeContact = contacts.find((c) => c.email === activeContactEmail) || null;
  const activeMessages = messagesMap[activeContactEmail] || [];

  return (
    <div
      dir={lang === "fa" ? "rtl" : "ltr"}
      className="flex flex-col h-screen w-screen bg-slate-950 font-sans text-slate-100 overflow-hidden antialiased"
    >
      <Header
        user={user}
        lang={lang}
        setLang={setLang}
        onRefresh={fetchGmailThreads}
        isLoading={isLoadingThreads}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ContactList
          contacts={contacts}
          activeContactEmail={activeContactEmail}
          onSelectContact={(c) => setActiveContactEmail(c.email)}
          onOpenNewChatModal={() => setIsNewChatModalOpen(true)}
          lang={lang}
        />

        <ChatWindow
          contact={activeContact}
          messages={activeMessages}
          onSendMessage={handleSendMessage}
          lang={lang}
          userAuthenticated={!!user?.isAuthenticated}
        />
      </div>

      <NewChatModal
        isOpen={isNewChatModalOpen}
        onClose={() => setIsNewChatModalOpen(false)}
        onAddContact={handleAddContact}
        lang={lang}
      />
    </div>
  );
}
