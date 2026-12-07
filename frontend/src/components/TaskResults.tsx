import type { Task } from '../types/task'
import { EmptyList } from './EmptyList'
import { EmptySearch } from './EmptySearch'
import { TaskCard } from './TaskCard'

type TaskResultsProps = {
  tasks: Task[]
  //Показан список предыдущего запроса, новый ещё выполняется.
  stale: boolean
  //Есть ли активные применённые фильтры (здесь 0 Проверяется, пустой ли список).
  hasFilters: boolean
  onReset: () => void
}

export function TaskResults({ tasks, stale, hasFilters, onReset }: TaskResultsProps) {
  if (tasks.length === 0) {
    return hasFilters
      ? <EmptySearch onReset={onReset} />
      : <EmptyList createHref="/tasks/new" />
  }

  return (
    <>
      <p className="results-meta" role="status">
        {stale
          ? 'Обновляем список…'
          : `${hasFilters ? 'Найдено задач' : 'Всего задач'}: ${tasks.length}`}
      </p>
      <div className={stale ? 'task-list is-stale' : 'task-list'} aria-busy={stale}>
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} />
        ))}
      </div>
    </>
  )
}
