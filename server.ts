import express from "express";
import path from "path";
import cookieParser from "cookie-parser";
import { google } from "googleapis";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(cookieParser());

// Initialize Gemini Client
const getGenAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is missing.");
  }
  return new GoogleGenAI({ apiKey });
};

// OAuth2 Setup
const getOAuth2Client = (req?: express.Request) => {
  const appUrl = (process.env.APP_URL || (req ? `${req.protocol}://${req.get("host")}` : "http://localhost:3000")).replace(/\/$/, "");
  const clientId = process.env.CLIENT_ID || process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || "";
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
};

// Helper to get authenticated OAuth client from cookie
const getAuthenticatedClient = (req: express.Request) => {
  const tokenCookie = req.cookies.gmail_tokens;
  if (!tokenCookie) return null;
  try {
    const tokens = typeof tokenCookie === "string" ? JSON.parse(tokenCookie) : tokenCookie;
    const oauth2Client = getOAuth2Client(req);
    oauth2Client.setCredentials(tokens);
    return oauth2Client;
  } catch (err) {
    console.error("Error parsing token cookie:", err);
    return null;
  }
};

// ==================== AUTH ROUTES ====================

app.get("/api/auth/google", (req, res) => {
  try {
    const oauth2Client = getOAuth2Client(req);
    const scopes = [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.modify",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
    ];
    const url = oauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: scopes,
      prompt: "consent",
    });
    res.redirect(url);
  } catch (error: any) {
    console.error("Auth redirect error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/auth/google/callback", async (req, res) => {
  try {
    const code = req.query.code as string;
    if (!code) {
      return res.status(400).send("No authorization code returned.");
    }
    const oauth2Client = getOAuth2Client(req);
    const { tokens } = await oauth2Client.getToken(code);
    
    // Cookie options
    res.cookie("gmail_tokens", JSON.stringify(tokens), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: "lax",
    });

    res.redirect("/");
  } catch (error: any) {
    console.error("Auth callback error:", error);
    res.status(500).send(`Authentication failed: ${error.message}`);
  }
});

app.get("/api/auth/me", async (req, res) => {
  const oauth2Client = getAuthenticatedClient(req);
  if (!oauth2Client) {
    return res.json({ isAuthenticated: false });
  }
  try {
    const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
    const { data } = await oauth2.userinfo.get();
    return res.json({
      isAuthenticated: true,
      email: data.email,
      name: data.name || data.email,
      picture: data.picture,
    });
  } catch (err: any) {
    console.error("Error fetching user profile:", err.message);
    return res.json({ isAuthenticated: false });
  }
});

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("gmail_tokens");
  res.json({ success: true });
});

// ==================== GMAIL API ROUTES ====================

