import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Task } from '../types/task'
import type { TaskState } from '../hooks/useTask'

type SingleTaskGateProps = {
  state: TaskState
  onRetry: () => void
  children: (task: Task) => ReactNode
}

// Состояния одной задачи для карточки и редактирования: загрузка, ошибка с
// повтором, «не найдена» или данные. Ошибка загрузки и «не найдена» —
// разные состояния: при сбое сети задача не объявляется отсутствующей.
export function SingleTaskGate({ state, onRetry, children }: SingleTaskGateProps) {
  if (state.status === 'loading') {
    return <p role="status">Загружаем задачу…</p>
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
  if (state.status === 'notFound') {
    // Один и тот же ответ для отсутствующей и для недоступной задачи:
    // интерфейс не раскрывает, существует ли чужой id.
    return (
      <section>
        <h1>Задача не найдена</h1>
        <p>Задачи с таким идентификатором нет в вашем списке.</p>
        <Link to="/tasks">К списку задач</Link>
      </section>
    )
  }
  return <>{children(state.task)}</>
}
