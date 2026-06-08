'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth'
import { api } from '@/lib/api'

const STEPS = 5

export default function OnboardingPage() {
  const router = useRouter()
  const { token, user } = useAuth()
  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)

  // Step 1
  const [height, setHeight] = useState('')
  const [weight, setWeight] = useState('')
  const [age, setAge] = useState('')
  const [sex, setSex] = useState('Male')
  // Step 2
  const [bodyType, setBodyType] = useState('')
  const [workType, setWorkType] = useState('')
  // Step 3
  const [conditions, setConditions] = useState('')
  const [medications, setMedications] = useState('')
  // Step 4
  const [sleepGoal, setSleepGoal] = useState('8')
  const [waterGoal, setWaterGoal] = useState('2500')
  // Step 5
  const [goals, setGoals] = useState<string[]>([])

  const goalsOptions = [
    ['🏃', 'Run a 5K'], ['⚖️', 'Lose weight'], ['💪', 'Build muscle'],
    ['😴', 'Sleep better'], ['✨', 'Improve skin'], ['🧘', 'Reduce stress'],
    ['❤️', 'Heart health'], ['📈', 'Track progress'],
  ]

  const toggleGoal = (g: string) => {
    setGoals(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g])
  }

  const handleFinish = async () => {
    if (!token) return
    setSaving(true)
    try {
      // Save measurements
      if (height || weight) {
        await api.profile.measurements.add(token, {
          height_cm: height ? parseFloat(height) : null,
          weight_kg: weight ? parseFloat(weight) : null,
        }).catch(() => {})
      }
      // Save onboarding data
      await api.profile.onboarding.save(token, {
        body_type: bodyType || null,
        activity_level: workType === '💺 Sedentary (desk job)' ? 'sedentary' : workType === '🚶 Moderate (light movement)' ? 'moderate' : 'active',
        conditions: conditions ? conditions.split(',').map(c => c.trim()).filter(Boolean) : [],
        medications: medications ? medications.split(',').map(m => m.trim()).filter(Boolean) : [],
        sleep_goal_hrs: parseFloat(sleepGoal) || 8,
        water_goal_ml: parseInt(waterGoal) || 2500,
        goals,
      }).catch(() => {})
      router.push('/dashboard')
    } finally {
      setSaving(false)
    }
  }

  const Dot = ({ n }: { n: number }) => (
    <div className={`ob-dot ${n < step ? 'done' : n === step ? 'active' : ''}`} />
  )

  return (
    <div style={{ width: '100%', minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
      <div style={{ width: '100%', maxWidth: 660 }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center', marginBottom: 16 }}>
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="18" fill="#F0F3F6"/>
              <path d="M6 18 Q10 8 14 18 Q18 28 22 18 Q26 8 30 18" stroke="#F97316" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
            </svg>
            <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, fontWeight: 700, color: 'var(--charcoal)' }}>Pulse</span>
          </div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 32, fontWeight: 700, marginBottom: 10 }}>Let's personalize your health experience</h1>
          <p style={{ color: 'var(--charcoal-light)' }}>Answer a few quick questions so Pulse can give you the most relevant insights</p>
        </div>

        {/* Progress dots */}
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 36 }}>
          {Array.from({ length: STEPS }, (_, i) => <Dot key={i} n={i + 1} />)}
        </div>

        <div className="card" style={{ padding: 40, boxShadow: 'var(--shadow-lg)' }}>

          {/* Step 1 – Basic measurements */}
          {step === 1 && (
            <>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Basic measurements</h2>
              <p style={{ color: 'var(--charcoal-light)', marginBottom: 28, fontSize: 14 }}>Used to calculate your BMI and caloric needs</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group"><label className="form-label">Height (cm)</label><input type="number" className="form-input" placeholder="175" value={height} onChange={e => setHeight(e.target.value)}/></div>
                <div className="form-group"><label className="form-label">Weight (kg)</label><input type="number" className="form-input" placeholder="70" value={weight} onChange={e => setWeight(e.target.value)}/></div>
                <div className="form-group"><label className="form-label">Age</label><input type="number" className="form-input" placeholder="28" value={age} onChange={e => setAge(e.target.value)}/></div>
                <div className="form-group"><label className="form-label">Biological sex</label>
                  <select className="form-input" value={sex} onChange={e => setSex(e.target.value)}>
                    <option>Male</option><option>Female</option><option>Prefer not to say</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Step 2 – Body type & lifestyle */}
          {step === 2 && (
            <>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Body type & lifestyle</h2>
              <p style={{ color: 'var(--charcoal-light)', marginBottom: 28, fontSize: 14 }}>Helps us understand your metabolism and activity level</p>
              <div className="form-group">
                <label className="form-label">Body type</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {['Ectomorph (slim)', 'Mesomorph (muscular)', 'Endomorph (stocky)', 'Not sure'].map(b => (
                    <button key={b} className={`ob-select-btn ${bodyType === b ? 'selected' : ''}`} onClick={() => setBodyType(b)}>{b}</button>
                  ))}
                </div>
              </div>
              <div className="form-group" style={{ marginTop: 16 }}>
                <label className="form-label">Type of work / daily activity</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {['💺 Sedentary (desk job)', '🚶 Moderate (light movement)', '🏃 Active (on feet all day)'].map(w => (
                    <button key={w} className={`ob-select-btn ${workType === w ? 'selected' : ''}`} onClick={() => setWorkType(w)}>{w}</button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Step 3 – Medical history */}
          {step === 3 && (
            <>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Medical history</h2>
              <p style={{ color: 'var(--charcoal-light)', marginBottom: 28, fontSize: 14 }}>So Pulse can flag important health warnings and avoid conflicting advice</p>
              <div className="form-group">
                <label className="form-label">Persisting medical conditions (if any)</label>
                <textarea className="form-input" style={{ resize: 'vertical', minHeight: 90 }} placeholder="e.g. Type 2 diabetes, hypertension, asthma... or leave blank if none" value={conditions} onChange={e => setConditions(e.target.value)}/>
              </div>
              <div className="form-group">
                <label className="form-label">Current medications (if any)</label>
                <textarea className="form-input" style={{ resize: 'vertical', minHeight: 90 }} placeholder="e.g. Metformin 500mg daily, Aspirin 75mg... or leave blank if none" value={medications} onChange={e => setMedications(e.target.value)}/>
              </div>
            </>
          )}

          {/* Step 4 – Sleep & hydration */}
          {step === 4 && (
            <>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Sleep & hydration goals</h2>
              <p style={{ color: 'var(--charcoal-light)', marginBottom: 28, fontSize: 14 }}>We'll use these to track your daily habits</p>
              <div className="form-group">
                <label className="form-label">Daily sleep goal (hours)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {['6', '7', '8', '9'].map(h => (
                    <button key={h} className={`ob-select-btn ${sleepGoal === h ? 'selected' : ''}`} onClick={() => setSleepGoal(h)}>{h} hours</button>
                  ))}
                </div>
              </div>
              <div className="form-group" style={{ marginTop: 16 }}>
                <label className="form-label">Daily water goal (ml)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {[['1500', '1.5L'], ['2000', '2L'], ['2500', '2.5L'], ['3000', '3L']].map(([v, l]) => (
                    <button key={v} className={`ob-select-btn ${waterGoal === v ? 'selected' : ''}`} onClick={() => setWaterGoal(v)}>{l}</button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Step 5 – Goals */}
          {step === 5 && (
            <>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>What are your health goals?</h2>
              <p style={{ color: 'var(--charcoal-light)', marginBottom: 28, fontSize: 14 }}>Select all that apply — you can always change these later</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {goalsOptions.map(([icon, label]) => {
                  const key = `${icon} ${label}`
                  return (
                    <button key={key} className={`ob-select-btn ${goals.includes(key) ? 'selected' : ''}`} onClick={() => toggleGoal(key)}>{icon} {label}</button>
                  )
                })}
              </div>
              <div style={{ background: 'var(--orange-light)', borderRadius: 8, padding: 14, marginTop: 20, fontSize: 13, color: 'var(--charcoal)' }}>
                <strong>🎉 Almost done!</strong> Pulse will use these to personalise your dashboard, workouts, meal plans, and more.
              </div>
            </>
          )}

          {/* Nav */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32, alignItems: 'center' }}>
            {step > 1
              ? <button className="btn btn-ghost" onClick={() => setStep(s => s - 1)}>← Back</button>
              : <div />
            }
            <span style={{ fontSize: 13, color: 'var(--charcoal-xlight)' }}>Step {step} of {STEPS}</span>
            {step < STEPS
              ? <button className="btn btn-orange" onClick={() => setStep(s => s + 1)}>Continue →</button>
              : <button className="btn btn-primary" onClick={handleFinish} disabled={saving}>{saving ? 'Saving…' : 'Enter Pulse →'}</button>
            }
          </div>
        </div>
      </div>
    </div>
  )
}
