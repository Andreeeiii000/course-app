import type { SupabaseClient } from '@supabase/supabase-js'
import type { Logger } from './logger.js'
import { mapSupabaseError } from './supabaseErrors.js'
import type { CreateTaskInput, TaskPriority, TaskStatus } from './validation.js'

// Строка таблицы public.tasks с вложенным тегом (имена столбцов — snake_case).
// Форма совпадает с TaskRow во frontend: frontend/src/services/tasks.ts.
export type TaskRow = {
  id: string
  owner_id: string
  tag_id: string
  title: string
  description: string
  status: TaskStatus
  due_date: string
  priority: TaskPriority
  created_at: string
  tags: { id: string; name: string } | null
}

// Тот же select, что и в прямых запросах frontend: задача сразу с названием тега.
export const taskColumns = `
  id, owner_id, tag_id, title, description,
  status, due_date, priority, created_at,
  tags(id, name)
`

// Вставка выполняется клиентом ЭТОГО запроса, то есть под ролью authenticated.
// owner_id берётся из проверенного user.id, а политика WITH CHECK из ЛР 6
// дополнительно подтверждает, что он совпадает с auth.uid() из токена.
export async function insertTask(
  supabase: SupabaseClient,
  userId: string,
  input: CreateTaskInput,
  logger: Logger,
): Promise<TaskRow> {
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      owner_id: userId,
      tag_id: input.tagId,
      title: input.title,
      description: input.description,
      status: input.status,
      due_date: input.dueDate,
      priority: input.priority,
    })
    .select(taskColumns)
    .single()
    .overrideTypes<TaskRow, { merge: false }>()

  if (error) throw mapSupabaseError(error, logger)
  return data
}
