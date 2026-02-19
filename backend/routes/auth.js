const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../database');
const { generateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', (req, res) => {
    try {
        const { username, password, fullName } = req.body;

        if (!username || !password || !fullName) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        const db = getDb();
        const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
        if (existing) {
            return res.status(409).json({ error: 'Username already exists' });
        }

        const hashedPassword = bcrypt.hashSync(password, 10);
        const id = require('uuid').v4();

        db.prepare('INSERT INTO users (id, username, password, fullName) VALUES (?, ?, ?, ?)')
            .run(id, username, hashedPassword, fullName);

        const token = generateToken({ id, username, fullName });
        res.status(201).json({ token, user: { id, username, fullName } });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        const db = getDb();
        const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);

        if (!user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = generateToken({ id: user.id, username: user.username, fullName: user.fullName });
        res.json({ token, user: { id: user.id, username: user.username, fullName: user.fullName } });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/auth/change-password
router.post('/change-password', require('../middleware/auth').authenticateToken, (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        const db = getDb();
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

        if (!user || !bcrypt.compareSync(oldPassword, user.password)) {
            return res.status(401).json({ error: 'Incorrect current password' });
        }

        const hashed = bcrypt.hashSync(newPassword, 10);
        db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashed, req.user.id);

        res.json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;

