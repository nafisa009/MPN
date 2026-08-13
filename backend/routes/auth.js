// Requirement #1: User registration with NID, phone & face verification
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { loadDB, saveDB } = require('../db');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register  (multipart form: name, nid, phone, password, role, facePhoto file)
router.post('/register', (req, res) => {
  const upload = req.app.locals.upload.single('facePhoto');
  upload(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });

    const { name, nid, phone, password, role } = req.body;
    if (!name || !nid || !phone || !password) {
      return res.status(400).json({ error: 'name, nid, phone and password are required' });
    }

    const db = loadDB();
    const exists = db.users.find(u => u.nid === nid || u.phone === phone);
    if (exists) {
      return res.status(409).json({ error: 'A user with this NID or phone already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // "Face verification" (MVP stub): we simply require a face photo to be uploaded.
    // A real deployment would run FaceNet/ArcFace here to check the photo actually
    // contains one clear human face before accepting it. See note in routes/reports.js.
    const facePhotoVerified = !!req.file;

    const user = {
      id: uuidv4(),
      name,
      nid,
      phone,
      passwordHash,
      role: role || 'family', // family | volunteer | police | hospital | public
      facePhoto: req.file ? `/uploads/${req.file.filename}` : null,
      facePhotoVerified,
      createdAt: new Date().toISOString()
    };

    db.users.push(user);
    saveDB(db);

    const token = jwt.sign({ id: user.id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    const { passwordHash: _, ...safeUser } = user;
    res.status(201).json({ token, user: safeUser });
  });
});

// POST /api/auth/login  { phone, password }
router.post('/login', async (req, res) => {
  const { phone, password } = req.body;
  const db = loadDB();
  const user = db.users.find(u => u.phone === phone);
  if (!user) return res.status(401).json({ error: 'Invalid phone or password' });

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) return res.status(401).json({ error: 'Invalid phone or password' });

  const token = jwt.sign({ id: user.id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  const { passwordHash: _, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

module.exports = router;
