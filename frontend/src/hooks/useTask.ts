import { useCallback, useEffect, useState } from 'react'
import type { Task } from '../types/task'
import { getTask } from '../services/tasks'

// Состояние загрузки одной задачи (карточка и редактирование). notFound — и
// «такой строки нет», и «строку скрывает RLS»: интерфейс их не различает.
export type TaskState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'notFound' }
  | { status: 'success'; task: Task }

type Settled = Exclude<TaskState, { status: 'loading' }>

// Результат хранится вместе с id пользователя и задачи: ответ на запрос другой
// задачи или другого аккаунта не может быть показан как текущий.
type Result = { userId: string; id: string; state: Settled }

// Читает задачу по id отдельным запросом, а не ищет её в списке: прямой адрес
// /tasks/:id должен работать независимо от фильтров списка.
export function useTask(userId: string | null, id: string | undefined) {
  const [result, setResult] = useState<Result | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (userId === null || id === undefined) return
    const controller = new AbortController()
    let active = true

    getTask(id, controller.signal).then(
      (task) => {
        if (!active) return
        setResult({
          userId,
          id,
          state: task === null ? { status: 'notFound' } : { status: 'success', task },
        })
      },
      (error: unknown) => {
        if (!active) return
        const message = error instanceof Error
          ? error.message : 'Не удалось загрузить задачу.'
        setResult({ userId, id, state: { status: 'error', message } })
      },
    )

    return () => {
      active = false
      controller.abort()
    }
  }, [userId, id, attempt])

  // «Повторить» после ошибки: снова loading, затем новый запрос.
  const reload = useCallback(() => {
    setResult(null)
    setAttempt((current) => current + 1)
  }, [])

  let state: TaskState = { status: 'loading' }
  if (id === undefined) {
    state = { status: 'notFound' }
  } else if (userId !== null && result !== null &&
             result.userId === userId && result.id === id) {
    state = result.state
  }

  return { state, reload }
}
