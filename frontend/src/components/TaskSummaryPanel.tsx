import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { useTaskSummary } from '../hooks/useTaskSummary'
import { defaultPeriod, validatePeriod } from '../services/summary'
import { SessionExpiredNotice } from './SessionExpiredNotice'

type TaskSummaryPanelProps = {
  // access token текущей Session: уходит только в заголовок Authorization.
  accessToken: string
}

// ЛР 9: сводку по задачам ТЕКУЩЕГО пользователя считает Node API. Панель
// отправляет только границы периода; строки сервер читает из Supabase сам.
export function TaskSummaryPanel({ accessToken }: TaskSummaryPanelProps) {
  const ids = useId()
  // Черновик дат живёт в полях ввода; к запросу применяется кнопкой.
  const [initial] = useState(defaultPeriod)
  const { state, period, calculate } = useTaskSummary(accessToken, initial)
  const [from, setFrom] = useState(initial.from)
  const [to, setTo] = useState(initial.to)
  const [periodError, setPeriodError] = useState('')
  const pending = state.status === 'pending'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const message = validatePeriod({ from, to })
    setPeriodError(message)
    if (message === '') calculate({ from, to })
  }

  return (
    <section className="summary-panel" aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`}>Сводка</h2>
      <p className="form-hint">
        Считает Node API по вашим задачам со сроком в выбранном периоде (обе
        даты включаются). Строки сервер читает из Supabase под вашей сессией.
      </p>

      <form className="summary-period" onSubmit={handleSubmit} noValidate>
        <label htmlFor={`${ids}-from`}>С</label>
        <input
          id={`${ids}-from`}
          type="date"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <label htmlFor={`${ids}-to`}>По</label>
        <input
          id={`${ids}-to`}
          type="date"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
        <button type="submit" disabled={pending}>
          {pending
            ? 'Считаем…'
            : state.status === 'error'
              ? 'Повторить расчёт'
              : 'Рассчитать'}
        </button>
      </form>

      {periodError && (
        <p role="alert" className="form-error">
          {periodError}
        </p>
      )}

      {state.status === 'pending' && (
        <p role="status">Запрашиваем сводку у API…</p>
      )}

      {state.status === 'error' &&
        (state.unauthorized ? (
          <SessionExpiredNotice />
        ) : (
          <div className="form-note form-note-error">
            <p role="alert">{state.message}</p>
          </div>
        ))}

      {state.status === 'success' && (
        <>
          <p className="form-hint">
            Период: {period.from} — {period.to}
          </p>
          <dl className="summary-values" aria-label="Результат сводки">
            <div>
              <dt>Активные</dt>
              <dd>{state.data.active}</dd>
            </div>
            <div>
              <dt>Выполнены</dt>
              <dd>{state.data.completed}</dd>
            </div>
            <div>
              <dt>Просрочены</dt>
              <dd>{state.data.overdue}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  )
}
