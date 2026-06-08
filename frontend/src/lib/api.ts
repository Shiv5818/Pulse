const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:80'

export async function apiCall(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<any> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error || err.detail || 'Request failed')
  }
  return res.json()
}

export const api = {
  // ── Auth ──────────────────────────────────────
  auth: {
    register: (body: any) => apiCall('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login:    (body: any) => apiCall('/api/v1/auth/login',    { method: 'POST', body: JSON.stringify(body) }),
    refresh:  (token: string) => apiCall('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh_token: token }) }),
    logout:   (token: string, refreshToken: string) => apiCall('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) }, token),
  },

  // ── User / Profile ────────────────────────────
  profile: {
    get:    (token: string) => apiCall('/api/v1/profile', {}, token),
    update: (token: string, body: any) => apiCall('/api/v1/profile', { method: 'PUT', body: JSON.stringify(body) }, token),
    measurements: {
      list: (token: string) => apiCall('/api/v1/measurements', {}, token),
      add:  (token: string, body: any) => apiCall('/api/v1/measurements', { method: 'POST', body: JSON.stringify(body) }, token),
    },
    onboarding: {
      get:  (token: string) => apiCall('/api/v1/onboarding', {}, token),
      save: (token: string, body: any) => apiCall('/api/v1/onboarding', { method: 'POST', body: JSON.stringify(body) }, token),
    },
  },

  // ── Fitness ───────────────────────────────────
  fitness: {
    exercises:     (token: string, category?: string) => apiCall(`/api/v1/fitness/exercises${category ? `?category=${category}` : ''}`, {}, token),
    sessions:      (token: string) => apiCall('/api/v1/fitness/sessions', {}, token),
    logSession:    (token: string, body: any) => apiCall('/api/v1/fitness/sessions', { method: 'POST', body: JSON.stringify(body) }, token),
    weight:        (token: string) => apiCall('/api/v1/fitness/weight', {}, token),
    logWeight:     (token: string, body: any) => apiCall('/api/v1/fitness/weight', { method: 'POST', body: JSON.stringify(body) }, token),
    goals:         (token: string) => apiCall('/api/v1/fitness/goals', {}, token),
    createGoal:    (token: string, body: any) => apiCall('/api/v1/fitness/goals', { method: 'POST', body: JSON.stringify(body) }, token),
    logSteps:      (token: string, body: any) => apiCall('/api/v1/fitness/steps', { method: 'POST', body: JSON.stringify(body) }, token),
    weeklyStats:   (token: string) => apiCall('/api/v1/fitness/stats/weekly', {}, token),
  },

  // ── Nutrition ─────────────────────────────────
  nutrition: {
    searchFood:    (token: string, q: string) => apiCall(`/api/v1/nutrition/foods/search?q=${encodeURIComponent(q)}`, {}, token),
    logMeal:       (token: string, body: any) => apiCall('/api/v1/nutrition/meals', { method: 'POST', body: JSON.stringify(body) }, token),
    meals:         (token: string, date?: string) => apiCall(`/api/v1/nutrition/meals${date ? `?target_date=${date}` : ''}`, {}, token),
    dailySummary:  (token: string, date?: string) => apiCall(`/api/v1/nutrition/summary/daily${date ? `?target_date=${date}` : ''}`, {}, token),
    weeklySummary: (token: string) => apiCall('/api/v1/nutrition/summary/weekly', {}, token),
    goals:         (token: string) => apiCall('/api/v1/nutrition/goals', {}, token),
    setGoals:      (token: string, body: any) => apiCall('/api/v1/nutrition/goals', { method: 'PUT', body: JSON.stringify(body) }, token),
    logWater:      (token: string, ml: number) => apiCall('/api/v1/nutrition/water', { method: 'POST', body: JSON.stringify({ amount_ml: ml }) }, token),
    waterToday:    (token: string) => apiCall('/api/v1/nutrition/water/today', {}, token),
  },

  // ── DermaCare ─────────────────────────────────
  dermacare: {
    profile:       (token: string) => apiCall('/api/v1/dermacare/profile', {}, token),
    updateProfile: (token: string, body: any) => apiCall('/api/v1/dermacare/profile', { method: 'PUT', body: JSON.stringify(body) }, token),
    analyses:      (token: string) => apiCall('/api/v1/dermacare/analyses', {}, token),
    products:      (token: string, cat?: string) => apiCall(`/api/v1/dermacare/products${cat ? `?category=${cat}` : ''}`, {}, token),
    routines:      (token: string) => apiCall('/api/v1/dermacare/routines', {}, token),
    createRoutine: (token: string, body: any) => apiCall('/api/v1/dermacare/routines', { method: 'POST', body: JSON.stringify(body) }, token),
    logRoutine:    (token: string, routine_id: string) => apiCall('/api/v1/dermacare/routines/log', { method: 'POST', body: JSON.stringify({ routine_id }) }, token),
    streak:        (token: string) => apiCall('/api/v1/dermacare/routines/streak', {}, token),
  },

  // ── Mental ────────────────────────────────────
  mental: {
    logMood:       (token: string, body: any) => apiCall('/api/v1/mental/mood', { method: 'POST', body: JSON.stringify(body) }, token),
    mood:          (token: string, days = 7) => apiCall(`/api/v1/mental/mood?days=${days}`, {}, token),
    logSleep:      (token: string, body: any) => apiCall('/api/v1/mental/sleep', { method: 'POST', body: JSON.stringify(body) }, token),
    sleep:         (token: string, days = 7) => apiCall(`/api/v1/mental/sleep?days=${days}`, {}, token),
    logStress:     (token: string, body: any) => apiCall('/api/v1/mental/stress', { method: 'POST', body: JSON.stringify(body) }, token),
    logBreathing:  (token: string, body: any) => apiCall('/api/v1/mental/breathing', { method: 'POST', body: JSON.stringify(body) }, token),
    journal:       (token: string) => apiCall('/api/v1/mental/journal', {}, token),
    addJournal:    (token: string, body: any) => apiCall('/api/v1/mental/journal', { method: 'POST', body: JSON.stringify(body) }, token),
    burnout:       (token: string, body: any) => apiCall('/api/v1/mental/burnout', { method: 'POST', body: JSON.stringify(body) }, token),
    summary:       (token: string) => apiCall('/api/v1/mental/summary/today', {}, token),
  },

  // ── Health Score ─────────────────────────────
  score: {
    today:   (token: string) => apiCall('/api/v1/score/today', {}, token),
    history: (token: string, days = 30) => apiCall(`/api/v1/score/history?days=${days}`, {}, token),
    weekly:  (token: string) => apiCall('/api/v1/score/weekly-report', {}, token),
    recalculate: (token: string) => apiCall('/api/v1/score/recalculate', { method: 'POST' }, token),
  },

  // ── AI Coach ──────────────────────────────────
  ai: {
    chat: (token: string, body: { module: string; message: string; context?: any }) =>
      apiCall('/api/v1/ai/chat', { method: 'POST', body: JSON.stringify(body) }, token),
    clearHistory: (token: string, module: string) =>
      apiCall(`/api/v1/ai/chat/${module}`, { method: 'DELETE' }, token),
  },
}
