const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');

const router = express.Router();

// ─── Mood Logging ─────────────────────────────────────────

router.post('/mood', async (req, res) => {
  const { score, emotions = [], notes } = req.body;
  if (!score || score < 1 || score > 5) {
    return res.status(400).json({ error: 'Score must be 1-5' });
  }
  try {
    const result = await db.query(
      `INSERT INTO mood_logs (user_id, score, emotions, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.user.userId, score, emotions, notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/mood', async (req, res) => {
  const { days = 7 } = req.query;
  try {
    const result = await db.query(
      `SELECT * FROM mood_logs WHERE user_id = $1 AND date >= CURRENT_DATE - $2
       ORDER BY logged_at DESC`,
      [req.user.userId, parseInt(days)]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Sleep Logging ───────────────────────────────────────

router.post('/sleep', async (req, res) => {
  const { bedtime, wake_time, quality_score, deep_sleep_min, rem_sleep_min, awakenings, notes, source = 'manual' } = req.body;
  if (!bedtime || !wake_time) {
    return res.status(400).json({ error: 'bedtime and wake_time required' });
  }
  try {
    const sleepDate = new Date(bedtime).toISOString().split('T')[0];
    const result = await db.query(
      `INSERT INTO sleep_logs (user_id, bedtime, wake_time, quality_score, deep_sleep_min, rem_sleep_min, awakenings, notes, source, date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *, EXTRACT(EPOCH FROM (wake_time - bedtime))/3600 AS duration_hrs`,
      [req.user.userId, bedtime, wake_time, quality_score, deep_sleep_min, rem_sleep_min, awakenings || 0, notes, source, sleepDate]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/sleep', async (req, res) => {
  const { days = 7 } = req.query;
  try {
    const result = await db.query(
      `SELECT *, EXTRACT(EPOCH FROM (wake_time - bedtime))/3600 AS duration_hrs
       FROM sleep_logs WHERE user_id = $1 AND date >= CURRENT_DATE - $2
       ORDER BY date DESC`,
      [req.user.userId, parseInt(days)]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Stress Logging ───────────────────────────────────────

router.post('/stress', async (req, res) => {
  const { level, triggers = [], notes } = req.body;
  if (!level || level < 1 || level > 10) {
    return res.status(400).json({ error: 'Level must be 1-10' });
  }
  try {
    const result = await db.query(
      `INSERT INTO stress_logs (user_id, level, triggers, notes)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.user.userId, level, triggers, notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Breathing Sessions ─────────────────────────────────

router.post('/breathing', async (req, res) => {
  const { technique = '4-7-8', duration_sec, completed = true } = req.body;
  try {
    const result = await db.query(
      `INSERT INTO breathing_sessions (user_id, technique, duration_sec, completed)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.user.userId, technique, duration_sec, completed]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/breathing/stats', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT COUNT(*) as sessions, COALESCE(SUM(duration_sec), 0) as total_seconds
       FROM breathing_sessions WHERE user_id = $1 AND completed_at >= NOW() - INTERVAL '30 days'`,
      [req.user.userId]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Journal ─────────────────────────────────────────────

router.post('/journal', async (req, res) => {
  const { title, body, mood_score, tags = [] } = req.body;
  if (!body) return res.status(400).json({ error: 'body is required' });
  try {
    const result = await db.query(
      `INSERT INTO journal_entries (user_id, title, body, mood_score, tags)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.userId, title, body, mood_score, tags]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/journal', async (req, res) => {
  const { limit = 20, offset = 0 } = req.query;
  try {
    const result = await db.query(
      `SELECT * FROM journal_entries WHERE user_id = $1
       ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [req.user.userId, parseInt(limit), parseInt(offset)]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/journal/:id', async (req, res) => {
  const { title, body, mood_score, tags } = req.body;
  try {
    const result = await db.query(
      `UPDATE journal_entries SET
         title = COALESCE($3, title),
         body = COALESCE($4, body),
         mood_score = COALESCE($5, mood_score),
         tags = COALESCE($6, tags),
         updated_at = NOW()
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [req.params.id, req.user.userId, title, body, mood_score, tags]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Entry not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/journal/:id', async (req, res) => {
  await db.query(`DELETE FROM journal_entries WHERE id = $1 AND user_id = $2`, [req.params.id, req.user.userId]);
  res.json({ message: 'Deleted' });
});

// ─── Burnout Assessment ──────────────────────────────────

router.post('/burnout', async (req, res) => {
  const { exhaustion_score, detachment_score, efficacy_score } = req.body;
  if ([exhaustion_score, detachment_score, efficacy_score].some(s => s == null || s < 0 || s > 10)) {
    return res.status(400).json({ error: 'All scores must be 0-10' });
  }
  const avg = (exhaustion_score + detachment_score + (10 - efficacy_score)) / 3;
  const risk = avg < 3 ? 'low' : avg < 6 ? 'medium' : avg < 8 ? 'high' : 'critical';
  const insight = risk === 'low'
    ? 'You are managing well. Keep up healthy habits.'
    : risk === 'medium'
    ? 'Watch for early signs of burnout. Prioritize rest and recovery.'
    : risk === 'high'
    ? 'High burnout risk detected. Consider reducing workload and seeking support.'
    : 'Critical burnout risk. Please speak to a professional or trusted person.';
  try {
    const result = await db.query(
      `INSERT INTO burnout_assessments (user_id, exhaustion_score, detachment_score, efficacy_score, overall_risk, ai_insight)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.userId, exhaustion_score, detachment_score, efficacy_score, risk, insight]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Daily Summary ───────────────────────────────────────

router.get('/summary/today', async (req, res) => {
  const uid = req.user.userId;
  try {
    const [mood, sleep, stress, breathing] = await Promise.all([
      db.query(`SELECT AVG(score) as avg_mood FROM mood_logs WHERE user_id = $1 AND date = CURRENT_DATE`, [uid]),
      db.query(`SELECT EXTRACT(EPOCH FROM (wake_time - bedtime))/3600 as hrs, quality_score FROM sleep_logs WHERE user_id = $1 AND date = CURRENT_DATE LIMIT 1`, [uid]),
      db.query(`SELECT AVG(level) as avg_stress FROM stress_logs WHERE user_id = $1 AND date = CURRENT_DATE`, [uid]),
      db.query(`SELECT COALESCE(SUM(duration_sec), 0) as total_sec FROM breathing_sessions WHERE user_id = $1 AND DATE(completed_at) = CURRENT_DATE`, [uid]),
    ]);
    res.json({
      avg_mood: mood.rows[0].avg_mood,
      sleep_hrs: sleep.rows[0]?.hrs,
      sleep_quality: sleep.rows[0]?.quality_score,
      avg_stress: stress.rows[0].avg_stress,
      breathing_sec: breathing.rows[0].total_sec,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
