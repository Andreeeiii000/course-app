import type { ReactNode } from 'react'
import type { Task } from '../types/task'
import type { TasksState } from '../hooks/useTasks'

type TasksGateProps = {
  state: TasksState
  onRetry: () => void
  // stale = true: показан список предыдущего запроса, новый ещё выполняется.
  children: (tasks: Task[], stale: boolean) => ReactNode
}

// Общая обработка загрузки личного списка: ожидание, ошибка с повтором или
// готовые данные. Пока идёт повторный запрос, прежний непустой список остаётся
// на экране (страница показывает его приглушённым); пустой результат до конца
// загрузки не показывается, чтобы не выдать «ничего не найдено» раньше времени.
export function TasksGate({ state, onRetry, children }: TasksGateProps) {
  if (state.status === 'loading') {
    if (state.previous === null || state.previous.length === 0) {
      return <p role="status">Загружаем задачи…</p>
    }
    return <>{children(state.previous, true)}</>
  }
  if (state.status === 'error') {
    return (
      <div className="form-note form-note-error">
        <p role="alert">{state.message}</p>
        <button type="button" onClick={onRetry}>
          Повторить
        </button>
      </div>
    )
  }
  return <>{children(state.tasks, false)}</>
}
