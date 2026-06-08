'use client'
import { useState, useRef, useEffect } from 'react'
import { api } from '@/lib/api'

interface Msg { role: 'user' | 'ai' | 'loading'; text: string }

interface Props {
  module: 'nutrition' | 'fitness' | 'dermacare' | 'mental'
  token: string
  title: string
  welcomeMsg: string
  accentColor?: string
  context?: Record<string, any>
}

export default function ChatBot({ module, token, title, welcomeMsg, accentColor = 'var(--orange)', context }: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'ai', text: welcomeMsg }])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs])

  const send = async () => {
    const msg = input.trim()
    if (!msg || sending) return
    setInput('')
    setSending(true)
    setMsgs(prev => [...prev, { role: 'user', text: msg }, { role: 'loading', text: 'Thinking…' }])
    try {
      const res = await api.ai.chat(token, { module, message: msg, context })
      setMsgs(prev => [...prev.slice(0, -1), { role: 'ai', text: res.message }])
    } catch {
      setMsgs(prev => [...prev.slice(0, -1), { role: 'ai', text: "Sorry, I'm having trouble connecting. Please try again." }])
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="chatbot-panel">
      <div className="chat-header">
        <div className="chat-avatar" style={{ background: accentColor === 'var(--orange)' ? 'var(--orange-light)' : 'var(--blue-light)', color: accentColor }}>P</div>
        <div>
          <h4 style={{ fontSize: 14, fontWeight: 600 }}>{title}</h4>
          <p style={{ fontSize: 12, color: 'var(--green)' }}>● Online</p>
        </div>
      </div>
      <div className="chat-messages">
        {msgs.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>{m.text}</div>
        ))}
        <div ref={bottomRef}/>
      </div>
      <div className="chat-input-wrap">
        <input
          className="chat-input"
          placeholder={`Ask about ${module}…`}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
        />
        <button className="chat-send" onClick={send}>
          <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" width="16" height="16">
            <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>
    </div>
  )
}
