require('dotenv').config();
const nlp = require('compromise');
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();

// --- SETTINGS ---
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(express.static(path.join(process.cwd(), './')));

// --- DATABASE ---
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect(err => {
    if (err) {
         return console.error("❌ SQL Connection Error: " + err.message);
    }
    console.log("✅ Database Connected Successfully!");
});

// --- ROUTES ---
app.get('/', (req, res) => {
    res.sendFile(path.join(process.cwd(), 'index.html'));
});

app.get('/get-gestures', (req, res) => {
    db.query("SELECT * FROM gesture_signatures", (err, results) => {

        if (err) {
            console.log("Database unavailable, sending empty gesture list.");
            return res.json([]);
        }

        res.json(results);
    });
});

app.post('/update-gesture', (req, res) => {

    console.log("Training disabled on live demo.");

    res.json({
        success:true,
        message:"Training available only on local version."
    });

});



const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});