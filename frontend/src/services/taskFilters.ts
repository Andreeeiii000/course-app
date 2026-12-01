import type { Task } from '../types/task'

// Фильтры списка задач — единственный источник истины для запроса к Supabase.
// 'all' и пустая строка — состояния интерфейса («фильтр не задан»): в БД они
// отправляются не как значения столбцов, а означают отсутствие условия.
// Для tagId 'all' — тоже только пометка интерфейса; тип по сути string.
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

// Длина поиска не больше длины названия: в БД действует CHECK tasks_title_length
// (3–100 символов), поэтому более длинный образец ничего не найдёт.
export const MAX_QUERY_LENGTH = 100

// Приводит фильтры к виду, который уходит в запрос: поисковый текст без пробелов
// по краям и не длиннее MAX_QUERY_LENGTH. Форма и сервис используют одну функцию.
export function normalizeFilters(filters: TaskFilters): TaskFilters {
  return {
    query: filters.query.trim().slice(0, MAX_QUERY_LENGTH),
    status: filters.status,
    tagId: filters.tagId,
  }
}

// Есть ли хотя бы одно активное условие. По этому признаку страница отличает
// «записей ещё нет» (фильтров нет) от «совпадений нет» (фильтры заданы).
export function hasActiveFilters(filters: TaskFilters): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.status !== 'all' ||
    filters.tagId !== 'all'
  )
}

// Образец для ILIKE «название содержит текст». В шаблоне ILIKE особые символы:
//   %  — любая последовательность символов,
//   _  — любой один символ,
//   \  — символ экранирования.
// Чтобы поиск «50%» или «a_b» искал именно эти символы, перед ними ставится \.
// Кроме того, по документации PostgREST, * в значении like/ilike — синоним %, и
// экранировать его нельзя; поэтому * заменяется на _ (подходит любой один символ,
// включая *). Замена безопасна и тогда, когда такого синонима нет.
export function toIlikePattern(text: string): string {
  const escaped = text
    .replace(/[\\%_]/g, '\\$&')
    .replace(/\*/g, '_')
  return `%${escaped}%`
}
