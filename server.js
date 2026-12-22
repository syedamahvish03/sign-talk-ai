require("dotenv").config();
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const bodyParser = require("body-parser");
const path = require("path");

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "50mb" }));
app.use(express.static(path.join(process.cwd(), "./")));

const requiredDbSettings = ["DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME"];
const hasDatabaseConfig = requiredDbSettings.every((key) => Boolean(process.env[key]));
let db = null;

if (hasDatabaseConfig) {
  db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  db.connect((error) => {
    if (error) {
      console.error("Legacy MySQL connection unavailable; Firebase-backed app remains available.");
      db = null;
      return;
    }
    console.log("Legacy MySQL connection established.");
  });
} else {
  console.log("Legacy MySQL is not configured; using the Firebase-backed application.");
}

app.get("/", (req, res) => {
  res.sendFile(path.join(process.cwd(), "index.html"));
});

app.get("/get-gestures", (req, res) => {
  if (!db) return res.json([]);
  db.query("SELECT * FROM gesture_signatures", (error, results) => {
    if (error) {
      console.error("Legacy gesture lookup failed.");
      return res.json([]);
    }
    return res.json(results);
  });
});

app.post("/update-gesture", (req, res) => {
  if (!db) return res.status(503).json({ success: false, message: "Legacy database is not configured." });
  const { name, points } = req.body || {};
  if (typeof name !== "string" || !name.trim() || !Array.isArray(points)) {
    return res.status(400).json({ success: false, message: "A gesture name and landmark array are required." });
  }
  const query = "INSERT INTO gesture_signatures (gesture_name, points_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE points_json=VALUES(points_json)";
  db.query(query, [name.trim(), JSON.stringify(points)], (error) => {
    if (error) {
      console.error("Legacy gesture update failed.");
      return res.status(500).json({ success: false });
    }
    return res.json({ success: true });
  });
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
