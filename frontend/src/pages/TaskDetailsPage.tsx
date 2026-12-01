import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { SingleTaskGate } from '../components/SingleTaskGate'
import { useTask } from '../hooks/useTask'
import { priorityLabels, statusLabels } from '../types/task'

type TaskDetailsPageProps = {
  userId: string | null
  onDelete: (id: string) => Promise<void>
}

export function TaskDetailsPage({ userId, onDelete }: TaskDetailsPageProps) {
  const { id } = useParams()
  const navigate = useNavigate() // хуки — до условных возвратов
  // Задача читается отдельным запросом по id (с тегом): карточка открывается
  // напрямую по адресу и не зависит от фильтров списка.
  const { state, reload } = useTask(userId, id)
  const [pending, setPending] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Подтверждение остаётся перед запросом. После успеха выполняется навигация
  // к списку (он загрузит актуальные данные сам); при ошибке страница остаётся.
  async function handleDelete(taskId: string, title: string) {
    if (pending) return
    if (!window.confirm(`Удалить задачу «${title}»?`)) return
    setPending(true)
    setDeleteError('')
    try {
      await onDelete(taskId)
      // pending намеренно не сбрасывается: страница уходит из дерева.
      navigate('/tasks', { replace: true })
    } catch (caught: unknown) {
      setDeleteError(
        caught instanceof Error ? caught.message : 'Не удалось удалить задачу.'
      )
      setPending(false) // ошибка: остаёмся на странице, повтор доступен
    }
  }

  return (
    <SingleTaskGate state={state} onRetry={reload}>
      {(task) => (
        <section>
          <h1>{task.title}</h1>
          {task.description && <p>{task.description}</p>}
          <dl className="details">
            <dt>Статус</dt>
            <dd>{statusLabels[task.status]}</dd>
            <dt>Приоритет</dt>
            <dd>{priorityLabels[task.priority]}</dd>
            <dt>Срок</dt>
            <dd>{task.dueDate}</dd>
            <dt>Тег</dt>
            <dd>{task.tagName}</dd>
            <dt>Идентификатор</dt>
            <dd>{task.id}</dd>
          </dl>
          {deleteError && (
            <p role="alert" className="form-error">
              {deleteError}
            </p>
          )}
          <div className="form-actions">
            <Link to={`/tasks/${task.id}/edit`}>Редактировать</Link>
            <button
              type="button"
              className="danger"
              disabled={pending}
              onClick={() => void handleDelete(task.id, task.title)}
            >
              {pending ? 'Удаляем…' : 'Удалить'}
            </button>
            <Link to="/tasks">К списку задач</Link>
          </div>
        </section>
      )}
    </SingleTaskGate>
  )
}
