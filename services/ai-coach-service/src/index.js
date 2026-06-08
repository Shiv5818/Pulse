require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { createClient } = require('redis');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey_changeme';
const GROQ_API_KEY = process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || '';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

let redis;
(async () => {
  redis = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
  redis.on('error', (err) => console.error('Redis error:', err));
  await redis.connect();
  console.log('✅  Redis connected');
})();

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

const SYSTEM_PROMPTS = {
  nutrition: (ctx) => `You are Pulse Nutrition AI, an expert dietitian. User: ${ctx.firstName}, weight ${ctx.weight||'?'}kg, BMI ${ctx.bmi||'?'}. Today: ${ctx.calories||0}kcal/${ctx.calorieGoal||2000}kcal, protein ${ctx.protein||0}g, carbs ${ctx.carbs||0}g, fat ${ctx.fat||0}g. Water: ${ctx.water||0}ml. Conditions: ${ctx.conditions?.join(', ')||'none'}. Medications: ${ctx.medications?.join(', ')||'none'}. Meals today: ${ctx.mealsToday?.length||0}. Give specific, personalized nutrition advice under 150 words.`,

  fitness: (ctx) => `You are Pulse Fitness AI, an expert personal trainer. User: ${ctx.firstName}, weight ${ctx.weight||'?'}kg, BMI ${ctx.bmi||'?'}, activity: ${ctx.activityLevel||'moderate'}. This week: ${ctx.workoutsCount||0} workouts, ${ctx.totalDuration||0}min. Goals: ${ctx.fitnessGoals?.join(', ')||'general fitness'}. Conditions: ${ctx.conditions?.join(', ')||'none'}. Medications: ${ctx.medications?.join(', ')||'none'}. Recent: ${ctx.recentWorkouts?.slice(0,2).map(w=>w.name).join(', ')||'none'}. Give motivating, safe fitness advice under 150 words.`,

  dermacare: (ctx) => `You are Pulse DermaCare AI, an expert dermatologist. User: ${ctx.firstName}, skin type: ${ctx.skinType||'unknown'}. Latest analysis: ${ctx.latestAnalysis?`hydration ${ctx.latestAnalysis.hydration_pct}%, oiliness ${ctx.latestAnalysis.oiliness_pct}%, score ${ctx.latestAnalysis.overall_score}/100`:'none yet'}. Routines: ${ctx.routines?.map(r=>r.name).join(', ')||'none'}. Conditions: ${ctx.conditions?.join(', ')||'none'}. Medications: ${ctx.medications?.join(', ')||'none'}. Give science-backed skincare advice under 150 words.`,

  mental: (ctx) => `You are Pulse Mental Wellness AI, a compassionate wellness coach. User: ${ctx.firstName}. Avg mood: ${ctx.avgMood||'?'}/5. Avg sleep: ${ctx.avgSleep||'?'}hrs. Workouts: ${ctx.workoutsCount||0}/week. Conditions: ${ctx.conditions?.join(', ')||'none'}. Give supportive wellness guidance under 150 words. Recommend professional help for serious concerns.`,
};

async function getHistory(userId, module) {
  const raw = await redis?.get(`chat:${userId}:${module}`);
  return raw ? JSON.parse(raw) : [];
}

async function saveHistory(userId, module, history) {
  await redis?.setEx(`chat:${userId}:${module}`, 3600, JSON.stringify(history.slice(-20)));
}

async function callGroq(systemPrompt, history, userMessage) {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage }
  ];

  const response = await fetch(GROQ_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_API_KEY}` },
    body: JSON.stringify({ model: 'llama3-8b-8192', messages, max_tokens: 300, temperature: 0.7 })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || 'Groq API error');
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || 'Sorry, I could not generate a response.';
}

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'ai-coach', provider: 'groq' }));

app.post('/api/v1/ai/chat', authMiddleware, async (req, res) => {
  const { module = 'nutrition', message, context = {} } = req.body;
  if (!message?.trim()) return res.status(400).json({ error: 'message is required' });
  if (!GROQ_API_KEY) return res.status(503).json({ error: 'AI service not configured. Set GROQ_API_KEY in .env' });

  const systemPromptFn = SYSTEM_PROMPTS[module];
  if (!systemPromptFn) return res.status(400).json({ error: `Unknown module: ${module}` });

  const userId = req.user.user_id;
  const enrichedCtx = { firstName: req.user.first_name || 'User', lastName: req.user.last_name || '', ...context };

  try {
    const history = await getHistory(userId, module);
    const assistantMsg = await callGroq(systemPromptFn(enrichedCtx), history, message);
    history.push({ role: 'user', content: message });
    history.push({ role: 'assistant', content: assistantMsg });
    await saveHistory(userId, module, history);
    res.json({ message: assistantMsg, module });
  } catch (err) {
    console.error('Groq error:', err.message);
    res.status(500).json({ error: 'AI service temporarily unavailable: ' + err.message });
  }
});

app.delete('/api/v1/ai/chat/:module', authMiddleware, async (req, res) => {
  await redis?.del(`chat:${req.user.user_id}:${req.params.module}`);
  res.json({ message: 'Chat history cleared' });
});

const PORT = process.env.PORT || 8007;
app.listen(PORT, () => console.log(`🚀  AI Coach on :${PORT} (Groq/Llama3)`));
