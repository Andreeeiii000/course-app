import { useCallback, useEffect, useRef, useState } from 'react'
import type { Task } from '../types/task'
import { getTasks } from '../services/tasks'
import type { TaskFilters } from '../services/taskFilters'

// Состояние загрузки личного списка для страницы списка. Список есть только в
// success (и в previous на время нового запроса): у гостя и во время первого
// запроса страница личных данных не видит.
//
// previous — список предыдущего успешного запроса того же пользователя. Пока
// идёт запрос с новыми фильтрами, страница может показать его приглушённым,
// не заменяя индикатором. После ошибки previous сбрасывается.
export type TasksState =
  | { status: 'loading'; previous: Task[] | null }
  | { status: 'error'; message: string }
  | { status: 'success'; tasks: Task[] }

// Данные хранятся вместе с id владельца и фильтрами, для которых они получены:
// ответ, пришедший после смены пользователя или фильтров, не может попасть на
// экран как результат другого запроса.
type Loaded = { userId: string; filters: TaskFilters; tasks: Task[] }
type Failure = { userId: string; filters: TaskFilters; message: string }

// filters — применённые фильтры (их хранит страница списка). Один объект
// фильтров служит источником истины: любое его изменение — новый запрос в БД.
export function useTasks(userId: string | null, filters: TaskFilters) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [prevUserId, setPrevUserId] = useState(userId)
  // Номер последнего запроса: устаревший ответ игнорируется.
  const requestId = useRef(0)

  // Смена пользователя или выход: прежний список и ошибка очищаются сразу,
  // во время того же рендера — старые данные не успевают попасть на экран.
  if (userId !== prevUserId) {
    setPrevUserId(userId)
    setLoaded(null)
    setFailure(null)
  }

  // Загрузка зависит от user.id и фильтров: обновление токена (новый объект
  // Session с тем же id) повторный запрос не вызывает. Для гостя запросов нет.
  // Состояние записывается в колбэках Promise, а не синхронно в эффекте.
  // Ошибку не пробрасываем, а переводим состояние в error (видно в интерфейсе,
  // есть «Повторить»). При смене фильтров или ухода со страницы запрос
  // отменяется, а его ответ, если успел прийти, отбрасывается по номеру.
  useEffect(() => {
    if (userId === null) return
    const controller = new AbortController()
    const id = ++requestId.current

    getTasks(filters, controller.signal).then(
      (tasks) => {
        if (id !== requestId.current) return
        setLoaded({ userId, filters, tasks })
        setFailure(null)
      },
      (error: unknown) => {
        if (id !== requestId.current) return
        const message = error instanceof Error
          ? error.message : 'Не удалось загрузить задачи.'
        setLoaded(null) // после ошибки прежний список не показываем
        setFailure({ userId, filters, message })
      },
    )

    return () => {
      requestId.current += 1 // ответ ушедшего запроса больше не нужен
      controller.abort()
    }
  }, [userId, filters, attempt])

  // «Повторить» после ошибки загрузки: тот же пользователь, те же фильтры.
  const reload = useCallback(() => {
    setFailure(null)
    setAttempt((current) => current + 1)
  }, [])

  let state: TasksState = { status: 'loading', previous: null }
  if (userId !== null) {
    if (
      failure !== null &&
      failure.userId === userId &&
      failure.filters === filters
    ) {
      state = { status: 'error', message: failure.message }
    } else if (loaded !== null && loaded.userId === userId) {
      state = loaded.filters === filters
        ? { status: 'success', tasks: loaded.tasks }
        : { status: 'loading', previous: loaded.tasks }
    }
  }

  return { state, reload }
}
