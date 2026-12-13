import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/api'
import { getTaskSummary } from '../services/summary'
import type { SummaryPeriod, TaskSummary } from '../services/summary'

// Состояния сводки. Загрузка начинается сразу при открытии страницы и при
// каждом новом запросе; «нули» — это результат расчёта, а не отсутствие данных.
// unauthorized — токен отклонён (401): интерфейс предлагает войти заново.
export type SummaryState =
  | { status: 'pending' }
  | { status: 'success'; data: TaskSummary }
  | { status: 'error'; message: string; unauthorized: boolean }

// Каждый новый запрос — новый объект: так «Рассчитать» с тем же периодом тоже
// повторяет загрузку, а ответ прежнего запроса не принимается за текущий.
type Request = { period: SummaryPeriod }
type Outcome = { request: Request; state: SummaryState }

export function useTaskSummary(accessToken: string, initialPeriod: SummaryPeriod) {
  const [request, setRequest] = useState<Request>(() => ({ period: initialPeriod }))
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  // Актуальный токен из Session без повторного запроса при его обновлении:
  // refresh меняет токен, но не данные сводки.
  const tokenRef = useRef(accessToken)
  useEffect(() => {
    tokenRef.current = accessToken
  }, [accessToken])

  // Состояние записывается в колбэках Promise. При новом запросе и при уходе
  // со страницы прежний запрос отменяется, а его ответ отбрасывается.
  useEffect(() => {
    const controller = new AbortController()
    getTaskSummary(request.period, tokenRef.current, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return
        setOutcome({ request, state: { status: 'success', data } })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        setOutcome({
          request,
          state: {
            status: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Не удалось получить сводку.',
            unauthorized: error instanceof ApiError && error.status === 401,
          },
        })
      },
    )
    return () => controller.abort()
  }, [request])

  const calculate = useCallback((period: SummaryPeriod) => {
    setRequest({ period })
  }, [])

  const state: SummaryState =
    outcome !== null && outcome.request === request
      ? outcome.state
      : { status: 'pending' }

  return { state, period: request.period, calculate }
}
