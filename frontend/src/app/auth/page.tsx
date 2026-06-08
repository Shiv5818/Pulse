'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:80'

function AuthForm() {
  const router = useRouter()
  const params = useSearchParams()
  const { login } = useAuth()
  const [tab, setTab] = useState(params.get('tab') === 'signup' ? 'signup' : 'login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPass, setRegPass] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const res = await api.auth.login({ email, password })
      login(res.access_token, res.refresh_token, { id: res.user.id, email: res.user.email, firstName: res.user.first_name || '', lastName: res.user.last_name || '' })
      router.push('/dashboard')
    } catch (err) { setError(err.message || 'Login failed') }
    finally { setLoading(false) }
  }

  const handleRegister = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const res = await api.auth.register({ first_name: firstName, last_name: lastName, email: regEmail, password: regPass })
      login(res.access_token, res.refresh_token, { id: res.user.id, email: res.user.email, firstName, lastName })
      await fetch(`${API_BASE}/internal/profiles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auth_user_id: res.user.id, first_name: firstName, last_name: lastName })
      }).catch(() => {})
      router.push('/onboarding')
    } catch (err) { setError(err.message || 'Registration failed') }
    finally { setLoading(false) }
  }

  return (
    <div style={{display:'flex',width:'100%',minHeight:'100vh'}}>
      <div style={{flex:1,background:'linear-gradient(135deg,#3A3A3A 0%,#1a1a2e 100%)',display:'flex',alignItems:'center',justifyContent:'center',padding:60}}>
        <div style={{maxWidth:440}}>
          <div style={{fontFamily:'Playfair Display,serif',fontSize:42,fontWeight:700,color:'#fff',marginBottom:20,lineHeight:1.2}}>Your health,<br/>reimagined<br/>with AI.</div>
          <p style={{color:'rgba(255,255,255,0.6)',fontSize:16,lineHeight:1.8}}>Pulse brings together every dimension of your health into one intelligent experience.</p>
        </div>
      </div>
      <div style={{width:480,background:'var(--bg)',display:'flex',alignItems:'center',justifyContent:'center',padding:40}}>
        <div style={{width:'100%',maxWidth:400}}>
          <div style={{background:'var(--white)',borderRadius:16,padding:40,boxShadow:'var(--shadow-lg)',border:'1px solid var(--border)'}}>
            <div style={{display:'flex',background:'var(--bg)',borderRadius:8,padding:4,marginBottom:32}}>
              <button onClick={()=>{setTab('login');setError('')}} style={{flex:1,padding:'9px',borderRadius:6,cursor:'pointer',fontWeight:600,fontSize:14,border:'none',background:tab==='login'?'var(--white)':'transparent',color:tab==='login'?'var(--charcoal)':'var(--charcoal-light)'}}>Sign in</button>
              <button onClick={()=>{setTab('signup');setError('')}} style={{flex:1,padding:'9px',borderRadius:6,cursor:'pointer',fontWeight:600,fontSize:14,border:'none',background:tab==='signup'?'var(--white)':'transparent',color:tab==='signup'?'var(--charcoal)':'var(--charcoal-light)'}}>Create account</button>
            </div>
            {error && <div style={{background:'#FEE2E2',borderRadius:8,padding:'10px 14px',marginBottom:16,fontSize:13,color:'#DC2626'}}>{error}</div>}
            {tab==='login' ? (
              <form onSubmit={handleLogin}>
                <div className="form-group"><label className="form-label">Email</label><input type="email" className="form-input" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} required/></div>
                <div className="form-group"><label className="form-label">Password</label><input type="password" className="form-input" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} required/></div>
                <button type="submit" className="btn btn-primary w-full" style={{marginTop:8}} disabled={loading}>{loading?'Signing in...':'Sign in to Pulse'}</button>
              </form>
            ) : (
              <form onSubmit={handleRegister}>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:16}}>
                  <div className="form-group" style={{marginBottom:0}}><label className="form-label">First name</label><input type="text" className="form-input" placeholder="Alex" value={firstName} onChange={e=>setFirstName(e.target.value)} required/></div>
                  <div className="form-group" style={{marginBottom:0}}><label className="form-label">Last name</label><input type="text" className="form-input" placeholder="Smith" value={lastName} onChange={e=>setLastName(e.target.value)} required/></div>
                </div>
                <div className="form-group"><label className="form-label">Email</label><input type="email" className="form-input" placeholder="you@example.com" value={regEmail} onChange={e=>setRegEmail(e.target.value)} required/></div>
                <div className="form-group"><label className="form-label">Password</label><input type="password" className="form-input" placeholder="Min. 8 characters" minLength={8} value={regPass} onChange={e=>setRegPass(e.target.value)} required/></div>
                <button type="submit" className="btn btn-orange w-full" disabled={loading}>{loading?'Creating account...':'Create my account'}</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:'100vh'}}>Loading...</div>}>
      <AuthForm />
    </Suspense>
  )
}
