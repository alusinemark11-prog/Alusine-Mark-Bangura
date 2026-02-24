import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("fashion.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS favorites (
    id TEXT PRIMARY KEY,
    recommendation TEXT NOT NULL,
    saved_at INTEGER NOT NULL
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/favorites", (req, res) => {
    try {
      const favorites = db.prepare("SELECT * FROM favorites ORDER BY saved_at DESC").all();
      res.json(favorites.map((f: any) => ({
        id: f.id,
        recommendation: JSON.parse(f.recommendation),
        savedAt: f.saved_at
      })));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch favorites" });
    }
  });

  app.post("/api/favorites", (req, res) => {
    try {
      const { id, recommendation } = req.body;
      const saved_at = Date.now();
      db.prepare("INSERT OR REPLACE INTO favorites (id, recommendation, saved_at) VALUES (?, ?, ?)")
        .run(id, JSON.stringify(recommendation), saved_at);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to save favorite" });
    }
  });

  app.delete("/api/favorites/:id", (req, res) => {
    try {
      db.prepare("DELETE FROM favorites WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete favorite" });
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
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
