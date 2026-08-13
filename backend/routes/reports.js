const express = require('express');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const { loadDB, saveDB } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_STATUSES = ['Missing', 'Investigation', 'Found']; // Requirement #8 timeline

// Requirement #2: Create a missing-person report with photos/video
router.post('/', requireAuth, (req, res) => {
  const upload = req.app.locals.upload.array('media', 5); // up to 5 photos/video files
  upload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });

    const { fullName, age, gender, lastSeenLocation, lastSeenLat, lastSeenLng, description, tattoo, height } = req.body;
    if (!fullName || !lastSeenLocation) {
      return res.status(400).json({ error: 'fullName and lastSeenLocation are required' });
    }

    const db = loadDB();
    const report = {
      id: uuidv4(),
      fullName,
      age: age ? Number(age) : null,
      gender: gender || null,
      height: height || null,
      tattoo: tattoo || '',
      description: description || '',
      lastSeenLocation,
      lastSeenLat: lastSeenLat ? Number(lastSeenLat) : null,
      lastSeenLng: lastSeenLng ? Number(lastSeenLng) : null,
      media: (req.files || []).map(f => `/uploads/${f.filename}`),
      status: 'Missing', // Requirement #8: Missing -> Investigation -> Found
      statusHistory: [{ status: 'Missing', at: new Date().toISOString(), by: req.user.name }],
      createdBy: req.user.id,
      createdAt: new Date().toISOString(),
      verifiedByAuthority: false
    };

    db.reports.push(report);
    saveDB(db);
    res.status(201).json(report);
  });
});

// Requirement #4: Smart search & filter by name, age, location, tattoo etc.
// GET /api/reports?name=&minAge=&maxAge=&location=&tattoo=&status=
router.get('/', (req, res) => {
  const db = loadDB();
  let results = db.reports;
  const { name, minAge, maxAge, location, tattoo, status } = req.query;

  if (name) results = results.filter(r => r.fullName.toLowerCase().includes(name.toLowerCase()));
  if (minAge) results = results.filter(r => r.age !== null && r.age >= Number(minAge));
  if (maxAge) results = results.filter(r => r.age !== null && r.age <= Number(maxAge));
  if (location) results = results.filter(r => r.lastSeenLocation.toLowerCase().includes(location.toLowerCase()));
  if (tattoo) results = results.filter(r => (r.tattoo || '').toLowerCase().includes(tattoo.toLowerCase()));
  if (status) results = results.filter(r => r.status === status);

  results = [...results].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(results);
});

router.get('/:id', (req, res) => {
  const db = loadDB();
  const report = db.reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  res.json(report);
});

// Edit a report (owner only)
router.put('/:id', requireAuth, (req, res) => {
  const db = loadDB();
  const report = db.reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  if (report.createdBy !== req.user.id) return res.status(403).json({ error: 'Only the report owner can edit it' });

  const editable = ['fullName', 'age', 'gender', 'height', 'tattoo', 'description', 'lastSeenLocation', 'lastSeenLat', 'lastSeenLng'];
  editable.forEach(field => {
    if (req.body[field] !== undefined) report[field] = req.body[field];
  });
  saveDB(db);
  res.json(report);
});

// Requirement #8: update case status (Missing -> Investigation -> Found).
// Police/hospital dashboard action, also usable by the report owner to close/found their own case.
router.patch('/:id/status', requireAuth, (req, res) => {
  const { status } = req.body;
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of ${ALLOWED_STATUSES.join(', ')}` });
  }
  const db = loadDB();
  const report = db.reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const isOwner = report.createdBy === req.user.id;
  const isAuthority = ['police', 'hospital'].includes(req.user.role);
  if (!isOwner && !isAuthority) return res.status(403).json({ error: 'Not authorized to change status' });

  report.status = status;
  report.statusHistory.push({ status, at: new Date().toISOString(), by: req.user.name });
  if (isAuthority) report.verifiedByAuthority = true; // Requirement #10 dashboard verification
  saveDB(db);
  res.json(report);
});

// Requirement #10: Police/Hospital dashboard verification
router.patch('/:id/verify', requireAuth, requireRole('police', 'hospital'), (req, res) => {
  const db = loadDB();
  const report = db.reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  report.verifiedByAuthority = true;
  report.statusHistory.push({ status: report.status, at: new Date().toISOString(), by: `${req.user.name} (verified)` });
  saveDB(db);
  res.json(report);
});

// Requirement #9: QR-code generation for the case profile
router.get('/:id/qrcode', async (req, res) => {
  const db = loadDB();
  const report = db.reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  // Encodes a URL the frontend can open to view this case profile ("scan-to-view").
  const profileUrl = `${req.protocol}://${req.get('host')}/report-detail.html?id=${report.id}`;
  try {
    const qrDataUrl = await QRCode.toDataURL(profileUrl);
    res.json({ qrDataUrl, profileUrl });
  } catch (e) {
    res.status(500).json({ error: 'Failed to generate QR code' });
  }
});

// Requirement #3: AI face-recognition search against the report database.
// MVP STUB: real face matching (FaceNet/ArcFace) needs a Python/ML service and is out of
// scope for a plain HTML/JS/Node/Electron stack. This endpoint simulates a "match score"
// against every open report so the front-end flow (upload a photo -> get ranked candidates
// -> human verifies) is fully wired up and ready to swap in a real model later.
router.post('/ai-match', (req, res) => {
  const upload = req.app.locals.upload.single('photo');
  upload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'A photo is required' });

    const db = loadDB();
    const candidates = db.reports.filter(r => r.status !== 'Found');

    // Deterministic pseudo-score from filename so results are stable across refreshes/demo runs.
    const seed = req.file.filename.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const scored = candidates.map((r, i) => ({
      report: r,
      matchScore: Math.round(((seed + i * 37) % 100) * 0.6 + 20) // 20-80% band, fake but stable
    })).sort((a, b) => b.matchScore - a.matchScore).slice(0, 5);

    res.json({
      note: 'DEMO MATCH ONLY — replace with a real FaceNet/ArcFace inference service for production.',
      uploadedPhoto: `/uploads/${req.file.filename}`,
      matches: scored
    });
  });
});

module.exports = router;
