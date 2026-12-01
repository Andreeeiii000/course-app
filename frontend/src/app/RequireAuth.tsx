// Испорт React-Route. Если пользователь не вошёл, перенаправляем его на авторизацию.
import { Navigate, Outlet, useLocation } from 'react-router'
import type { AuthState } from '../hooks/useAuth'

export function RequireAuth({ auth }: { auth: AuthState }) {
  const location = useLocation()

  if (auth.status === 'checking') {
    return <p role="status">Проверяем сессию…</p>
  }
  if (auth.status === 'guest') {
    return <Navigate to="/auth" replace
      state={{ from: location.pathname }} />
  }
  return <Outlet />
}





















// Получаем состояние авторизации и текущий адрес страницы.







// Пока сессия проверяется, личная страница не отображается.