app.get("/api/gmail/threads", async (req, res) => {
  const oauth2Client = getAuthenticatedClient(req);
  if (!oauth2Client) {
    return res.status(401).json({ error: "Not authenticated with Gmail" });
  }

  try {
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    // Get user email
    const profile = await gmail.users.getProfile({ userId: "me" });
    const myEmail = profile.data.emailAddress || "";

    // List recent threads
    const threadList = await gmail.users.threads.list({
      userId: "me",
      maxResults: 20,
    });

    const threads = threadList.data.threads || [];
    const threadDetails = await Promise.all(
      threads.slice(0, 15).map(async (t) => {
        try {
          const thread = await gmail.users.threads.get({
            userId: "me",
            id: t.id!,
            format: "full",
          });
          return thread.data;
        } catch (e) {
          return null;
        }
      })
    );

    const validThreads = threadDetails.filter(Boolean);

    // Format threads into message list
    const parsedMessages: any[] = [];
    for (const thread of validThreads) {
      if (!thread || !thread.messages) continue;
      for (const msg of thread.messages) {
        const headers = msg.payload?.headers || [];
        const getHeader = (name: string) =>
          headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

        const from = getHeader("From");
        const to = getHeader("To");
        const subject = getHeader("Subject");
        const dateStr = getHeader("Date");
        const timestamp = msg.internalDate ? parseInt(msg.internalDate) : new Date(dateStr).getTime() || Date.now();

        // Extract body snippet
        let body = msg.snippet || "";
        
        // Helper to extract email address from "Name <email@domain.com>"
        const extractEmail = (str: string) => {
          const match = str.match(/<([^>]+)>/);
          return match ? match[1] : str.trim();
        };

        const extractName = (str: string) => {
          const match = str.match(/^(.*?)</);
          return match ? match[1].replace(/["']/g, "").trim() : str.split("@")[0];
        };

        const senderEmail = extractEmail(from);
        const senderName = extractName(from) || senderEmail;
        const recipientEmail = extractEmail(to);

        parsedMessages.push({
          id: msg.id,
          threadId: thread.id,
          senderEmail,
          senderName,
          recipientEmail,
          subject,
          body,
          snippet: msg.snippet || "",
          timestamp,
          isMe: senderEmail.toLowerCase() === myEmail.toLowerCase(),
          unread: msg.labelIds?.includes("UNREAD"),
        });
      }
    }

    res.json({
      myEmail,
      messages: parsedMessages,
    });
  } catch (error: any) {
    console.error("Error fetching Gmail threads:", error);
    res.status(500).json({ error: error.message || "Failed to fetch Gmail threads" });
  }
});

app.post("/api/gmail/send", async (req, res) => {
  const oauth2Client = getAuthenticatedClient(req);
  if (!oauth2Client) {
    return res.status(401).json({ error: "Not authenticated with Gmail" });
  }

  const { to, subject, body, audioDataUrl, transcribedText } = req.body;
  if (!to || !body) {
    return res.status(400).json({ error: "Recipient ('to') and 'body' are required." });
  }

  try {
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    
    // Construct email message content
    let fullContent = body;
    if (transcribedText && transcribedText !== body) {
      fullContent += `\n\n🎤 Transcribed Audio:\n"${transcribedText}"`;
    }
    if (audioDataUrl) {
      fullContent += `\n\n[Voice Message Attached]`;
    }

    const utf8Subject = `=?utf-8?B?${Buffer.from(subject || "Message from MailMessenger").toString("base64")}?=`;
    const messageParts = [
      `To: ${to}`,
      "Content-Type: text/plain; charset=utf-8",
      "MIME-Version: 1.0",
      `Subject: ${utf8Subject}`,
      "",
      fullContent,
    ];

    const message = messageParts.join("\n");
    const encodedMessage = Buffer.from(message)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const response = await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw: encodedMessage,
      },
    });

    res.json({ success: true, messageId: response.data.id });
  } catch (error: any) {
    console.error("Error sending email via Gmail API:", error);
    res.status(500).json({ error: error.message || "Failed to send email." });
  }
});

// ==================== GEMINI AI ROUTES ====================

// Audio transcription route using gemini-3.5-flash
app.post("/api/ai/transcribe", async (req, res) => {
  try {
    const { audioBase64, mimeType = "audio/webm" } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: "audioBase64 is required" });
    }

    const ai = getGenAI();
    // Clean base64 prefix if present
    const cleanBase64 = audioBase64.replace(/^data:audio\/\w+;base64,/, "");

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: mimeType,
              },
            },
            {
              text: "Please transcribe this audio speech accurately. If the speech is in Persian (Farsi), transcribe it in natural Persian script. If in English, transcribe in English. Return ONLY the transcribed text without extra preamble.",
            },
          ],
        },
      ],
    });

    const transcribedText = response.text ? response.text.trim() : "";
    res.json({ text: transcribedText });
  } catch (error: any) {
    console.error("Error transcribing audio:", error);
    res.status(500).json({ error: error.message || "Speech-to-text transcription failed." });
  }
});

