'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth'
import { api } from '@/lib/api'
import dynamic from 'next/dynamic'

const ChatBot = dynamic(() => import('@/components/chat/ChatBot'), { ssr: false })
const HeartRateMonitor = dynamic(() => import('@/components/ui/HeartRateMonitor'), { ssr: false })
const ExerciseSearch = dynamic(() => import('@/components/ui/ExerciseSearch'), { ssr: false })

const icons = {
  dashboard: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  dermacare: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>,
  fitness:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><path d="M6.5 6.5h11M6.5 17.5h11M3 10h3v4H3zM18 10h3v4h-3z"/></svg>,
  nutrition: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><path d="M3 2l3 6h12l3-6M5 8v14h14V8"/><path d="M10 12h4"/></svg>,
  mental:    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><circle cx="12" cy="12" r="10"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  profile:   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
}

type Page = 'dashboard' | 'dermacare' | 'fitness' | 'nutrition' | 'mental' | 'profile'

function useCharts() {
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { import('chart.js/auto').then(() => setLoaded(true)) }, [])
  return loaded
}

function SimpleChart({ type, data, options }: any) {
  const ref = useRef<HTMLCanvasElement>(null)
  const chartRef = useRef<any>(null)
  const chartsReady = useCharts()
  useEffect(() => {
    if (!chartsReady || !ref.current) return
    import('chart.js/auto').then(({ Chart }) => {
      if (chartRef.current) chartRef.current.destroy()
      chartRef.current = new Chart(ref.current!, { type, data, options })
    })
    return () => { chartRef.current?.destroy() }
  }, [chartsReady, JSON.stringify(data)])
  return <canvas ref={ref} />
}

