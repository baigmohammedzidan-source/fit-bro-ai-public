import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { promises as fs } from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { spawn } from "child_process";

dotenv.config();

// ─────────────────────────────────────────────────────────────
// UNIVERSAL STORAGE
// ─────────────────────────────────────────────────────────────

const DB_FILE = path.join(process.cwd(), "data", "fitbro-universal-db.json");

type StoredDatabase = {
  accounts: Record<string, any>;
  chatSessions: Record<string, any[]>;
};

function sanitizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "") || "guest";
}

async function readDatabase(): Promise<StoredDatabase> {
  try {
    await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      accounts: parsed?.accounts || {},
      chatSessions: parsed?.chatSessions || {},
    };
  } catch {
    return { accounts: {}, chatSessions: {} };
  }
}

async function writeDatabase(data: StoredDatabase): Promise<void> {
  await fs.mkdir(path.dirname(DB_FILE), { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

// ─────────────────────────────────────────────────────────────
// SECURITY UTILITIES
// ─────────────────────────────────────────────────────────────

/** Strip HTML tags and dangerous characters from a string */
function sanitizeInput(value: unknown, maxLength = 2000): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>/g, "")          // strip HTML tags
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "") // strip control chars
    .trim()
    .slice(0, maxLength);
}

/** Whitelist of valid agent IDs */
const VALID_AGENTS = new Set(["fit_bro", "gym_bro", "mr_cook"]);

// ─────────────────────────────────────────────────────────────
// SIMPLE IN-MEMORY RATE LIMITER
// ─────────────────────────────────────────────────────────────
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 20;     // max requests per window
const RATE_LIMIT_WINDOW = 60 * 1000; // 1-minute window

function rateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return next();
  }

  entry.count++;
  if (entry.count > RATE_LIMIT_MAX) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    res.setHeader("Retry-After", retryAfter);
    return res.status(429).json({
      error: `Too many requests. Please wait ${retryAfter} seconds before trying again.`,
    });
  }
  next();
}

// Periodic cleanup of expired rate-limit entries (every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitMap) {
    if (now > entry.resetAt) rateLimitMap.delete(ip);
  }
}, 5 * 60 * 1000);

