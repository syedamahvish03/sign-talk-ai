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

    if (!db) {
        return res.json([]);
    }

    db.query("SELECT * FROM gesture_signatures", (err, results) => {

        if (err) {
            console.log(err);
            return res.json([]);
        }

        res.json(results);

    });

});

app.post('/update-gesture', (req, res) => {

    if (!db) {
        return res.json({
            success:false
        });
    }

    const {name,points}=req.body;

    const query=
    "INSERT INTO gesture_signatures (gesture_name, points_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE points_json=VALUES(points_json)";

    db.query(query,[name,JSON.stringify(points)],err=>{

        if(err){
            console.log(err);
            return res.json({
                success:false
            });
        }

        res.json({
            success:true
        });

    });

});



const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});