import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { sessionExpiredMessage } from '../services/api'

// Показывается при ответе 401 от Node API. Текст не содержит токен и не
// различает причины (истёк, отозван, пользователь удалён). Пока уведомление
// на экране, введённые в форму значения остаются на месте. Кнопка завершает
// локальную сессию: RequireAuth сам перенаправит на страницу входа.
export function SessionExpiredNotice() {
  const [pending, setPending] = useState(false)

  async function handleSignIn() {
    if (pending) return
    setPending(true)
    try {
      await supabase?.auth.signOut({ scope: 'local' })
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="form-note form-note-error">
      <p role="alert">{sessionExpiredMessage}</p>
      <button type="button" onClick={handleSignIn} disabled={pending}>
        {pending ? 'Выходим…' : 'Войти заново'}
      </button>
    </div>
  )
}