// Gemini Assistant Chat Route (supports search grounding or thinking mode)
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { messages, useGrounding = false, useThinking = false } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "messages array is required" });
    }

    const ai = getGenAI();
    
    // Choose model based on requirements
    let model = "gemini-3.5-flash";
    const config: any = {
      systemInstruction: `You are 'Gemini AI Assistant', an intelligent, friendly AI assistant embedded inside MailMessenger, an email-based chat application.
You can communicate fluently in both Persian (Farsi) and English. Respond in the same language the user speaks.
Help users draft emails, summarize conversations, answer questions, provide ideas, and assist with any task. Be concise, helpful, and natural like a messaging buddy.`,
    };

    if (useThinking) {
      model = "gemini-3.1-pro-preview";
      config.thinkingConfig = {
        thinkingLevel: "HIGH",
      };
    } else if (useGrounding) {
      config.tools = [{ googleSearch: {} }];
    }

    const formattedContents = messages.map((m: any) => ({
      role: m.senderEmail === "gemini-assistant" || m.isAi ? "model" : "user",
      parts: [{ text: m.body || m.content || "" }],
    }));

    const response = await ai.models.generateContent({
      model,
      contents: formattedContents,
      config,
    });

    const replyText = response.text || "I'm sorry, I couldn't process your request.";
    
    // Extract grounding search metadata if present
    let groundingSources: any[] = [];
    const searchChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (searchChunks && Array.isArray(searchChunks)) {
      groundingSources = searchChunks
        .filter((c: any) => c.web?.uri)
        .map((c: any) => ({ title: c.web.title, uri: c.web.uri }));
    }

    res.json({
      reply: replyText,
      groundingSources,
    });
  } catch (error: any) {
    console.error("Gemini Chat Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate AI response." });
  }
});

// Smart Reply Suggestions Route
app.post("/api/ai/smart-reply", async (req, res) => {
  try {
    const { threadMessages, lang = "fa" } = req.body;
    const ai = getGenAI();

    const lastMessages = (threadMessages || []).slice(-3).map((m: any) => `${m.senderName || m.senderEmail}: ${m.body}`).join("\n");

    const prompt = `Based on the following recent chat messages, generate 3 short, relevant, natural smart replies for the user to pick from.
Language context: ${lang === "fa" || lang === "persian" ? "Persian (Farsi)" : "English"}.
Messages:
${lastMessages}

Return JSON with format: {"suggestions": ["Reply 1", "Reply 2", "Reply 3"]}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const json = JSON.parse(response.text || '{"suggestions":[]}');
    res.json(json);
  } catch (error: any) {
    console.error("Smart reply error:", error);
    res.json({ suggestions: ["سلام، ممنون!", "حتماً، بررسی می‌کنم.", "باشه، بعداً صحبت می‌کنیم."] });
  }
});

// Polish / Draft Helper Route
app.post("/api/ai/polish", async (req, res) => {
  try {
    const { draftText, tone = "professional", targetLang = "fa" } = req.body;
    const ai = getGenAI();

    const prompt = `Refine and improve the following message draft.
Requested Tone: ${tone} (e.g. professional, friendly, concise, elegant)
Target Language: ${targetLang === "fa" ? "Persian (Farsi)" : "English"}

Original Text:
"${draftText}"

Return only the polished text without quotes or explanation.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ polishedText: response.text?.trim() || draftText });
  } catch (error: any) {
    console.error("Polish draft error:", error);
    res.status(500).json({ error: error.message || "Failed to polish draft." });
  }
});

// Summarize Thread Route
app.post("/api/ai/summarize", async (req, res) => {
  try {
    const { messages } = req.body;
    const ai = getGenAI();

    const threadContent = (messages || []).map((m: any) => `${m.senderName}: ${m.body}`).join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Summarize the key points of this email chat thread in 2-3 concise bullet points in Persian (or English if thread is English):\n\n${threadContent}`,
    });

    res.json({ summary: response.text || "No summary available." });
  } catch (error: any) {
    console.error("Summarize thread error:", error);
    res.status(500).json({ error: error.message || "Failed to summarize thread." });
  }
});

// ==================== VITE / STATIC SERVING ====================

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
