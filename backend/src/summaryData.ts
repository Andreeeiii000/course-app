import type { SupabaseClient } from '@supabase/supabase-js'
import { HttpError } from './errors.js'
import type { Logger } from './logger.js'
import type { SummaryTask } from './summary.js'
import { mapSupabaseError } from './supabaseErrors.js'
import { isSummaryTask } from './validation.js'
import type { DateRange } from './validation.js'

// Размер страницы меньше стандартного max_rows Supabase (1000): сервер не
// обрежет страницу молча. Если max_rows в проекте уменьшен ниже PAGE_SIZE,
// уменьшите и PAGE_SIZE.
export const PAGE_SIZE = 500
// Защита от бесконечного цикла и неоправданно тяжёлого расчёта.
export const MAX_SUMMARY_ROWS = 50_000

type SummaryRow = { status: string; due_date: string }

// Загружает ВСЕ строки периода, страница за страницей. Условие владельца в
// запросе не нужно: его добавляет RLS, поэтому и фильтр по userId из query
// не принимается. Порядок задан по уникальному id: без стабильного order
// страницы могут пересекаться или пропускать строки.
export async function loadAllTasksForSummary(
  supabase: SupabaseClient,
  range: DateRange,
  logger: Logger,
): Promise<SummaryTask[]> {
  const result: SummaryTask[] = []

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('tasks')
      .select('status, due_date')
      .gte('due_date', range.from)
      .lte('due_date', range.to)
      .order('id', { ascending: true })
      // range включает обе границы: страница из PAGE_SIZE строк.
      .range(offset, offset + PAGE_SIZE - 1)
      .overrideTypes<SummaryRow[], { merge: false }>()

    if (error) throw mapSupabaseError(error, logger)

    for (const row of data) {
      const item = { status: row.status, dueDate: row.due_date }
      if (!isSummaryTask(item)) {
        // Строка нарушает схему БД: это ошибка сервера, а не «неверный ввод».
        throw new Error('Строка tasks имеет неожиданную форму')
      }
      result.push(item)
    }

    // Неполная страница — конец набора.
    if (data.length < PAGE_SIZE) return result

    if (result.length >= MAX_SUMMARY_ROWS) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'В периоде слишком много задач: сократите период',
        { to: 'Сократите период' },
      )
    }
  }
}
