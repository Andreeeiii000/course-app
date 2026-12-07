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

// Сегодняшняя календарная дата YYYY-MM-DD по UTC. Правила часовых поясов для
// timestamp будут описаны в ЛР 9; здесь «сегодня» — дата по UTC.
export function todayIsoDate(now: Date): string {
  return now.toISOString().slice(0, 10)
}