function runPythonAgent(agent: string, sessionId: string, message: string, profile: any): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";

  return new Promise((resolve, reject) => {
    if (!apiKey) {
      reject(new Error("Server misconfiguration: GEMINI_API_KEY is not set."));
      return;
    }

    const pythonCommand = process.env.PYTHON_BIN?.trim() || (process.platform === "win32" ? "python" : "python3");
    const args = [
      "Fitbro/run_agent.py",
      "--agent", agent,
      "--user_id", "athlete",
      "--session_id", sessionId || "default_session",
      "--message", message
    ];
    if (profile) {
      args.push("--profile", JSON.stringify(profile));
    }

    const pyProcess = spawn(pythonCommand, args, {
      env: {
        ...process.env,
        GEMINI_API_KEY: apiKey,
        GOOGLE_API_KEY: apiKey
      }
    });

    pyProcess.on("error", (err) => {
      reject(new Error(`Failed to start Python process (${pythonCommand}): ${err.message}`));
    });

    let stdout = "";
    let stderr = "";

    pyProcess.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    pyProcess.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    pyProcess.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `Python process exited with code ${code}`));
        return;
      }
      try {
        const result = JSON.parse(stdout.trim());
        if (result.error) {
          reject(new Error(result.error));
        } else {
          resolve(result.response);
        }
      } catch (err) {
        reject(new Error(`Failed to parse Python agent output: ${stdout}`));
      }
    });
  });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  // Log key presence at startup so Render logs show the problem immediately
  if (process.env.GEMINI_API_KEY?.trim()) {
    console.log("✅ GEMINI_API_KEY is set.");
  } else {
    console.error("❌ GEMINI_API_KEY is NOT set — agent calls will fail.");
  }

  // ── Security headers ──────────────────────────────────────
  app.use((_req: Request, res: Response, next: NextFunction) => {
    // Prevent clickjacking
    res.setHeader("X-Frame-Options", "DENY");
    // Prevent MIME type sniffing
    res.setHeader("X-Content-Type-Options", "nosniff");
    // Disable browser XSS filter leak (modern CSP takes over)
    res.setHeader("X-XSS-Protection", "0");
    // Referrer policy
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    // Permissions policy — disable unused browser APIs
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    // HSTS (only meaningful behind HTTPS, harmless otherwise)
    res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
    // Content Security Policy
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'", // Vite HMR needs these in dev
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob:",
        "connect-src 'self' ws: wss:",  // allow Vite HMR WebSocket
        "frame-ancestors 'none'",
      ].join("; ")
    );
    next();
  });

  // ── Body parser with size limit (10 KB) ───────────────────
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_req: Request, res: Response) => {
    const keySet = !!process.env.GEMINI_API_KEY?.trim();
    res.json({ status: "ok", gemini_api_key_set: keySet });
  });

  // ── Shared account storage endpoints ───────────────────────
  app.get("/api/accounts/:name", async (req: Request, res: Response) => {
    try {
      const name = sanitizeInput(req.params.name, 80);
      const db = await readDatabase();
      const key = sanitizeKey(name);
      res.json(db.accounts[key] || null);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Unable to read account" });
    }
  });

  app.post("/api/accounts", async (req: Request, res: Response) => {
    try {
      const account = req.body;
      if (!account?.name) {
        return res.status(400).json({ error: "Account name is required." });
      }

      const db = await readDatabase();
      const key = sanitizeKey(account.name);
      const normalizedAccount = {
        ...account,
        id: account.id || key,
        name: account.name.trim(),
        recoveryWord: String(account.recoveryWord || "").trim().toLowerCase(),
        updatedAt: new Date().toISOString(),
      };
      db.accounts[key] = normalizedAccount;
      await writeDatabase(db);
      res.json(normalizedAccount);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Unable to save account" });
    }
  });

  app.put("/api/accounts/:name/pin", async (req: Request, res: Response) => {
    try {
      const name = sanitizeInput(req.params.name, 80);
      const { pinHash } = req.body || {};
      const db = await readDatabase();
      const key = sanitizeKey(name);
      const account = db.accounts[key];
      if (!account) {
        return res.status(404).json({ error: "Account not found." });
      }

      account.pinHash = pinHash;
      account.updatedAt = new Date().toISOString();
      db.accounts[key] = account;
      await writeDatabase(db);
      res.json(account);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Unable to update account PIN" });
    }
  });

  app.get("/api/chat-sessions", async (req: Request, res: Response) => {
    try {
      const accountName = sanitizeInput((req.query.account as string) || "", 80);
      const db = await readDatabase();
      const key = sanitizeKey(accountName);
      res.json(db.chatSessions[key] || []);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Unable to load chat sessions" });
    }
  });

  app.post("/api/chat-sessions", async (req: Request, res: Response) => {
    try {
      const { accountName, sessions } = req.body || {};
      const db = await readDatabase();
      const key = sanitizeKey(accountName || "guest");
      db.chatSessions[key] = Array.isArray(sessions) ? sessions : [];
      await writeDatabase(db);
      res.json(db.chatSessions[key]);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Unable to save chat sessions" });
    }
  });

  // ── API Route for chat proxying ───────────────────────────
  app.post("/api/chat", rateLimiter, async (req: Request, res: Response) => {
    try {
      const { agent, messages, userProfile, sessionId } = req.body;

      // --- Input validation ---
      // 1. Validate agent ID against whitelist
      const agentId = sanitizeInput(agent, 20);
      if (!VALID_AGENTS.has(agentId)) {
        return res.status(400).json({ error: "Invalid agent identifier." });
      }

      // 2. Validate messages array
      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "Messages array is required." });
      }
      if (messages.length > 100) {
        return res.status(400).json({ error: "Too many messages in history." });
      }

      // 3. Sanitize the last user message
      const rawLastMsg = messages[messages.length - 1]?.content;
      const lastUserMsg = sanitizeInput(rawLastMsg, 2000);
      if (!lastUserMsg) {
        return res.status(400).json({ error: "Message content cannot be empty." });
      }

      // 4. Sanitize user profile fields
      const safeProfile = userProfile
        ? {
            name:   sanitizeInput(userProfile.name,   80),
            age:    sanitizeInput(userProfile.age,    10),
            gender: sanitizeInput(userProfile.gender, 20),
            height: sanitizeInput(userProfile.height, 10),
            weight: sanitizeInput(userProfile.weight, 10),
            goal:   sanitizeInput(userProfile.goal,   200),
          }
        : null;

      const safeSessionId = sanitizeInput(sessionId, 80) || "default_session";

      const responseText = await runPythonAgent(
        agentId,
        safeSessionId,
        lastUserMsg,
        safeProfile
      );

      res.json({ text: responseText });
    } catch (err: any) {
      console.error("ADK Agent Error:", err);
      res.status(500).json({ error: err.message || "An error occurred while contacting the AI agent." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
