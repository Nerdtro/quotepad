import "dotenv/config";
import express from "express";
import session from "express-session";
import Database from "better-sqlite3";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set("trust proxy", 1);
const db = new Database("quotepad.sqlite");
db.exec(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
const getSetting = db.prepare("SELECT value FROM settings WHERE key=?");
const setSetting = db.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
const read = (key) => getSetting.get(key)?.value;
const write = (key, value) => setSetting.run(key, value);

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || "development-only-change-this",
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 86400000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const notionHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
  "Notion-Version": process.env.NOTION_VERSION || "2025-09-03",
  "Content-Type": "application/json"
});

app.get("/api/status", (_req, res) => res.json({ connected: Boolean(read("notion_access_token")) }));

app.get("/auth/notion", (req, res) => {
  const { NOTION_CLIENT_ID, NOTION_REDIRECT_URI } = process.env;
  if (!NOTION_CLIENT_ID || !NOTION_REDIRECT_URI) return res.status(500).send("Add your Notion OAuth credentials to .env first.");
  const state = crypto.randomBytes(24).toString("hex");
  req.session.notionState = state;
  const url = new URL("https://api.notion.com/v1/oauth/authorize");
  url.searchParams.set("client_id", NOTION_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("owner", "user");
  url.searchParams.set("redirect_uri", NOTION_REDIRECT_URI);
  url.searchParams.set("state", state);
  res.redirect(url.toString());
});

app.get("/auth/notion/callback", async (req, res) => {
  try {
    if (!req.query.code || req.query.state !== req.session.notionState) return res.status(400).send("Notion connection could not be verified. Please try again.");
    const basic = Buffer.from(`${process.env.NOTION_CLIENT_ID}:${process.env.NOTION_CLIENT_SECRET}`).toString("base64");
    const response = await fetch("https://api.notion.com/v1/oauth/token", {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/json" },
      body: JSON.stringify({ grant_type: "authorization_code", code: req.query.code, redirect_uri: process.env.NOTION_REDIRECT_URI })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error_description || data.message || "Notion authorization failed");
    write("notion_access_token", data.access_token);
    write("notion_workspace_name", data.workspace_name || "Connected workspace");
    write("notion_workspace_id", data.workspace_id || "");
    delete req.session.notionState;
    res.redirect("/");
  } catch (err) { res.status(500).send(`Notion connection failed: ${err.message}`); }
});

app.post("/api/disconnect", (_req, res) => {
  db.prepare("DELETE FROM settings WHERE key IN ('notion_access_token','notion_workspace_name','notion_workspace_id')").run();
  res.json({ ok: true });
});

app.get("/api/quotes", async (_req, res) => {
  const token = read("notion_access_token");
  const dataSourceId = process.env.NOTION_DATA_SOURCE_ID;
  if (!token) return res.status(401).json({ error: "Connect your Notion workspace first." });
  if (!dataSourceId) return res.status(500).json({ error: "Set NOTION_DATA_SOURCE_ID in .env." });
  try {
    const response = await fetch(`https://api.notion.com/v1/data_sources/${dataSourceId}/query`, {
      method: "POST", headers: notionHeaders(token),
      body: JSON.stringify({ page_size: 100, sorts: [{ timestamp: "created_time", direction: "descending" }] })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not read the Notion Quotes database.");
    const quotes = (data.results || []).map(page => {
      const p = page.properties || {};
      const rich = (name) => (p[name]?.rich_text || []).map(x => x.plain_text).join("");
      const title = (p.Quote?.title || []).map(x => x.plain_text).join("");
      return {
        id: page.id, quote: title, author: rich("Author"), book: rich("Book"),
        theme: (p.Theme?.multi_select || []).map(x => x.name),
        url: p["Goodreads URL"]?.url || "",
        notes: rich("Source Notes"),
        created: page.created_time
      };
    }).filter(q => q.quote);
    res.json({ quotes, workspace: read("notion_workspace_name") || "Notion" });
  } catch (err) { res.status(502).json({ error: err.message }); }
});

app.listen(process.env.PORT || 3000, () => console.log(`QuotePad running on ${process.env.BASE_URL || "http://localhost:3000"}`));