// ─── Dashboard ────────────────────────────────────────────
function Dashboard({ token, user }: { token: string; user: any }) {
  const [score, setScore] = useState<any>(null)
  const [nutrition, setNutrition] = useState<any>(null)
  const [measurements, setMeasurements] = useState<any>(null)
  const [goals, setGoals] = useState<any[]>([])
  const [weeklyFit, setWeeklyFit] = useState<any>(null)
  const [onboarding, setOnboarding] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) return
    Promise.all([
      api.score.today(token).catch(() => null),
      api.nutrition.dailySummary(token).catch(() => null),
      api.profile.measurements.list(token).catch(() => null),
      api.fitness.goals(token).catch(() => []),
      api.fitness.weeklyStats(token).catch(() => null),
      api.profile.onboarding.get(token).catch(() => null),
    ]).then(([s, n, m, g, w, o]) => {
      setScore(s); setNutrition(n)
      setMeasurements(Array.isArray(m) && m.length > 0 ? m[0] : null)
      setGoals(Array.isArray(g) ? g : [])
      setWeeklyFit(w); setOnboarding(o)
      setLoading(false)
    })
  }, [token])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const name = user?.firstName || 'there'
  const overall = score?.overall_score ?? 0
  const calConsumed = Math.round(nutrition?.total_calories ?? 0)
  const calGoal = nutrition?.calorie_target ?? 2000
  const protein = Math.round(nutrition?.total_protein_g ?? 0)
  const carbs = Math.round(nutrition?.total_carbs_g ?? 0)
  const fat = Math.round(nutrition?.total_fat_g ?? 0)
  const proteinGoal = nutrition?.protein_target_g ?? 150
  const carbsGoal = nutrition?.carbs_target_g ?? 250
  const fatGoal = nutrition?.fat_target_g ?? 65
  const height = measurements?.height_cm ? `${measurements.height_cm}cm` : '—'
  const weight = measurements?.weight_kg ? `${measurements.weight_kg}kg` : '—'
  const bmi = measurements?.height_cm && measurements?.weight_kg
    ? (measurements.weight_kg / ((measurements.height_cm / 100) ** 2)).toFixed(1) : '—'
  const conditions = onboarding?.conditions?.length > 0 ? onboarding.conditions : []
  const medications = onboarding?.medications?.length > 0 ? onboarding.medications : []
  const macroData = {
    labels: ['Protein', 'Carbs', 'Fat'],
    datasets: [{ data: [protein || 1, carbs || 1, fat || 1], backgroundColor: ['#2563EB', '#D97706', '#F97316'], borderWidth: 0 }]
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, color: 'var(--charcoal-light)' }}>
      Loading your health data...
    </div>
  )

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 30, fontWeight: 700, marginBottom: 4 }}>{greeting}, {name} 👋</h1>
        <p style={{ color: 'var(--charcoal-light)', fontSize: 15 }}>
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          {overall > 0 && <> · Your health score is <strong style={{ color: overall >= 70 ? 'var(--green)' : 'var(--yellow)' }}>{overall >= 70 ? 'looking good' : 'needs attention'}</strong></>}
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 20 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
            <div><div className="card-label">Health Overview</div><div className="card-title" style={{ fontSize: 16 }}>{name} {user?.lastName}</div></div>
            <span className="badge badge-green">● Active</span>
          </div>
          <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
            {[['Height', height, 'var(--charcoal)'], ['Weight', weight, 'var(--orange)'], ['BMI', bmi, 'var(--green)'], ['Activity', onboarding?.activity_level || '—', 'var(--blue)']].map(([l, v, c]) => (
              <div key={l} style={{ flex: 1, padding: 16, background: 'var(--bg)', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 2 }}>{l}</div>
                <div style={{ fontSize: (v as string).length > 6 ? 14 : 22, fontWeight: 700, color: c }}>{v}</div>
              </div>
            ))}
          </div>
          <div className="divider"/>
          {conditions.length > 0 ? (
            <>{<div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: 'var(--charcoal-light)' }}>MEDICAL CONDITIONS</div>}
            {conditions.map((c: string) => (<div key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', flexShrink: 0, display: 'inline-block' }}/>{c}</div>))}</>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--charcoal-xlight)', textAlign: 'center', padding: '8px 0' }}>No medical conditions recorded.</div>
          )}
          {medications.length > 0 && (<><div className="divider"/><div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8, color: 'var(--charcoal-light)' }}>MEDICATIONS</div>{medications.map((m: string) => (<div key={m} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--yellow-mid)', flexShrink: 0, display: 'inline-block' }}/>{m}</div>))}</>)}
        </div>

        <div className="prediction-card">
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.8px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)', marginBottom: 10 }}>AI Life Quality Score</div>
          <div style={{ fontSize: 52, fontWeight: 700, fontFamily: 'Playfair Display, serif', color: overall > 0 ? 'var(--orange)' : '#666' }}>{overall > 0 ? Math.round(overall) : '—'}</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 12 }}>{overall > 0 ? `out of 100 · ${overall >= 80 ? 'Great' : overall >= 60 ? 'Good' : 'Needs work'}` : 'Log data to get your score'}</div>
          {score?.ai_insight ? (<p style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 1.7 }}>{score.ai_insight}</p>) : (<p style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.7 }}>Start logging meals, workouts, and mood to get your personalized AI health score.</p>)}
          {score && (<div style={{ marginTop: 16 }}>{[['Fitness', score.fitness_score, 'var(--orange)'], ['Nutrition', score.nutrition_score, 'var(--green)'], ['Mental', score.mental_score, 'var(--blue)'], ['Sleep', score.sleep_score, 'var(--magenta)']].map(([label, val, color]) => (<div key={label as string} style={{ marginBottom: 6 }}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'rgba(255,255,255,0.6)', marginBottom: 3 }}><span>{label as string}</span><span>{Math.round(val as number)}</span></div><div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}><div style={{ width: `${val}%`, height: '100%', background: color as string, borderRadius: 2 }}/></div></div>))}</div>)}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginBottom: 20 }}>
        <div className="card">
          <div className="card-label">Today's Nutrition</div>
          {calConsumed === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--charcoal-xlight)', fontSize: 13 }}>No meals logged today.</div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
                <div style={{ position: 'relative', width: 80, height: 80 }}>
                  <SimpleChart type="doughnut" data={macroData} options={{ cutout: '70%', plugins: { legend: { display: false } }, responsive: true, maintainAspectRatio: false }} />
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{calConsumed}</div>
                    <div style={{ fontSize: 9, color: 'var(--charcoal-xlight)' }}>kcal</div>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}><span>Goal: {calGoal} kcal</span><span style={{ fontWeight: 700 }}>{Math.round((calConsumed / calGoal) * 100)}%</span></div>
                  <div className="prog-bar" style={{ height: 8 }}><div className="prog-fill" style={{ width: `${Math.min(100, (calConsumed / calGoal) * 100)}%`, background: 'var(--green)' }}/></div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {[['Protein', protein, proteinGoal, 'var(--blue)'], ['Carbs', carbs, carbsGoal, 'var(--yellow)'], ['Fat', fat, fatGoal, 'var(--orange)']].map(([label, val, target, color]) => (
                  <div key={label as string} style={{ flex: 1, textAlign: 'center', background: 'var(--bg)', borderRadius: 6, padding: '8px 4px' }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: color as string }}>{val}g</div>
                    <div style={{ fontSize: 10, color: 'var(--charcoal-xlight)' }}>{label} / {target}g</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-label">This Week's Activity</div>
          {weeklyFit ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[['🏋️', 'Workouts', weeklyFit.workouts_count || 0, 'sessions'], ['⏱️', 'Total Time', weeklyFit.total_duration_min || 0, 'minutes'], ['🔥', 'Calories Burned', weeklyFit.total_calories || 0, 'kcal'], ['👣', 'Steps', weeklyFit.total_steps_week || 0, 'steps']].map(([icon, label, val, unit]) => (
                <div key={label as string} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', background: 'var(--bg)', borderRadius: 8 }}>
                  <span style={{ fontSize: 18 }}>{icon as string}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>{label as string}</div>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>{(val as number).toLocaleString()} <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--charcoal-xlight)' }}>{unit as string}</span></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--charcoal-xlight)', fontSize: 13 }}>No workouts logged this week.</div>
          )}
        </div>

        <div className="card">
          <div className="card-label" style={{ marginBottom: 14 }}>My Goals</div>
          {goals.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--charcoal-xlight)', fontSize: 13 }}>No goals set yet.</div>
          ) : goals.slice(0, 4).map(g => (
            <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
              <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${g.is_completed ? 'var(--green)' : 'var(--border)'}`, background: g.is_completed ? 'var(--green)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {g.is_completed && <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" width="11" height="11"><polyline points="20 6 9 17 4 12"/></svg>}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{g.title}</div>
                {g.target_date && <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)', marginTop: 2 }}>Due: {new Date(g.target_date).toLocaleDateString()}</div>}
              </div>
              <span className="badge badge-orange" style={{ fontSize: 10 }}>{g.type}</span>
            </div>
          ))}
        </div>
      </div>

      {onboarding?.goals?.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-label">Your Health Goals</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {onboarding.goals.map((g: string) => (<span key={g} className="badge badge-orange">{g}</span>))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Fitness Page ─────────────────────────────────────────
function FitnessPage({ token }: { token: string }) {
  const [activeTab, setActiveTab] = useState<'log' | 'search'>('log')
  const [weightLog, setWeightLog] = useState<any[]>([])
  const [weekStats, setWeekStats] = useState<any>(null)
  const [goals, setGoals] = useState<any[]>([])
  const [sessions, setSessions] = useState<any[]>([])
  const [onboarding, setOnboarding] = useState<any>(null)
  const [measurements, setMeasurements] = useState<any>(null)
  const [showWeightModal, setShowWeightModal] = useState(false)
  const [showSessionModal, setShowSessionModal] = useState(false)
  const [showGoalModal, setShowGoalModal] = useState(false)
  const [newWeight, setNewWeight] = useState('')
  const [sessionName, setSessionName] = useState('')
  const [sessionDuration, setSessionDuration] = useState('')
  const [sessionCalories, setSessionCalories] = useState('')
  const [goalTitle, setGoalTitle] = useState('')
  const [goalType, setGoalType] = useState('custom')
  const [saving, setSaving] = useState(false)

  const load = () => {
    api.fitness.weight(token).then(d => setWeightLog(d || [])).catch(() => {})
    api.fitness.weeklyStats(token).then(setWeekStats).catch(() => {})
    api.fitness.goals(token).then(d => setGoals(d || [])).catch(() => {})
    api.fitness.sessions(token).then(d => setSessions(d || [])).catch(() => {})
    api.profile.onboarding.get(token).then(setOnboarding).catch(() => {})
    api.profile.measurements.list(token).then(d => setMeasurements(Array.isArray(d) && d.length > 0 ? d[0] : null)).catch(() => {})
  }

  useEffect(() => { if (token) load() }, [token])

  const logWeight = async () => {
    if (!newWeight) return
    setSaving(true)
    await api.fitness.logWeight(token, { weight_kg: parseFloat(newWeight) }).catch(() => {})
    setShowWeightModal(false); setNewWeight(''); setSaving(false); load()
  }

  const logSession = async () => {
    if (!sessionDuration) return
    setSaving(true)
    await api.fitness.logSession(token, { name: sessionName || 'Workout', duration_min: parseInt(sessionDuration), calories_burned: sessionCalories ? parseInt(sessionCalories) : null }).catch(() => {})
    setShowSessionModal(false); setSessionName(''); setSessionDuration(''); setSessionCalories(''); setSaving(false); load()
  }

  const createGoal = async () => {
    if (!goalTitle) return
    setSaving(true)
    await api.fitness.createGoal(token, { title: goalTitle, type: goalType }).catch(() => {})
    setShowGoalModal(false); setGoalTitle(''); setSaving(false); load()
  }

  const weightData = {
    labels: [...weightLog].reverse().slice(-14).map(w => new Date(w.recorded_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })),
    datasets: [{ label: 'Weight (kg)', data: [...weightLog].reverse().slice(-14).map(w => w.weight_kg), borderColor: '#F97316', backgroundColor: 'rgba(249,115,22,0.08)', tension: 0.4, pointRadius: 4, fill: true }]
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, marginBottom: 4 }}>Fitness</h1>
          <p style={{ fontSize: 14, color: 'var(--charcoal-light)' }}>Track workouts, weight, and goals</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={() => setShowGoalModal(true)}>+ Goal</button>
          <button className="btn btn-ghost" onClick={() => setShowWeightModal(true)}>+ Weight</button>
          <button className="btn btn-orange" onClick={() => setShowSessionModal(true)}>+ Workout</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', background: 'var(--white)', borderRadius: 10, padding: 4, marginBottom: 24, width: 'fit-content', border: '1px solid var(--border)' }}>
        {([['log', '📋 My Workouts'], ['search', '🔍 Exercise Library']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key)}
            style={{ padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, background: activeTab === key ? 'var(--orange)' : 'transparent', color: activeTab === key ? '#fff' : 'var(--charcoal-light)', transition: 'all 0.2s' }}>
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'search' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
          <div className="card">
            <div className="card-label" style={{ marginBottom: 16 }}>Exercise Library — Search and Add</div>
            <ExerciseSearch token={token} onAddExercise={async (ex: any) => {
              await api.fitness.logSession(token, { name: ex.name, duration_min: 30, notes: `Target: ${ex.target} | Equipment: ${ex.equipment}` }).catch(() => {})
              load()
              setActiveTab('log')
            }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <HeartRateMonitor />
            <ChatBot module="fitness" token={token} title="Pulse Fitness AI" welcomeMsg="Hey! Ask me about exercises, form tips, or workout plans!" accentColor="var(--orange)" context={{
              weight: measurements?.weight_kg,
              height: measurements?.height_cm,
              bmi: measurements?.height_cm && measurements?.weight_kg ? (measurements.weight_kg / ((measurements.height_cm/100)**2)).toFixed(1) : null,
              activityLevel: onboarding?.activity_level,
              bodyType: onboarding?.body_type,
              conditions: onboarding?.conditions,
              medications: onboarding?.medications,
              fitnessGoals: goals.map((g: any) => g.title),
              workoutsCount: weekStats?.workouts_count || 0,
              totalDuration: weekStats?.total_duration_min || 0,
              totalCalories: weekStats?.total_calories || 0,
              recentWorkouts: sessions.slice(0, 3),
            }} />
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
          <div>
            {weekStats && (
              <div className="card mb-20">
                <div className="card-label">This Week</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                  {[['🏋️', weekStats.workouts_count || 0, 'Workouts'], ['⏱️', `${weekStats.total_duration_min || 0}m`, 'Duration'], ['🔥', weekStats.total_calories || 0, 'Calories'], ['👣', (weekStats.total_steps_week || 0).toLocaleString(), 'Steps']].map(([icon, val, label]) => (
                    <div key={label as string} style={{ textAlign: 'center', background: 'var(--bg)', borderRadius: 8, padding: 16 }}>
                      <div style={{ fontSize: 22 }}>{icon as string}</div>
                      <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{val as string}</div>
                      <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>{label as string}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="card mb-20">
              <div className="card-label">Recent Workouts</div>
              {sessions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--charcoal-xlight)', fontSize: 13 }}>
                  No workouts logged yet. <span style={{ color: 'var(--orange)', cursor: 'pointer' }} onClick={() => setShowSessionModal(true)}>Log your first workout →</span>
                </div>
              ) : sessions.slice(0, 5).map(s => (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--orange-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🏋️</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{s.name || 'Workout'}</div>
                    <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>
                      {new Date(s.started_at).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}
                      {s.duration_min && ` · ${s.duration_min} min`}
                      {s.calories_burned && ` · ${s.calories_burned} kcal`}
                    </div>
                  </div>
                  <span className="badge badge-green">Done</span>
                </div>
              ))}
            </div>

            <div className="card mb-20">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div className="card-label" style={{ marginBottom: 0 }}>Goals</div>
                <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setShowGoalModal(true)}>+ Add goal</button>
              </div>
              {goals.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--charcoal-xlight)', fontSize: 13 }}>No goals yet. Add one!</div>
              ) : goals.map(g => (
                <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${g.is_completed ? 'var(--green)' : 'var(--border)'}`, background: g.is_completed ? 'var(--green)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {g.is_completed && <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" width="11" height="11"><polyline points="20 6 9 17 4 12"/></svg>}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{g.title}</div>
                    {g.target_date && <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>Due: {new Date(g.target_date).toLocaleDateString()}</div>}
                  </div>
                  <span className="badge badge-orange" style={{ fontSize: 10 }}>{g.type}</span>
                </div>
              ))}
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div className="card-label" style={{ marginBottom: 0 }}>Weight Log</div>
                <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setShowWeightModal(true)}>+ Log weight</button>
              </div>
              {weightLog.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--charcoal-xlight)', fontSize: 13 }}>No weight data yet.</div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
                    {weightLog.slice(0, 3).map((w, i) => (
                      <div key={w.id} style={{ flex: 1, background: 'var(--bg)', borderRadius: 8, padding: 12, textAlign: 'center' }}>
                        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--orange)' }}>{w.weight_kg}kg</div>
                        <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>{i === 0 ? 'Latest' : new Date(w.recorded_at).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</div>
                      </div>
                    ))}
                  </div>
                  {weightLog.length > 1 && (
                    <div style={{ position: 'relative', height: 140 }}>
                      <SimpleChart type="line" data={weightData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { callback: (v: any) => v + 'kg', font: { size: 11 } } }, x: { ticks: { font: { size: 10 } } } } }} />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <HeartRateMonitor />
            <ChatBot module="fitness" token={token} title="Pulse Fitness AI" welcomeMsg="Hey! I am your Fitness AI. Ask me about workouts, exercise tips, or how to reach your goals!" accentColor="var(--orange)" context={{
              weight: measurements?.weight_kg,
              height: measurements?.height_cm,
              bmi: measurements?.height_cm && measurements?.weight_kg ? (measurements.weight_kg / ((measurements.height_cm/100)**2)).toFixed(1) : null,
              activityLevel: onboarding?.activity_level,
              bodyType: onboarding?.body_type,
              conditions: onboarding?.conditions,
              medications: onboarding?.medications,
              fitnessGoals: goals.map((g: any) => g.title),
              workoutsCount: weekStats?.workouts_count || 0,
              totalDuration: weekStats?.total_duration_min || 0,
              totalCalories: weekStats?.total_calories || 0,
              recentWorkouts: sessions.slice(0, 3),
            }} />
          </div>
        </div>
      )}

      {showWeightModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, padding: 32, width: 360 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Log Weight</h2>
            <div className="form-group"><label className="form-label">Weight (kg)</label><input type="number" step="0.1" className="form-input" placeholder="70.0" value={newWeight} onChange={e => setNewWeight(e.target.value)}/></div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowWeightModal(false)}>Cancel</button>
              <button className="btn btn-orange" style={{ flex: 1 }} onClick={logWeight} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
      {showSessionModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, padding: 32, width: 360 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Log Workout</h2>
            <div className="form-group"><label className="form-label">Workout name</label><input type="text" className="form-input" placeholder="Morning run, Gym session..." value={sessionName} onChange={e => setSessionName(e.target.value)}/></div>
            <div className="form-group"><label className="form-label">Duration (minutes)</label><input type="number" className="form-input" placeholder="45" value={sessionDuration} onChange={e => setSessionDuration(e.target.value)}/></div>
            <div className="form-group"><label className="form-label">Calories burned (optional)</label><input type="number" className="form-input" placeholder="300" value={sessionCalories} onChange={e => setSessionCalories(e.target.value)}/></div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowSessionModal(false)}>Cancel</button>
              <button className="btn btn-orange" style={{ flex: 1 }} onClick={logSession} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
      {showGoalModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, padding: 32, width: 360 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Add Goal</h2>
            <div className="form-group"><label className="form-label">Goal title</label><input type="text" className="form-input" placeholder="Run 5K, Lose 5kg..." value={goalTitle} onChange={e => setGoalTitle(e.target.value)}/></div>
            <div className="form-group"><label className="form-label">Type</label>
              <select className="form-input" value={goalType} onChange={e => setGoalType(e.target.value)}>
                <option value="custom">Custom</option><option value="run_5k">Run 5K</option><option value="lose_weight">Lose Weight</option><option value="muscle_gain">Muscle Gain</option><option value="steps_daily">Daily Steps</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowGoalModal(false)}>Cancel</button>
              <button className="btn btn-orange" style={{ flex: 1 }} onClick={createGoal} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Nutrition Page ───────────────────────────────────────
