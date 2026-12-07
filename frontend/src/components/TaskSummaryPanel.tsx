import type { Task } from '../types/task'
import { useTaskSummary } from '../hooks/useTaskSummary'

type TaskSummaryPanelProps = {
  // Задачи текущего списка (с учётом применённых фильтров ЛР 7).
  tasks: Task[]
  // Список сейчас обновляется: на экране ещё прежние данные.
  listStale: boolean
}

export function TaskSummaryPanel({ tasks, listStale }: TaskSummaryPanelProps) {
  const { state, calculate } = useTaskSummary(tasks)
  const pending = state.status === 'pending'

  // Числа устарели, если список изменился после расчёта.
  const outdated = state.status === 'success' && state.source !== tasks

  return (
    <section className="summary-panel" aria-labelledby="summary-title">
      <h2 id="summary-title">Сводка</h2>
      <p className="form-hint">
        Считает Node API по задачам текущего списка (с учётом фильтров):
        сейчас {tasks.length}.
      </p>

      <div className="form-actions">
        <button
          type="button"
          onClick={calculate}
          disabled={pending || listStale}
        >
          {pending
            ? 'Считаем…'
            : state.status === 'error'
              ? 'Повторить расчёт'
              : 'Рассчитать'}
        </button>
      </div>

      {state.status === 'idle' && (
        <p role="status">Сводка ещё не рассчитана.</p>
      )}

      {state.status === 'pending' && (
        <p role="status">Отправляем задачи в API и ждём расчёт…</p>
      )}

      {state.status === 'error' && (
        <div className="form-note form-note-error">
          <p role="alert">{state.message}</p>
        </div>
      )}

      {state.status === 'success' && (
        <>
          {outdated && (
            <p role="status" className="form-note">
              Список изменился после расчёта, числа устарели. Нажмите
              «Рассчитать», чтобы обновить.
            </p>
          )}
          <dl
            className={outdated ? 'summary-values is-stale' : 'summary-values'}
            aria-label="Результат сводки"
          >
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
