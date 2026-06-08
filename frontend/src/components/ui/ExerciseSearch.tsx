'use client'
import { useState, useEffect, useRef } from 'react'

const RAPIDAPI_KEY = process.env.NEXT_PUBLIC_RAPIDAPI_KEY || ''
const RAPIDAPI_HOST = 'exercisedb.p.rapidapi.com'
const BASE_URL = 'https://exercisedb.p.rapidapi.com'

const BODY_PARTS = ['all', 'back', 'cardio', 'chest', 'lower arms', 'lower legs', 'neck', 'shoulders', 'upper arms', 'upper legs', 'waist']

interface Exercise {
  id: string
  name: string
  bodyPart: string
  equipment: string
  target: string
  secondaryMuscles: string[]
  instructions: string[]
  gifUrl: string
}

interface Props {
  token: string
  onAddExercise?: (exercise: any) => void
}

export default function ExerciseSearch({ token, onAddExercise }: Props) {
  const [query, setQuery] = useState('')
  const [bodyPart, setBodyPart] = useState('all')
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<Exercise | null>(null)
  const [page, setPage] = useState(0)
  const [sets, setSets] = useState('3')
  const [reps, setReps] = useState('10')
  const [weight, setWeight] = useState('')
  const [duration, setDuration] = useState('30')
  const [calories, setCalories] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const LIMIT = 12

  const search = async (q: string, part: string, offset = 0) => {
    setLoading(true)
    try {
      let url = ''
      if (q.trim().length > 1) {
        url = `${BASE_URL}/exercises/name/${encodeURIComponent(q.trim())}?limit=${LIMIT}&offset=${offset}`
      } else if (part !== 'all') {
        url = `${BASE_URL}/exercises/bodyPart/${encodeURIComponent(part)}?limit=${LIMIT}&offset=${offset}`
      } else {
        url = `${BASE_URL}/exercises?limit=${LIMIT}&offset=${offset}`
      }
      const res = await fetch(url, {
        headers: {
          'X-RapidAPI-Key': RAPIDAPI_KEY,
          'X-RapidAPI-Host': RAPIDAPI_HOST,
        }
      })
      const data = await res.json()
      setExercises(Array.isArray(data) ? data : [])
    } catch {
      setExercises([])
    }
    setLoading(false)
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setPage(0)
      search(query, bodyPart, 0)
    }, 400)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query, bodyPart])

  const handleAddToWorkout = () => {
    if (!selected) return
    const isCardio = selected.bodyPart === 'cardio'
    const estCalories = isCardio
      ? calories ? parseInt(calories) : Math.round(parseInt(duration || '30') * 7)
      : Math.round(parseInt(sets || '3') * parseInt(reps || '10') * 0.5)
    const dur = isCardio
      ? parseInt(duration || '30')
      : Math.round(parseInt(sets || '3') * parseInt(reps || '10') * 0.4)
    const notes = isCardio
      ? `${duration}min cardio`
      : `${sets} sets x ${reps} reps${weight ? ` @ ${weight}kg` : ''}`
    onAddExercise?.({ ...selected, duration_min: dur, calories_burned: estCalories, notes })
    setSelected(null)
    setSets('3'); setReps('10'); setWeight(''); setDuration('30'); setCalories('')
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <input
          type="text"
          className="form-input"
          style={{ flex: 1, minWidth: 200 }}
          placeholder="Search exercises... (e.g. push up, squat)"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <select
          className="form-input"
          style={{ width: 160 }}
          value={bodyPart}
          onChange={e => setBodyPart(e.target.value)}
        >
          {BODY_PARTS.map(p => (
            <option key={p} value={p}>{p === 'all' ? 'All body parts' : p.charAt(0).toUpperCase() + p.slice(1)}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--charcoal-xlight)' }}>Searching exercises...</div>
      ) : exercises.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--charcoal-xlight)' }}>No exercises found. Try a different search.</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 16 }}>
            {exercises.map(ex => (
              <div key={ex.id} onClick={() => { setSelected(ex); setSets('3'); setReps('10'); setWeight(''); setDuration('30'); setCalories('') }}
                style={{ background: 'var(--white)', borderRadius: 12, border: '1px solid var(--border)', overflow: 'hidden', cursor: 'pointer', transition: 'all 0.2s', boxShadow: 'var(--shadow)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-lg)' }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = ''; (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow)' }}
              >
                <div style={{ height: 160, background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  <img src={ex.gifUrl} alt={ex.name} style={{ height: '100%', objectFit: 'cover' }} loading="lazy"/>
                </div>
                <div style={{ padding: '12px 14px' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, textTransform: 'capitalize', lineHeight: 1.3 }}>{ex.name}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="badge badge-orange" style={{ fontSize: 10 }}>{ex.bodyPart}</span>
                    <span className="badge badge-blue" style={{ fontSize: 10 }}>{ex.target}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <button className="btn btn-ghost" style={{ padding: '6px 16px', fontSize: 13 }}
              disabled={page === 0}
              onClick={() => { const newPage = page - 1; setPage(newPage); search(query, bodyPart, newPage * LIMIT) }}>
              Previous
            </button>
            <span style={{ padding: '6px 12px', fontSize: 13, color: 'var(--charcoal-xlight)' }}>Page {page + 1}</span>
            <button className="btn btn-ghost" style={{ padding: '6px 16px', fontSize: 13 }}
              disabled={exercises.length < LIMIT}
              onClick={() => { const newPage = page + 1; setPage(newPage); search(query, bodyPart, newPage * LIMIT) }}>
              Next
            </button>
          </div>
        </>
      )}

      {selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }}
          onClick={e => { if (e.target === e.currentTarget) setSelected(null) }}>
          <div style={{ background: 'var(--white)', borderRadius: 20, width: '100%', maxWidth: 680, maxHeight: '90vh', overflowY: 'auto', boxShadow: 'var(--shadow-lg)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid var(--border-light)' }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, textTransform: 'capitalize' }}>{selected.name}</h2>
              <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: 'var(--charcoal-light)' }}>x</button>
            </div>

            <div style={{ padding: 24 }}>
              <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20, minHeight: 250 }}>
                <img src={selected.gifUrl} alt={selected.name} style={{ maxHeight: 280, borderRadius: 8 }}/>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                <span className="badge badge-orange">Body Part: {selected.bodyPart}</span>
                <span className="badge badge-blue">Target: {selected.target}</span>
                <span className="badge badge-gray">Equipment: {selected.equipment}</span>
                {selected.secondaryMuscles?.slice(0, 2).map(m => (
                  <span key={m} className="badge badge-magenta" style={{ fontSize: 10 }}>{m}</span>
                ))}
              </div>

              {selected.instructions?.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--charcoal-xlight)' }}>Instructions</h3>
                  {selected.instructions.map((step, i) => (
                    <div key={i} style={{ display: 'flex', gap: 12, marginBottom: 10 }}>
                      <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--orange)', color: '#fff', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</div>
                      <p style={{ fontSize: 13, color: 'var(--charcoal)', lineHeight: 1.6, flex: 1 }}>{step}</p>
                    </div>
                  ))}
                </div>
              )}

              {selected.secondaryMuscles?.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--charcoal-xlight)' }}>Secondary Muscles</h3>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {selected.secondaryMuscles.map(m => (
                      <span key={m} className="badge badge-gray">{m}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Add to workout form */}
              <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 16, marginTop: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12, color: 'var(--charcoal-light)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {selected.bodyPart === 'cardio' ? 'Cardio Details' : 'Set Details'}
                </div>
                {selected.bodyPart === 'cardio' ? (
                  <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                    <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                      <label className="form-label">Duration (minutes)</label>
                      <input type="number" className="form-input" placeholder="30" value={duration} onChange={e => setDuration(e.target.value)}/>
                    </div>
                    <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                      <label className="form-label">Calories burned (optional)</label>
                      <input type="number" className="form-input" placeholder={`Est. ${Math.round(parseInt(duration || '30') * 7)} kcal`} value={calories} onChange={e => setCalories(e.target.value)}/>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                    <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                      <label className="form-label">Sets</label>
                      <input type="number" className="form-input" placeholder="3" value={sets} onChange={e => setSets(e.target.value)}/>
                    </div>
                    <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                      <label className="form-label">Reps</label>
                      <input type="number" className="form-input" placeholder="10" value={reps} onChange={e => setReps(e.target.value)}/>
                    </div>
                    <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                      <label className="form-label">Weight (kg)</label>
                      <input type="number" className="form-input" placeholder="Optional" value={weight} onChange={e => setWeight(e.target.value)}/>
                    </div>
                  </div>
                )}
                <button className="btn btn-orange w-full" onClick={handleAddToWorkout}>
                  + Add to Today's Workout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
