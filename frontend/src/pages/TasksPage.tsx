import { useState } from 'react'
import { Link } from 'react-router'
import { TaskFiltersForm } from '../components/TaskFiltersForm'
import { TaskResults } from '../components/TaskResults'
import { TaskSummaryPanel } from '../components/TaskSummaryPanel'
import { TasksGate } from '../components/TasksGate'
import { useTasks } from '../hooks/useTasks'
import { emptyTaskFilters, hasActiveFilters } from '../services/taskFilters'
import type { TaskFilters } from '../services/taskFilters'

type TasksPageProps = {
  userId: string | null
  // access token текущей Session для запросов к Node API (сводка).
  accessToken: string | null
}

export function TasksPage({ userId, accessToken }: TasksPageProps) {
  // Применённые фильтры хранит страница списка и передаёт их в запрос к БД
  // (через useTasks → getTasks). При повторном открытии страницы они пустые.
  // Черновик, который пользователь ещё не применил, живёт в TaskFiltersForm.
  const [filters, setFilters] = useState<TaskFilters>(emptyTaskFilters)
  const { state, reload } = useTasks(userId, filters)

  const hasFilters = hasActiveFilters(filters)
  const pending = state.status === 'loading'

  return (
    <section>
      <h1>Мои задачи</h1>
      <Link to="/tasks/new">Добавить задачу</Link>

      {/* ЛР 9: сводку считает собственный Node API по строкам из Supabase
          под сессией пользователя; список и фильтры на неё не влияют. */}
      {accessToken !== null && <TaskSummaryPanel accessToken={accessToken} />}

      <TaskFiltersForm value={filters} pending={pending} onApply={setFilters} />

      {/* Три состояния результата: загрузка и ошибка (TasksGate), затем
          «записей ещё нет» / «совпадений нет» / список (TaskResults). */}
      <TasksGate state={state} onRetry={reload}>
        {(tasks, stale) => (
          <>
            <TaskResults
              tasks={tasks}
              stale={stale}
              hasFilters={hasFilters}
              onReset={() => setFilters(emptyTaskFilters)}
            />
          </>
        )}
      </TasksGate>
    </section>
  )
}