function NutritionPage({ token }: { token: string }) {
  const [summary, setSummary] = useState<any>(null)
  const [meals, setMeals] = useState<any[]>([])
  const [goals, setGoals] = useState<any>(null)
  const [water, setWater] = useState(0)
  const [waterGoal, setWaterGoal] = useState(2500)
  const [showAddMeal, setShowAddMeal] = useState(false)
  const [mealType, setMealType] = useState('lunch')
  const [foodTab, setFoodTab] = useState<'search' | 'custom'>('search')
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searching, setSearching] = useState(false)
  const [selectedFood, setSelectedFood] = useState<any>(null)
  const [quantity, setQuantity] = useState('100')
  const [saving, setSaving] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customCalories, setCustomCalories] = useState('')
  const [customProtein, setCustomProtein] = useState('')
  const [customCarbs, setCustomCarbs] = useState('')
  const [customFat, setCustomFat] = useState('')
  const [customFiber, setCustomFiber] = useState('')
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = () => {
    api.nutrition.dailySummary(token).then(setSummary).catch(() => {})
    api.nutrition.meals(token).then(setMeals).catch(() => {})
    api.nutrition.waterToday(token).then(d => setWater(d.water_ml || 0)).catch(() => {})
    api.nutrition.goals(token).then(g => { setGoals(g); setWaterGoal(g?.water_target_ml || 2500) }).catch(() => {})
  }

  useEffect(() => { if (token) load() }, [token])

  const logWater = async (ml: number) => {
    await api.nutrition.logWater(token, ml).catch(() => {})
    setWater(w => w + ml)
  }

  const searchFood = (q: string) => {
    setSearchQ(q)
    setSelectedFood(null)
    if (searchRef.current) clearTimeout(searchRef.current)
    if (q.length < 2) { setSearchResults([]); return }
    setSearching(true)
    searchRef.current = setTimeout(async () => {
      const results = await api.nutrition.searchFood(token, q).catch(() => [])
      setSearchResults(results || [])
      setSearching(false)
    }, 500)
  }

  const logMeal = async () => {
    if (!selectedFood) return
    setSaving(true)
    await api.nutrition.logMeal(token, {
      meal_type: mealType,
      items: [{ food_item_id: selectedFood.id, quantity_g: parseFloat(quantity) }]
    }).catch(() => {})
    setShowAddMeal(false); setSelectedFood(null); setSearchQ(''); setQuantity('100'); setSaving(false); load()
  }

  const logCustomMeal = async () => {
    if (!customName || !customCalories) return
    setSaving(true)
    const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:80'
    await fetch(`${BASE}/api/v1/nutrition/meals/custom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        meal_type: mealType,
        items: [{
          food_name: customName,
          calories: parseFloat(customCalories),
          protein_g: parseFloat(customProtein || '0'),
          carbs_g: parseFloat(customCarbs || '0'),
          fat_g: parseFloat(customFat || '0'),
          fiber_g: parseFloat(customFiber || '0'),
          quantity_g: parseFloat(quantity || '100'),
        }]
      })
    }).catch(() => {})
    setShowAddMeal(false)
    setCustomName(''); setCustomCalories(''); setCustomProtein(''); setCustomCarbs(''); setCustomFat(''); setCustomFiber('')
    setQuantity('100'); setSaving(false); load()
  }

  const macroData = {
    labels: ['Protein', 'Carbs', 'Fat'],
    datasets: [{ data: [summary?.total_protein_g || 1, summary?.total_carbs_g || 1, summary?.total_fat_g || 1], backgroundColor: ['#2563EB', '#D97706', '#F97316'], borderWidth: 0 }]
  }
  const calConsumed = Math.round(summary?.total_calories || 0)
  const calGoal = goals?.calorie_target || 2000

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, marginBottom: 4 }}>Nutrition</h1>
          <p style={{ fontSize: 14, color: 'var(--charcoal-light)' }}>Track meals, macros, and hydration</p>
        </div>
        <button className="btn btn-orange" onClick={() => { setShowAddMeal(true); setFoodTab('search') }}>+ Add Meal</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
        <div>
          <div className="card mb-20">
            <div className="card-label">Today's Summary</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 20, alignItems: 'center' }}>
              <div style={{ position: 'relative', height: 160 }}>
                <SimpleChart type="doughnut" data={macroData} options={{ responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: { display: false } } }} />
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>{calConsumed}</div>
                  <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>kcal</div>
                </div>
              </div>
              <div>
                {[['Calories', calConsumed, calGoal, 'kcal', 'var(--green)'], ['Protein', Math.round(summary?.total_protein_g || 0), goals?.protein_target_g || 150, 'g', 'var(--blue)'], ['Carbs', Math.round(summary?.total_carbs_g || 0), goals?.carbs_target_g || 250, 'g', 'var(--yellow)'], ['Fat', Math.round(summary?.total_fat_g || 0), goals?.fat_target_g || 65, 'g', 'var(--orange)']].map(([label, val, target, unit, color]) => (
                  <div key={label as string} style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}><span>{label as string}</span><span style={{ fontWeight: 700 }}>{val}{unit} / {target}{unit}</span></div>
                    <div className="prog-bar"><div className="prog-fill" style={{ width: `${Math.min(100, ((val as number) / (target as number)) * 100)}%`, background: color as string }}/></div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card mb-20">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div className="card-label" style={{ marginBottom: 0 }}>Water Intake</div>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--blue)' }}>{water}ml / {waterGoal}ml</span>
            </div>
            <div className="prog-bar" style={{ height: 10, marginBottom: 12 }}><div className="prog-fill" style={{ width: `${Math.min(100, (water / waterGoal) * 100)}%`, background: 'var(--blue)' }}/></div>
            <div style={{ display: 'flex', gap: 10 }}>
              {[150, 250, 500].map(ml => (<button key={ml} className="btn btn-ghost" style={{ flex: 1, fontSize: 13 }} onClick={() => logWater(ml)}>+{ml}ml</button>))}
            </div>
          </div>

          <div className="card">
            <div className="card-label">Today's Meals</div>
            {meals.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--charcoal-xlight)' }}>No meals logged today. <a onClick={() => setShowAddMeal(true)} style={{ color: 'var(--orange)', cursor: 'pointer' }}>Add one?</a></div>
            ) : meals.map(m => (
              <div key={m.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, textTransform: 'capitalize' }}>{m.meal_type}</span>
                  <span style={{ fontSize: 12, color: 'var(--charcoal-xlight)' }}>{new Date(m.logged_at).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                {m.items?.map((item: any) => (
                  <div key={item.id} style={{ fontSize: 12, color: 'var(--charcoal-light)', marginBottom: 2, display: 'flex', justifyContent: 'space-between' }}>
                    <span>{item.quantity_g}g</span>
                    <span>{Math.round(item.calories)} kcal · P:{Math.round(item.protein_g)}g · C:{Math.round(item.carbs_g)}g · F:{Math.round(item.fat_g)}g</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <ChatBot module="nutrition" token={token} title="Pulse Nutrition AI" welcomeMsg="Hi! I am your Nutrition AI. Ask me about your meals, macros, or get personalized food suggestions!" context={{
          calories: Math.round(summary?.total_calories || 0),
          calorieGoal: goals?.calorie_target || 2000,
          protein: Math.round(summary?.total_protein_g || 0),
          proteinGoal: goals?.protein_target_g || 150,
          carbs: Math.round(summary?.total_carbs_g || 0),
          carbsGoal: goals?.carbs_target_g || 250,
          fat: Math.round(summary?.total_fat_g || 0),
          fatGoal: goals?.fat_target_g || 65,
          water: water,
          waterGoal: waterGoal,
          mealsToday: meals,
        }} />
      </div>

      {showAddMeal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, padding: 32, width: 480, maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700 }}>Add Meal</h2>
              <button onClick={() => setShowAddMeal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--charcoal-light)' }}>x</button>
            </div>
            <div className="form-group">
              <label className="form-label">Meal type</label>
              <select className="form-input" value={mealType} onChange={e => setMealType(e.target.value)}>
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
            </div>

            {/* Tab switcher */}
            <div style={{ display: 'flex', background: 'var(--bg)', borderRadius: 8, padding: 4, marginBottom: 16 }}>
              <button onClick={() => setFoodTab('search')} style={{ flex: 1, padding: '7px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: foodTab === 'search' ? 'var(--white)' : 'transparent', color: foodTab === 'search' ? 'var(--charcoal)' : 'var(--charcoal-light)' }}>
                Search Food
              </button>
              <button onClick={() => setFoodTab('custom')} style={{ flex: 1, padding: '7px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: foodTab === 'custom' ? 'var(--white)' : 'transparent', color: foodTab === 'custom' ? 'var(--charcoal)' : 'var(--charcoal-light)' }}>
                Custom Food
              </button>
            </div>

            {foodTab === 'search' ? (
              <>
                <div className="form-group">
                  <label className="form-label">Search food (Open Food Facts)</label>
                  <input type="text" className="form-input" placeholder="e.g. Chicken breast, Brown rice, Apple..." value={searchQ} onChange={e => searchFood(e.target.value)}/>
                  {searching && <div style={{ fontSize: 12, color: 'var(--charcoal-xlight)', marginTop: 4 }}>Searching...</div>}
                  {!searching && searchResults.length > 0 && (
                    <div style={{ border: '1px solid var(--border)', borderRadius: 8, marginTop: 4, maxHeight: 220, overflowY: 'auto' }}>
                      {searchResults.map((f: any) => (
                        <div key={f.id} style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border-light)', fontSize: 13, background: selectedFood?.id === f.id ? 'var(--orange-light)' : 'white' }}
                          onClick={() => { setSelectedFood(f); setSearchQ(f.name); setSearchResults([]) }}>
                          <div style={{ fontWeight: 600, textTransform: 'capitalize', marginBottom: 2 }}>{f.name}</div>
                          {f.brand && <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)', marginBottom: 2 }}>{f.brand}</div>}
                          <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>
                            {Math.round(f.calories)} kcal · P:{Math.round(f.protein_g)}g · C:{Math.round(f.carbs_g)}g · F:{Math.round(f.fat_g)}g per 100g
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {selectedFood && (
                  <div style={{ background: 'var(--orange-light)', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 13 }}>
                    <strong style={{ textTransform: 'capitalize' }}>{selectedFood.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--charcoal-light)', marginTop: 2 }}>
                      {Math.round(selectedFood.calories)} kcal · P:{Math.round(selectedFood.protein_g)}g · C:{Math.round(selectedFood.carbs_g)}g · F:{Math.round(selectedFood.fat_g)}g per 100g
                    </div>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Quantity (grams)</label>
                  <input type="number" className="form-input" value={quantity} onChange={e => setQuantity(e.target.value)}/>
                  {selectedFood && quantity && (
                    <div style={{ fontSize: 12, color: 'var(--charcoal-light)', marginTop: 4 }}>
                      Total: {Math.round(selectedFood.calories * parseFloat(quantity) / 100)} kcal ·
                      P:{Math.round(selectedFood.protein_g * parseFloat(quantity) / 100)}g ·
                      C:{Math.round(selectedFood.carbs_g * parseFloat(quantity) / 100)}g ·
                      F:{Math.round(selectedFood.fat_g * parseFloat(quantity) / 100)}g
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => { setShowAddMeal(false); setSelectedFood(null); setSearchQ(''); setSearchResults([]) }}>Cancel</button>
                  <button className="btn btn-orange" style={{ flex: 1 }} onClick={logMeal} disabled={saving || !selectedFood}>{saving ? 'Saving...' : 'Add to diary'}</button>
                </div>
              </>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label">Food name</label>
                  <input type="text" className="form-input" placeholder="e.g. Homemade Dal, Protein Shake..." value={customName} onChange={e => setCustomName(e.target.value)}/>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label className="form-label">Calories (kcal) *</label>
                    <input type="number" className="form-input" placeholder="300" value={customCalories} onChange={e => setCustomCalories(e.target.value)}/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Quantity (g)</label>
                    <input type="number" className="form-input" placeholder="100" value={quantity} onChange={e => setQuantity(e.target.value)}/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Protein (g)</label>
                    <input type="number" className="form-input" placeholder="25" value={customProtein} onChange={e => setCustomProtein(e.target.value)}/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Carbs (g)</label>
                    <input type="number" className="form-input" placeholder="40" value={customCarbs} onChange={e => setCustomCarbs(e.target.value)}/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Fat (g)</label>
                    <input type="number" className="form-input" placeholder="10" value={customFat} onChange={e => setCustomFat(e.target.value)}/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Fiber (g)</label>
                    <input type="number" className="form-input" placeholder="5" value={customFiber} onChange={e => setCustomFiber(e.target.value)}/>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowAddMeal(false)}>Cancel</button>
                  <button className="btn btn-orange" style={{ flex: 1 }} onClick={logCustomMeal} disabled={saving || !customName || !customCalories}>{saving ? 'Saving...' : 'Add to diary'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── DermaCare Page ───────────────────────────────────────
function DermaCarePage({ token }: { token: string }) {
  const [analyses, setAnalyses] = useState<any[]>([])
  const [routines, setRoutines] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [streak, setStreak] = useState<any>(null)
  const [skinProfile, setSkinProfile] = useState<any>(null)
  const [uploading, setUploading] = useState(false)
  const [onboarding, setOnboarding] = useState<any>(null)

  const load = () => {
    api.dermacare.analyses(token).then(d => setAnalyses(d || [])).catch(() => {})
    api.dermacare.routines(token).then(d => setRoutines(d || [])).catch(() => {})
    api.dermacare.products(token).then(d => setProducts(d || [])).catch(() => {})
    api.dermacare.streak(token).then(setStreak).catch(() => {})
    api.dermacare.profile(token).then(setSkinProfile).catch(() => {})
    api.profile.onboarding.get(token).then(setOnboarding).catch(() => {})
  }

  useEffect(() => { if (token) load() }, [token])

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const fd = new FormData(); fd.append('file', file)
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/dermacare/analyse`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd })
      if (res.ok) { const d = await res.json(); setAnalyses(prev => [d, ...prev]) }
    } catch {}
    setUploading(false)
  }

  const latest = analyses[0]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, marginBottom: 4 }}>DermaCare</h1>
          <p style={{ fontSize: 14, color: 'var(--charcoal-light)' }}>AI-powered skin analysis and personalised routines</p>
        </div>
        <label style={{ cursor: 'pointer' }}>
          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoUpload}/>
          <span className="btn btn-primary">{uploading ? 'Analysing...' : 'Analyse Skin'}</span>
        </label>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
        <div>
          {skinProfile && (
            <div className="card mb-20">
              <div className="card-label">Your Skin Profile</div>
              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ background: 'var(--bg)', borderRadius: 8, padding: '10px 16px', fontSize: 13 }}><span style={{ fontWeight: 600 }}>Type: </span>{skinProfile.skin_type || 'Not set'}</div>
                {skinProfile.fitzpatrick_type && (<div style={{ background: 'var(--bg)', borderRadius: 8, padding: '10px 16px', fontSize: 13 }}><span style={{ fontWeight: 600 }}>Fitzpatrick: </span>{skinProfile.fitzpatrick_type}</div>)}
              </div>
            </div>
          )}

          <div className="card mb-20">
            <div className="card-label">Latest Skin Analysis</div>
            {latest ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
                  {[['Hydration', latest.hydration_pct, 'var(--blue)'], ['Oiliness', latest.oiliness_pct, 'var(--yellow)'], ['Overall', latest.overall_score, 'var(--orange)']].map(([label, val, color]) => (
                    <div key={label as string} style={{ background: 'var(--bg)', borderRadius: 8, padding: 16, textAlign: 'center' }}>
                      <div style={{ fontSize: 22, fontWeight: 700, color: color as string }}>{val ? `${parseFloat(val).toFixed(0)}%` : '—'}</div>
                      <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)', marginTop: 2 }}>{label as string}</div>
                    </div>
                  ))}
                </div>
                {latest.ai_summary && (<div style={{ background: 'var(--bg)', borderRadius: 8, padding: 14, fontSize: 13, lineHeight: 1.6 }}><strong>AI Analysis: </strong>{latest.ai_summary}</div>)}
                <div style={{ fontSize: 12, color: 'var(--charcoal-xlight)', marginTop: 8 }}>Analysed: {new Date(latest.analyzed_at).toLocaleDateString()}</div>
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--charcoal-xlight)' }}>No analysis yet. Upload a photo to get started.</div>
            )}
          </div>

          {analyses.length > 1 && (
            <div className="card mb-20">
              <div className="card-label">Analysis History</div>
              {analyses.slice(0, 5).map((a) => (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <div style={{ fontSize: 13 }}>{new Date(a.analyzed_at).toLocaleDateString()}</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <span className="badge badge-blue">Hydration: {a.hydration_pct?.toFixed(0)}%</span>
                    <span className="badge badge-orange">Score: {a.overall_score?.toFixed(0)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="card mb-20">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div className="card-label" style={{ marginBottom: 0 }}>Skincare Routines</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {streak && <span className="badge badge-orange">{streak.days_logged_last_30} days logged</span>}
                <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => api.dermacare.createRoutine(token, { time_of_day: 'am', name: 'Morning Routine' }).then(() => load())}>+ New Routine</button>
              </div>
            </div>
            {routines.length === 0 ? (
              <div style={{ padding: '20px 0', color: 'var(--charcoal-xlight)', fontSize: 13, textAlign: 'center' }}>No routines yet. Create your AM and PM routines to get started.</div>
            ) : routines.map(r => (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--border-light)' }}>
                <div style={{ width: 40, height: 40, borderRadius: 8, background: r.time_of_day === 'am' ? 'var(--yellow-light)' : 'var(--blue-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{r.time_of_day === 'am' ? '☀️' : '🌙'}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{r.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>{r.time_of_day === 'am' ? 'Morning' : 'Evening'} routine</div>
                </div>
                <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => api.dermacare.logRoutine(token, r.id).then(() => load())}>Mark done</button>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-label" style={{ marginBottom: 14 }}>Recommended Products</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {products.slice(0, 6).map((p: any) => (
                <div key={p.id} style={{ padding: 14, background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{p.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)', marginBottom: 6 }}>{p.brand}</div>
                  <span className="badge badge-magenta" style={{ fontSize: 10 }}>{p.category}</span>
                  {p.spf_value && <span className="badge badge-yellow" style={{ fontSize: 10, marginLeft: 4 }}>SPF {p.spf_value}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
        <ChatBot module="dermacare" token={token} title="Pulse DermaCare AI" welcomeMsg="Hi! I am your DermaCare AI. Ask me about your skin type, product recommendations, or routine tips!" accentColor="var(--magenta)" context={{
          skinType: skinProfile?.skin_type,
          fitzpatrickType: skinProfile?.fitzpatrick_type,
          conditions: onboarding?.conditions,
          medications: onboarding?.medications,
          latestAnalysis: analyses[0] || null,
          routines: routines,
          activityLevel: onboarding?.activity_level,
        }} />
      </div>
    </div>
  )
}

// ─── Mental Wellness Page ─────────────────────────────────
function MentalPage({ token }: { token: string }) {
  const [moodLogs, setMoodLogs] = useState<any[]>([])
  const [sleepLogs, setSleepLogs] = useState<any[]>([])
  const [journals, setJournals] = useState<any[]>([])
  const [selectedMood, setSelectedMood] = useState<number | null>(null)
  const [breatheActive, setBreatheActive] = useState(false)
  const [breathePhase, setBreathePhase] = useState('Tap to start')
  const [breatheClass, setBreatheClass] = useState('')
  const [showJournalModal, setShowJournalModal] = useState(false)
  const [showSleepModal, setShowSleepModal] = useState(false)
  const [journalBody, setJournalBody] = useState('')
  const [journalTitle, setJournalTitle] = useState('')
  const [bedtime, setBedtime] = useState('')
  const [wakeTime, setWakeTime] = useState('')
  const [sleepQuality, setSleepQuality] = useState('4')
  const [saving, setSaving] = useState(false)
  const breatheRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = () => {
    api.mental.mood(token, 7).then(setMoodLogs).catch(() => {})
    api.mental.sleep(token, 7).then(setSleepLogs).catch(() => {})
    api.mental.journal(token).then(setJournals).catch(() => {})
  }

  useEffect(() => { if (token) load() }, [token])

  const logMood = async (score: number) => { setSelectedMood(score); await api.mental.logMood(token, { score }).catch(() => {}); load() }

  const logSleep = async () => {
    if (!bedtime || !wakeTime) return
    setSaving(true)
    await api.mental.logSleep(token, { bedtime: new Date(bedtime).toISOString(), wake_time: new Date(wakeTime).toISOString(), quality_score: parseInt(sleepQuality) }).catch(() => {})
    setShowSleepModal(false); setSaving(false); load()
  }

  const addJournal = async () => {
    if (!journalBody) return
    setSaving(true)
    await api.mental.addJournal(token, { title: journalTitle, body: journalBody, mood_score: selectedMood }).catch(() => {})
    setShowJournalModal(false); setJournalBody(''); setJournalTitle(''); setSaving(false); load()
  }

  const toggleBreathe = () => {
    if (breatheActive) {
      setBreatheActive(false)
      if (breatheRef.current) clearTimeout(breatheRef.current)
      setBreathePhase('Tap to start'); setBreatheClass('')
      api.mental.logBreathing(token, { technique: '4-7-8', duration_sec: 60, completed: true }).catch(() => {})
      return
    }
    setBreatheActive(true)
    let phase = 0
    const phases = [{ t: 'Inhale...', d: 4000, cls: 'inhale' }, { t: 'Hold...', d: 7000, cls: 'inhale' }, { t: 'Exhale...', d: 8000, cls: 'exhale' }]
    const runPhase = () => { const ph = phases[phase % 3]; setBreatheClass(ph.cls); setBreathePhase(ph.t); phase++; breatheRef.current = setTimeout(runPhase, ph.d) }
    runPhase()
  }

  useEffect(() => () => { if (breatheRef.current) clearTimeout(breatheRef.current) }, [])

  const sleepChartData = {
    labels: sleepLogs.length > 0 ? [...sleepLogs].reverse().map(s => new Date(s.date).toLocaleDateString('en', { weekday: 'short' })) : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
    datasets: [{ data: sleepLogs.length > 0 ? [...sleepLogs].reverse().map(s => parseFloat(s.duration_hrs || 0)) : [0,0,0,0,0,0,0], backgroundColor: (ctx: any) => ctx.raw >= 7 ? '#2563EB' : '#93C5FD', borderRadius: 4 }]
  }
  const moodChartData = {
    labels: moodLogs.length > 0 ? [...moodLogs].reverse().map(m => new Date(m.date).toLocaleDateString('en', { weekday: 'short' })) : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
    datasets: [{ data: moodLogs.length > 0 ? [...moodLogs].reverse().map(m => m.score) : [0,0,0,0,0,0,0], borderColor: '#C026D3', backgroundColor: 'rgba(192,38,211,0.1)', tension: 0.4, pointRadius: 3, fill: true }]
  }
  const moodEmojis = ['😞','😐','🙂','😄','🤩']
  const avgSleep = sleepLogs.length > 0 ? (sleepLogs.reduce((a, s) => a + parseFloat(s.duration_hrs || 0), 0) / sleepLogs.length).toFixed(1) : '—'
  const avgMood = moodLogs.length > 0 ? (moodLogs.reduce((a, m) => a + m.score, 0) / moodLogs.length).toFixed(1) : '—'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 28, fontWeight: 700, marginBottom: 4 }}>Mental Wellness</h1>
          <p style={{ fontSize: 14, color: 'var(--charcoal-light)' }}>Your mind matters as much as your body.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={() => setShowSleepModal(true)}>+ Log Sleep</button>
          <button className="btn btn-blue" onClick={() => setShowJournalModal(true)}>+ Journal</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        <div className="card">
          <div className="card-label" style={{ marginBottom: 12 }}>How are you feeling today?</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
            {moodEmojis.map((emoji, i) => (
              <button key={i} onClick={() => logMood(i + 1)} style={{ width: 48, height: 48, borderRadius: '50%', border: `2px solid ${selectedMood === i+1 ? 'var(--orange)' : 'var(--border)'}`, background: selectedMood === i+1 ? 'var(--orange-light)' : 'transparent', fontSize: 24, cursor: 'pointer', transition: 'all 0.2s' }}>{emoji}</button>
            ))}
          </div>
          <div style={{ fontSize: 13, color: 'var(--charcoal-light)', textAlign: 'center', marginBottom: 12 }}>{selectedMood ? `You are feeling ${['Awful','Not great','Pretty good','Good','Great'][selectedMood-1]} today` : 'Select your mood above'}</div>
          <div className="divider"/>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 20, fontWeight: 700 }}>{avgMood}</div><div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>Avg mood (7d)</div></div>
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 20, fontWeight: 700 }}>{moodLogs.length}</div><div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>Logs this week</div></div>
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 20, fontWeight: 700 }}>{avgSleep}h</div><div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>Avg sleep (7d)</div></div>
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <div className="card-label" style={{ marginBottom: 8 }}>Box Breathing Exercise</div>
          <div className={`breathe-circle ${breatheClass}`} onClick={toggleBreathe}>{breathePhase}</div>
          <p style={{ fontSize: 13, color: 'var(--charcoal-light)' }}>{breatheActive ? 'Click to stop and log session' : '4-7-8 breathing reduces anxiety and improves focus'}</p>
          <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'center' }}>
            {[['4s','Inhale'],['7s','Hold'],['8s','Exhale']].map(([t, l]) => (<div key={l} style={{ textAlign: 'center', flex: 1, background: 'var(--bg)', borderRadius: 8, padding: 10 }}><div style={{ fontWeight: 700 }}>{t}</div><div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>{l}</div></div>))}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        <div className="card">
          <div className="card-label" style={{ marginBottom: 8 }}>Sleep Last 7 Days</div>
          <div style={{ position: 'relative', height: 160 }}><SimpleChart type="bar" data={sleepChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 10, ticks: { font: { size: 11 }, callback: (v: any) => v+'h' } }, x: { ticks: { font: { size: 11 } } } } }} /></div>
          {sleepLogs.length === 0 && <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--charcoal-xlight)', marginTop: 8 }}>No sleep data. Log your first night!</div>}
        </div>
        <div className="card">
          <div className="card-label" style={{ marginBottom: 8 }}>Mood This Week</div>
          <div style={{ position: 'relative', height: 160 }}><SimpleChart type="line" data={moodChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 5, ticks: { font: { size: 10 }, stepSize: 1 } }, x: { ticks: { font: { size: 11 } } } } }} /></div>
          {moodLogs.length === 0 && <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--charcoal-xlight)', marginTop: 8 }}>No mood data. Log how you feel!</div>}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div className="card-label" style={{ marginBottom: 0 }}>Journal Entries</div>
          <button className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setShowJournalModal(true)}>+ New Entry</button>
        </div>
        {journals.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--charcoal-xlight)', fontSize: 13 }}>No journal entries yet. Start writing!</div>
        ) : journals.slice(0, 3).map(j => (
          <div key={j.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{j.title || 'Untitled'}</span>
              <span style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>{new Date(j.created_at).toLocaleDateString()}</span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--charcoal-light)', lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' } as any}>{j.body}</p>
          </div>
        ))}
      </div>

      {showSleepModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, padding: 32, width: 380 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Log Sleep</h2>
            <div className="form-group"><label className="form-label">Bedtime</label><input type="datetime-local" className="form-input" value={bedtime} onChange={e => setBedtime(e.target.value)}/></div>
            <div className="form-group"><label className="form-label">Wake time</label><input type="datetime-local" className="form-input" value={wakeTime} onChange={e => setWakeTime(e.target.value)}/></div>
            <div className="form-group"><label className="form-label">Sleep quality</label>
              <select className="form-input" value={sleepQuality} onChange={e => setSleepQuality(e.target.value)}>
                <option value="1">1 - Very poor</option><option value="2">2 - Poor</option><option value="3">3 - OK</option><option value="4">4 - Good</option><option value="5">5 - Excellent</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowSleepModal(false)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={logSleep} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
      {showJournalModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'var(--white)', borderRadius: 16, padding: 32, width: 480 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>New Journal Entry</h2>
            <div className="form-group"><label className="form-label">Title (optional)</label><input type="text" className="form-input" placeholder="Today's thoughts..." value={journalTitle} onChange={e => setJournalTitle(e.target.value)}/></div>
            <div className="form-group"><label className="form-label">Entry</label><textarea className="form-input" style={{ minHeight: 120, resize: 'vertical' }} placeholder="How are you feeling?" value={journalBody} onChange={e => setJournalBody(e.target.value)}/></div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowJournalModal(false)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={addJournal} disabled={saving}>{saving ? 'Saving...' : 'Save Entry'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Profile Page ─────────────────────────────────────────
function ProfilePage({ token, user, onLogout }: { token: string; user: any; onLogout: () => void }) {
  const [measurements, setMeasurements] = useState<any[]>([])
  const [onboarding, setOnboarding] = useState<any>(null)
  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!token) return
    api.profile.get(token).then(p => { setFirstName(p.first_name || ''); setLastName(p.last_name || '') }).catch(() => {})
    api.profile.measurements.list(token).then(setMeasurements).catch(() => {})
    api.profile.onboarding.get(token).then(setOnboarding).catch(() => {})
  }, [token])

  const saveProfile = async () => {
    setSaving(true)
    await api.profile.update(token, { first_name: firstName, last_name: lastName }).catch(() => {})
    setEditing(false); setSaving(false)
  }

  const latestMeasurement = measurements[0]
  const bmi = latestMeasurement?.height_cm && latestMeasurement?.weight_kg
    ? (latestMeasurement.weight_kg / ((latestMeasurement.height_cm / 100) ** 2)).toFixed(1) : '—'

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #3A3A3A 0%, #1a1a2e 100%)', borderRadius: 16, padding: 32, marginBottom: 28, display: 'flex', alignItems: 'center', gap: 24 }}>
        <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--orange-light)', color: 'var(--orange)', fontSize: 28, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {(user?.firstName?.[0] || 'U')}{(user?.lastName?.[0] || '')}
        </div>
        <div style={{ flex: 1 }}>
          {editing ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input className="form-input" style={{ width: 150 }} value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name"/>
              <input className="form-input" style={{ width: 150 }} value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name"/>
              <button className="btn btn-orange" onClick={saveProfile} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
              <button className="btn btn-ghost" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => setEditing(false)}>Cancel</button>
            </div>
          ) : (
            <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 24, fontWeight: 700, color: '#fff', marginBottom: 4 }}>{user?.firstName || 'User'} {user?.lastName || ''}</h2>
          )}
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>{user?.email}</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {!editing && <button className="btn btn-ghost" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} onClick={() => setEditing(true)}>Edit Profile</button>}
          <button className="btn" style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)' }} onClick={onLogout}>Log Out</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <div>
          <div style={{ background: 'var(--white)', borderRadius: 12, padding: 24, border: '1px solid var(--border)', marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--charcoal-xlight)', marginBottom: 16 }}>Body Measurements</div>
            {latestMeasurement ? (
              [['Height', latestMeasurement.height_cm ? `${latestMeasurement.height_cm} cm` : '—'], ['Weight', latestMeasurement.weight_kg ? `${latestMeasurement.weight_kg} kg` : '—'], ['BMI', bmi], ['Body Fat', latestMeasurement.body_fat_pct ? `${latestMeasurement.body_fat_pct}%` : '—'], ['Last Updated', new Date(latestMeasurement.recorded_at).toLocaleDateString()]].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: 13, color: 'var(--charcoal-xlight)' }}>{label}</span>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{val}</span>
                </div>
              ))
            ) : (
              <div style={{ fontSize: 13, color: 'var(--charcoal-xlight)', textAlign: 'center', padding: '16px 0' }}>No measurements yet.</div>
            )}
          </div>
          {onboarding && (
            <div style={{ background: 'var(--white)', borderRadius: 12, padding: 24, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--charcoal-xlight)', marginBottom: 16 }}>Lifestyle</div>
              {[['Body Type', onboarding.body_type || '—'], ['Activity Level', onboarding.activity_level || '—'], ['Sleep Goal', onboarding.sleep_goal_hrs ? `${onboarding.sleep_goal_hrs} hrs` : '—'], ['Water Goal', onboarding.water_goal_ml ? `${onboarding.water_goal_ml} ml` : '—']].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontSize: 13, color: 'var(--charcoal-xlight)' }}>{label}</span>
                  <span style={{ fontSize: 13, fontWeight: 600, textTransform: 'capitalize' }}>{val}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <div style={{ background: 'var(--white)', borderRadius: 12, padding: 24, border: '1px solid var(--border)', marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--charcoal-xlight)', marginBottom: 16 }}>Medical Conditions</div>
            {onboarding?.conditions?.length > 0 ? onboarding.conditions.map((c: string) => (<div key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 8 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', flexShrink: 0, display: 'inline-block' }}/>{c}</div>)) : (<div style={{ fontSize: 13, color: 'var(--charcoal-xlight)' }}>No conditions recorded.</div>)}
          </div>
          <div style={{ background: 'var(--white)', borderRadius: 12, padding: 24, border: '1px solid var(--border)', marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--charcoal-xlight)', marginBottom: 16 }}>Medications</div>
            {onboarding?.medications?.length > 0 ? onboarding.medications.map((m: string) => (<div key={m} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 8 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--yellow-mid)', flexShrink: 0, display: 'inline-block' }}/>{m}</div>)) : (<div style={{ fontSize: 13, color: 'var(--charcoal-xlight)' }}>No medications recorded.</div>)}
          </div>
          {onboarding?.goals?.length > 0 && (
            <div style={{ background: 'var(--white)', borderRadius: 12, padding: 24, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--charcoal-xlight)', marginBottom: 16 }}>Health Goals</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{onboarding.goals.map((g: string) => (<span key={g} className="badge badge-orange">{g}</span>))}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── App Shell ────────────────────────────────────────────
export default function AppPage() {
  const router = useRouter()
  const { user, token, logout, isLoading } = useAuth()
  const [activePage, setActivePage] = useState<Page>('dashboard')

  useEffect(() => { if (!isLoading && !token) router.push('/auth') }, [isLoading, token])

  if (isLoading || !token) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
      <div style={{ fontSize: 16, color: 'var(--charcoal-light)' }}>Loading...</div>
    </div>
  )

  const navItems: Array<{ key: Page; label: string; badge?: string }> = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'dermacare', label: 'DermaCare', badge: 'AI' },
    { key: 'fitness',   label: 'Fitness' },
    { key: 'nutrition', label: 'Nutrition' },
    { key: 'mental',    label: 'Mental Wellness' },
  ]

  const handleLogout = () => { logout(); router.push('/') }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
      <nav className="sidebar">
        <div style={{ padding: '0 20px 28px', borderBottom: '1px solid var(--border-light)', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="16" fill="#F0F3F6"/><path d="M4 16 Q8 6 12 16 Q16 26 20 16 Q24 6 28 16" stroke="#F97316" strokeWidth="2.5" fill="none" strokeLinecap="round"/></svg>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, fontWeight: 700, color: 'var(--charcoal)' }}>Pulse</span>
          </div>
        </div>
        <div style={{ padding: '0 12px', marginBottom: 4 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '1.2px', textTransform: 'uppercase', color: 'var(--charcoal-xlight)', padding: '0 10px', marginBottom: 6 }}>Main</div>
          {navItems.map(({ key, label, badge }) => (
            <a key={key} className={`sb-item ${activePage === key ? 'active' : ''}`} onClick={() => setActivePage(key)} href="#">
              <div style={{ width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icons[key]}</div>
              {label}
              {badge && <div style={{ marginLeft: 'auto' }}><span className="badge badge-magenta" style={{ fontSize: 10, padding: '2px 7px' }}>{badge}</span></div>}
            </a>
          ))}
        </div>
        <div style={{ padding: '8px 12px 0', marginTop: 8 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '1.2px', textTransform: 'uppercase', color: 'var(--charcoal-xlight)', padding: '0 10px', marginBottom: 6 }}>Account</div>
          <a className={`sb-item ${activePage === 'profile' ? 'active' : ''}`} onClick={() => setActivePage('profile')} href="#">
            <div style={{ width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icons.profile}</div>
            User Profile
          </a>
        </div>
        <div style={{ marginTop: 'auto', padding: '16px 12px 0', borderTop: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 8 }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--orange-light)', color: 'var(--orange)', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {(user?.firstName?.[0] || 'U')}{(user?.lastName?.[0] || '')}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.firstName || 'User'} {user?.lastName || ''}</div>
              <div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>Health Member</div>
            </div>
          </div>
        </div>
      </nav>

      <main style={{ marginLeft: 'var(--nav-w)', flex: 1, padding: 32, minHeight: '100vh' }}>
        {activePage === 'dashboard'  && <Dashboard token={token} user={user} />}
        {activePage === 'fitness'    && <FitnessPage token={token} />}
        {activePage === 'nutrition'  && <NutritionPage token={token} />}
        {activePage === 'dermacare'  && <DermaCarePage token={token} />}
        {activePage === 'mental'     && <MentalPage token={token} />}
        {activePage === 'profile'    && <ProfilePage token={token} user={user} onLogout={handleLogout} />}
      </main>
    </div>
  )
}
