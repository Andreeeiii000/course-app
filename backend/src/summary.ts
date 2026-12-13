// Чистая предметная функция сводки: не знает ни об Express, ни о текущем
// времени. Опорную дату today (YYYY-MM-DD) вызывающий код передаёт сам —
// поэтому граничные случаи проверяются тестами без зависимости от часов.

export type SummaryTask = {
  status: 'todo' | 'in_progress' | 'done'
  dueDate: string | null
}

export type TaskSummary = {
  active: number
  completed: number
  overdue: number
}

export function calculateTaskSummary(
  items: SummaryTask[],
  today: string,
): TaskSummary {
  return {
    active: items.filter((item) => item.status !== 'done').length,
    completed: items.filter((item) => item.status === 'done').length,
    overdue: items.filter(
      (item) =>
        item.status !== 'done' && item.dueDate !== null && item.dueDate < today,
    ).length,
  }
}

// Сегодняшняя календарная дата YYYY-MM-DD по UTC. Срок задачи — календарная
// дата без времени и часового пояса (столбец date), поэтому сравнивается как
// строка; «сегодня» для всех пользователей — дата по UTC.
export function todayIsoDate(now: Date): string {
  return now.toISOString().slice(0, 10)
}
