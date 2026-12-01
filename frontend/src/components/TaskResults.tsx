import type { Task } from '../types/task'
import { EmptyList } from './EmptyList'
import { EmptySearch } from './EmptySearch'
import { TaskCard } from './TaskCard'

type TaskResultsProps = {
  tasks: Task[]
  // Показан список предыдущего запроса, новый ещё выполняется.
  stale: boolean
  // Есть ли активные применённые фильтры (по ним различаются пустые состояния).
  hasFilters: boolean
  onReset: () => void
}

// Результат запроса списка. Сюда попадают только загруженные данные: ожидание
// и ошибка обрабатываются выше (TasksGate), поэтому пустой результат всегда
// означает завершённую загрузку.
//   пусто, фильтров нет → «записей ещё нет» (приглашение создать первую);
//   пусто, фильтры есть → «совпадений нет» (предложение сбросить);
//   иначе               → счётчик и карточки.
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
