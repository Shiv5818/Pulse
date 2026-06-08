'use client'
import Link from 'next/link'

const PulseLogo = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
      <circle cx="18" cy="18" r="18" fill="#F0F3F6"/>
      <path d="M6 18 Q10 8 14 18 Q18 28 22 18 Q26 8 30 18" stroke="#F97316" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
    </svg>
    <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, fontWeight: 700, color: 'var(--charcoal)', letterSpacing: -0.5 }}>Pulse</span>
  </div>
)

export default function LandingPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#FAFBFD' }}>
      {/* Nav */}
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 60px', background: 'var(--white)', borderBottom: '1px solid var(--border)' }}>
        <PulseLogo />
        <div style={{ display: 'flex', gap: 32 }}>
          {['Features', 'How it works', 'Pricing', 'About'].map(l => (
            <a key={l} href="#" style={{ color: 'var(--charcoal-light)', textDecoration: 'none', fontSize: 14, fontWeight: 500 }}>{l}</a>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <Link href="/auth" className="btn btn-ghost">Sign in</Link>
          <Link href="/auth?tab=signup" className="btn btn-primary">Get started</Link>
        </div>
      </nav>

      {/* Hero */}
      <div style={{ padding: '100px 60px 80px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 80, alignItems: 'center', maxWidth: 1300, margin: '0 auto', width: '100%' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'var(--orange-light)', color: 'var(--orange)', padding: '6px 14px', borderRadius: 99, fontSize: 12, fontWeight: 600, marginBottom: 24 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--orange)', animation: 'pulse-dot 2s infinite', display: 'inline-block' }}/>
            AI-powered health companion
          </div>
          <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 52, fontWeight: 700, lineHeight: 1.15, color: 'var(--charcoal)', marginBottom: 20 }}>
            Your health,<br/><em style={{ fontStyle: 'normal', color: 'var(--orange)' }}>understood</em><br/>completely.
          </h1>
          <p style={{ fontSize: 17, color: 'var(--charcoal-light)', lineHeight: 1.8, marginBottom: 36, maxWidth: 480 }}>
            Pulse combines AI-powered insights across fitness, nutrition, skin health, and mental wellness — giving you a complete picture of your well-being in one place.
          </p>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <Link href="/auth?tab=signup" className="btn btn-orange btn-lg">Start for free →</Link>
            <button className="btn btn-ghost btn-lg">See a demo</button>
          </div>
        </div>

        {/* Hero visual */}
        <div style={{ position: 'relative' }}>
          <div className="card" style={{ padding: 24, boxShadow: 'var(--shadow-lg)', marginBottom: 16 }}>
            <div className="card-label">Today's Health Score</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: 'Playfair Display, serif', fontSize: 52, fontWeight: 700, color: 'var(--orange)', lineHeight: 1 }}>84</div>
                <div style={{ fontSize: 12, color: 'var(--charcoal-xlight)' }}>out of 100</div>
              </div>
              <div style={{ flex: 1 }}>
                {[['Fitness', '78%', 78, 'var(--orange)'], ['Nutrition', '91%', 91, 'var(--green)'], ['Mental', '82%', 82, 'var(--blue)']].map(([label, val, w, color]) => (
                  <div key={label as string} style={{ marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span>{label}</span><span style={{ fontWeight: 700 }}>{val}</span>
                    </div>
                    <div className="prog-bar"><div className="prog-fill" style={{ width: `${w}%`, background: color as string }} /></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="reminder-scroll">
              {[['var(--blue)', 'Drink water'], ['var(--green)', 'Log lunch'], ['var(--magenta)', 'Skincare PM']].map(([color, label]) => (
                <div key={label} className="reminder-chip">
                  <span className="chip-dot" style={{ background: color }} />{label}
                </div>
              ))}
            </div>
          </div>
          {/* Floating cards */}
          <div style={{ background: 'var(--white)', borderRadius: 12, padding: '16px 20px', boxShadow: 'var(--shadow)', display: 'flex', alignItems: 'center', gap: 14, position: 'absolute', bottom: -20, right: -20, animation: 'float1 4s ease-in-out infinite' }}>
            <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--green-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🥗</div>
            <div><div style={{ fontSize: 13, fontWeight: 600 }}>1,824 kcal today</div><div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>76% of goal</div></div>
          </div>
          <div style={{ background: 'var(--white)', borderRadius: 12, padding: '16px 20px', boxShadow: 'var(--shadow)', display: 'flex', alignItems: 'center', gap: 14, position: 'absolute', top: 20, right: -30, animation: 'float2 5s ease-in-out infinite' }}>
            <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--blue-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>😴</div>
            <div><div style={{ fontSize: 13, fontWeight: 600 }}>7.5h sleep</div><div style={{ fontSize: 11, color: 'var(--charcoal-xlight)' }}>Quality: 4/5</div></div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div style={{ padding: '80px 60px', background: 'var(--white)', width: '100%' }}>
        <div style={{ maxWidth: 1300, margin: '0 auto' }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--orange)', marginBottom: 12 }}>Everything in one place</div>
          <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 36, fontWeight: 700, color: 'var(--charcoal)', marginBottom: 16 }}>One platform.<br/>Every dimension of health.</h2>
          <p style={{ fontSize: 16, color: 'var(--charcoal-light)', maxWidth: 560, lineHeight: 1.8 }}>Pulse brings together all the data that matters — and connects the dots automatically.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginTop: 48 }}>
            {[
              ['💪', 'var(--orange-light)', 'var(--orange)', 'Fitness Intelligence', 'Personalized workout plans based on your BMI, goals, and stamina. Visual YouTube guides. Calendar-synced routines.'],
              ['🥗', 'var(--green-light)',  'var(--green)',  'Smart Nutrition',      'Track calories, macros, and cholesterol. Meal suggestions tied to your goals. Connects with Fitbit data automatically.'],
              ['✨', 'var(--magenta-light)','var(--magenta)','DermaCare AI',          'Upload skin photos for AI analysis. Personalized routines. Track weekly skin improvements with visual progress.'],
              ['🧠', 'var(--blue-light)',   'var(--blue)',   'Mental Wellness',       'Sleep cycle monitoring, burnout detection, guided breathing exercises, and AI-powered lifestyle suggestions.'],
              ['🔗', 'var(--yellow-light)', 'var(--yellow)', 'Unified Ecosystem',     'All health dimensions talk to each other. Fitness data flows into nutrition. Goals connect across every module.'],
              ['🤖', 'var(--bg)',           'var(--charcoal)','AI Health Coach',      'Live AI chatbot on every page — powered by Claude. Ask anything, get personalized answers 24/7.'],
            ].map(([icon, bg, color, title, desc]) => (
              <div key={title} style={{ background: 'var(--bg)', borderRadius: 16, padding: 28, border: '1px solid var(--border)', transition: 'all 0.3s', cursor: 'default' }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-4px)'; (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-lg)'; (e.currentTarget as HTMLElement).style.background = 'var(--white)' }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = ''; (e.currentTarget as HTMLElement).style.boxShadow = ''; (e.currentTarget as HTMLElement).style.background = 'var(--bg)' }}>
                <div style={{ width: 48, height: 48, borderRadius: 8, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, marginBottom: 16 }}>{icon}</div>
                <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{title}</h3>
                <p style={{ fontSize: 13, color: 'var(--charcoal-light)', lineHeight: 1.7 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ padding: 60, background: 'var(--charcoal)', width: '100%' }}>
        <div style={{ maxWidth: 1300, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 40, textAlign: 'center' }}>
          {[['50K+', 'Active users'], ['4.9★', 'Average rating'], ['6', 'Health dimensions'], ['24/7', 'AI assistance']].map(([num, label]) => (
            <div key={label}>
              <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 40, fontWeight: 700, color: '#fff', marginBottom: 6 }}>{num}</h3>
              <p style={{ color: '#9CA3AF', fontSize: 14 }}>{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div style={{ padding: '100px 60px', textAlign: 'center', width: '100%' }}>
        <div style={{ maxWidth: 700, margin: '0 auto' }}>
          <h2 style={{ fontFamily: 'Playfair Display, serif', fontSize: 42, fontWeight: 700, marginBottom: 16 }}>Take control of your health today.</h2>
          <p style={{ fontSize: 17, color: 'var(--charcoal-light)', marginBottom: 36 }}>Join thousands who've made Pulse their daily health companion.</p>
          <Link href="/auth?tab=signup" className="btn btn-primary btn-lg">Create your free account →</Link>
        </div>
      </div>

      {/* Footer */}
      <footer style={{ padding: '40px 60px', background: 'var(--white)', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, color: 'var(--charcoal-light)' }}>
        <div>© 2025 Pulse Health Inc. All rights reserved.</div>
        <div style={{ display: 'flex', gap: 24 }}>
          {['Privacy', 'Terms', 'Contact'].map(l => (
            <a key={l} href="#" style={{ color: 'var(--charcoal-xlight)', textDecoration: 'none' }}>{l}</a>
          ))}
        </div>
      </footer>
    </div>
  )
}
