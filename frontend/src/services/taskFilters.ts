//Импорт '../types/task', Подготовка текста для поиска
import type { Task } from '../types/task'

export type TaskFilters = {
  query: string
  status: 'all' | Task['status']
  tagId: 'all' | string
}

export const emptyTaskFilters: TaskFilters = {
  query: '',
  status: 'all',
  tagId: 'all',
}

export const MAX_QUERY_LENGTH = 100

export function normalizeFilters(filters: TaskFilters): TaskFilters {
  return {
    query: filters.query.trim().slice(0, MAX_QUERY_LENGTH),
    status: filters.status,
    tagId: filters.tagId,
  }
}

// Есть ли хотя бы одно активное условие. Exp Здесь описываем три параметра:
// «текст поиска;» (статус задачи) и «идентификатор тега» (фильтры заданы).
export function hasActiveFilters(filters: TaskFilters): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.status !== 'all' ||
    filters.tagId !== 'all'
  )
}

//Образец для ILIKE «название содержит текст». emp Начальные значения
//Это состояние, при котором фильтры не применяются., перед ними ставится \.
export function toIlikePattern(text: string): string {
  const escaped = text
    .replace(/[\\%_]/g, '\\$&')
    .replace(/\*/g, '_')
  return `%${escaped}%`
}
