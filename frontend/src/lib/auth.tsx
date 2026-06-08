'use client'
import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import Cookies from 'js-cookie'

interface AuthUser { id: string; email: string; firstName: string; lastName: string }
interface AuthCtx {
  user: AuthUser | null
  token: string | null
  login: (accessToken: string, refreshToken: string, user: AuthUser) => void
  logout: () => void
  isLoading: boolean
}

const AuthContext = createContext<AuthCtx>({
  user: null, token: null,
  login: () => {}, logout: () => {}, isLoading: true,
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const storedToken = Cookies.get('access_token')
    const storedUser  = Cookies.get('user')
    if (storedToken && storedUser) {
      try {
        setToken(storedToken)
        setUser(JSON.parse(storedUser))
      } catch {}
    }
    setIsLoading(false)
  }, [])

  const login = (accessToken: string, refreshToken: string, u: AuthUser) => {
    Cookies.set('access_token',  accessToken,  { expires: 1/96 }) // 15 min
    Cookies.set('refresh_token', refreshToken, { expires: 7 })
    Cookies.set('user', JSON.stringify(u),     { expires: 7 })
    setToken(accessToken)
    setUser(u)
  }

  const logout = () => {
    Cookies.remove('access_token')
    Cookies.remove('refresh_token')
    Cookies.remove('user')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
