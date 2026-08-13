const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { loadDB, saveDB } = require('../db');

const router = express.Router();

// Requirement #5: Sighting report submission with photo, GPS location & time
router.post('/', (req, res) => {
  const upload = req.app.locals.upload.single('photo');
  upload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });

    const { reportId, lat, lng, seenAt, note, reporterName, reporterPhone } = req.body;
    if (!reportId || !lat || !lng) {
      return res.status(400).json({ error: 'reportId, lat and lng are required' });
    }

    const db = loadDB();
    const report = db.reports.find(r => r.id === reportId);
    if (!report) return res.status(404).json({ error: 'Report not found' });

    const sighting = {
      id: uuidv4(),
      reportId,
      lat: Number(lat),
      lng: Number(lng),
      seenAt: seenAt || new Date().toISOString(),
      note: note || '',
      reporterName: reporterName || 'Anonymous',
      reporterPhone: reporterPhone || null,
      photo: req.file ? `/uploads/${req.file.filename}` : null,
      createdAt: new Date().toISOString()
    };

    db.sightings.push(sighting);
    saveDB(db);
    res.status(201).json(sighting);
  });
});

router.get('/', (req, res) => {
  const db = loadDB();
  let results = db.sightings;
  if (req.query.reportId) results = results.filter(s => s.reportId === req.query.reportId);
  res.json(results);
});

// Haversine distance in km between two lat/lng points
function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Requirement #6: Real-time proximity notifications (within 3 km radius).
// Frontend polls this (or calls it once on load) with the user's current GPS position;
// for a true "real-time push" you'd add a WebSocket layer or Firebase Cloud Messaging on top.
router.get('/nearby', (req, res) => {
  const { lat, lng, radiusKm } = req.query;
  if (!lat || !lng) return res.status(400).json({ error: 'lat and lng query params are required' });
  const radius = radiusKm ? Number(radiusKm) : 3;

  const db = loadDB();
  const nearbyReports = db.reports
    .filter(r => r.status !== 'Found' && r.lastSeenLat && r.lastSeenLng)
    .map(r => ({ ...r, distanceKm: distanceKm(Number(lat), Number(lng), r.lastSeenLat, r.lastSeenLng) }))
    .filter(r => r.distanceKm <= radius)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.json({ radiusKm: radius, count: nearbyReports.length, reports: nearbyReports });
});

module.exports = router;
