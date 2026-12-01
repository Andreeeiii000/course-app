import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './app/AppLayout'
import { RequireAuth } from './app/RequireAuth'
import { useAuth } from './hooks/useAuth'
import { AuthPage } from './pages/AuthPage'
import { TasksPage } from './pages/TasksPage'
import { TaskDetailsPage } from './pages/TaskDetailsPage'
import { NewTaskPage } from './pages/NewTaskPage'
import { EditTaskPage } from './pages/EditTaskPage'
import { NotFoundPage } from './pages/NotFoundPage'
import type { TaskDraft } from './types/task'
import { createTask, deleteTask, updateTask } from './services/tasks'
import './App.css'

export default function App() {
  // Состояние авторизации создаётся один раз и передаётся вниз.
  const auth = useAuth()
  const userId = auth.status === 'authenticated' ? auth.session.user.id : null

  // Личные задачи живут в Supabase. Список (useTasks) и карточка (useTask)
  // загружаются самими страницами: список зависит от применённых фильтров,
  // которые хранит страница списка, а карточка открывается напрямую по адресу.
  // Поэтому после записи здесь ничего перезагружать не нужно: следующая
  // страница читает данные из БД сама, а ошибка записи уходит в форму.

  // Создание: запись в БД и id новой строки.
  async function handleCreate(draft: TaskDraft): Promise<string> {
    const created = await createTask(draft)
    return created.id
  }

  return (
    <Routes>
      <Route element={<AppLayout auth={auth} />}>
        <Route index element={<Navigate to="/tasks" replace />} />

        {/* Публичный маршрут. Вошедшего пользователя уводим к списку. */}
        <Route
          path="auth"
          element={
            auth.status === 'authenticated' ? (
              <Navigate to="/tasks" replace />
            ) : auth.status === 'checking' ? (
              <p role="status">Проверяем сессию…</p>
            ) : (
              <AuthPage />
            )
          }
        />

        {/* Личные страницы: без сессии недоступны. */}
        <Route element={<RequireAuth auth={auth} />}>
          <Route path="tasks" element={<TasksPage userId={userId} />} />
          <Route
            path="tasks/new"
            element={<NewTaskPage onCreate={handleCreate} />}
          />
          <Route
            path="tasks/:id"
            element={<TaskDetailsPage userId={userId} onDelete={deleteTask} />}
          />
          <Route
            path="tasks/:id/edit"
            element={<EditTaskPage userId={userId} onUpdate={updateTask} />}
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
