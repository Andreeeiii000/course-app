import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

// Состояния интерфейса: сессия проверяется, пользователь не Вошёл,
export type AuthState =
  | { status: 'checking' }
  | { status: 'guest' }
  | { status: 'authenticated'; session: Session }

function fromSession(session: Session | null): AuthState {
  return session
    ? { status: 'authenticated', session }
    : { status: 'guest' }
}

export function useAuth(): AuthState {
  // Если Supabase From Приоразует сессию из сост: не Вошёл ил гость
  const [auth, setAuth] = useState<AuthState>(() =>
    supabase ? { status: 'checking' } : { status: 'guest' }
  )

  useEffect(() => {
    const client = supabase
    if (!client) return

    let active = true

    // Callback синхронный: Созд. состояние авторизации.
    const { data: { subscription } } = client.auth
      .onAuthStateChange((_event, session) => {
        if (active) setAuth(fromSession(session))
      })

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return
      setAuth((current) => current.status === 'checking'
        ? (error ? { status: 'guest' } : fromSession(data.session))
        : current)
    }).catch(() => {
      // Непредвиденный сбой: Если Supabase настроен, начинаем проверку сессии. 
      // Если нет — сразу показываем гостевое состояние.
      if (!active) return
      setAuth((current) =>
        current.status === 'checking' ? { status: 'guest' } : current)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  return auth
}
