import { useCallback, useEffect, useRef, useState } from 'react'
import type { Task } from '../types/task'
import { getTaskSummary } from '../services/summary'
import type { TaskSummary } from '../services/summary'

// Четыре состояния сводки. «Ещё не рассчитывали» (idle) — отдельное состояние,
// а не нули: нули — это тоже результат расчёта (для пустого набора).
//
// source — список, по которому получены числа. Если список позже изменился
// (другие фильтры, обновление после CRUD), сравнение ссылок показывает, что
// числа относятся к прежним данным: экран помечает их устаревшими.
export type SummaryState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'success'; data: TaskSummary; source: Task[] }
  | { status: 'error'; message: string }

export function useTaskSummary(tasks: Task[]) {
  const [state, setState] = useState<SummaryState>({ status: 'idle' })
  // Номер последнего запроса: ответ устаревшего запроса игнорируется.
  const requestId = useRef(0)
  const controller = useRef<AbortController | null>(null)

  // При уходе со страницы запрос отменяется, а его ответ отбрасывается.
  useEffect(() => {
    return () => {
      requestId.current += 1
      controller.current?.abort()
    }
  }, [])

  const calculate = useCallback(() => {
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    const id = ++requestId.current

    setState({ status: 'pending' })
    getTaskSummary(tasks, abort.signal).then(
      (data) => {
        if (id !== requestId.current) return
        setState({ status: 'success', data, source: tasks })
      },
      (error: unknown) => {
        if (id !== requestId.current) return
        setState({
          status: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Не удалось рассчитать сводку.',
        })
      },
    )
  }, [tasks])

  return { state, calculate }
}
