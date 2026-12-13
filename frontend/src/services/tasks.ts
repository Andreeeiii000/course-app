import type { Task, TaskDraft } from '../types/task'
import { requireSupabase } from '../lib/supabase'
import { apiFetch } from './api'
import { explainError } from './errors'
import {
  emptyTaskFilters,
  normalizeFilters,
  toIlikePattern,
} from './taskFilters'
import type { TaskFilters } from './taskFilters'

// Связанный тег, вложенный в строку задачи: PostgREST возвращает объект,
// потому что tasks.tag_id → tags.id — связь «многие к одному».
type TagEmbed = { id: string; name: string }

// Строка таблицы public.tasks с вложенным тегом: имена столбцов PostgreSQL
// (snake_case). overrideTypes ниже уточняет только статический тип ответа и не
// проверяет данные во время выполнения: структуру защищает схема, значения —
// ограничения БД, а вложенный тег проверяется явно в fromRow.
type TaskRow = {
  id: string
  owner_id: string
  tag_id: string
  title: string
  description: string
  status: Task['status']
  due_date: string
  priority: Task['priority']
  created_at: string
  tags: TagEmbed | null
}

// Один запрос возвращает задачу вместе с тегом: tags(id, name) — вложенный
// выбор по внешнему ключу. Отдельных запросов за названием тега на каждую
// карточку нет. Пробелы и переводы строк supabase-js убирает сам.
const taskColumns = `
  id, owner_id, tag_id, title, description,
  status, due_date, priority, created_at,
  tags(id, name)
`

// Преобразование строки БД в Task находится здесь, поэтому компоненты не
// зависят ни от snake_case, ни от формата вложенного ответа PostgREST.
function fromRow(row: TaskRow): Task {
  // Связь обязательна (tag_id not null + внешний ключ). Пустой tags означает
  // рассогласование данных или неверный select; подставлять пустое название
  // нельзя — ошибка должна быть видна.
  const tag = row.tags
  if (tag === null || typeof tag.name !== 'string' || tag.name === '') {
    throw new Error(
      `Не удалось получить тег задачи ${row.id}. Проверьте внешний ключ ` +
      'tasks_tag_id_fkey и список выбираемых столбцов (tags(id, name)).'
    )
  }
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    dueDate: row.due_date,
    priority: row.priority,
    tag: row.tag_id,
    tagName: tag.name,
  }
}

// Объект для записи без id, owner_id, created_at и названия тега: id и
// created_at создаёт БД, owner_id подставляет default auth.uid(), а название
// тега приходит из справочника. Клиент владельца не выбирает.
function toWrite(draft: TaskDraft) {
  return {
    tag_id: draft.tag,
    title: draft.title.trim(),
    description: draft.description.trim(),
    status: draft.status,
    due_date: draft.dueDate,
    priority: draft.priority,
  }
}

// Одно сообщение и для «нет такой строки», и для «строка скрыта политикой RLS»:
// интерфейс не должен раскрывать, существует ли чужой id.
const notFoundMessage = 'Задача не найдена или недоступна.'

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Список текущего пользователя с фильтрами. Условие owner_id добавляет RLS,
// поэтому в запросе его нет: фильтр в клиенте политику не заменил бы.
// Условия добавляются только для активных фильтров и выполняются в БД:
//   текст   → title ilike '%текст%' (спецсимволы % _ \ экранируются);
//   статус  → status = ...;
//   тег     → tag_id = ....
export async function getTasks(
  filters: TaskFilters = emptyTaskFilters,
  signal?: AbortSignal,
): Promise<Task[]> {
  const { query, status, tagId } = normalizeFilters(filters)

  let request = requireSupabase()
    .from('tasks')
    .select(taskColumns)
    .order('created_at', { ascending: false })

  if (query) request = request.ilike('title', toIlikePattern(query))
  if (status !== 'all') request = request.eq('status', status)
  if (tagId !== 'all') request = request.eq('tag_id', tagId)
  if (signal) request = request.abortSignal(signal)

  const { data, error, status: httpStatus } = await request
    .overrideTypes<TaskRow[], { merge: false }>()

  if (error) {
    throw new Error(explainError('Не удалось загрузить задачи', error, httpStatus))
  }
  return data.map(fromRow)
}

// Одна задача по id с тем же select, что и в списке. Возвращает null, если
// строки нет или RLS её скрывает: это один и тот же случай «не найдена».
// Карточка и форма редактирования открываются напрямую по адресу, поэтому
// запись нельзя искать в списке: при активных фильтрах её там может не быть.
export async function getTask(
  id: string,
  signal?: AbortSignal,
): Promise<Task | null> {
  // Не uuid — такой строки быть не может; запрос не отправляется, а Postgres не
  // отвечает ошибкой разбора uuid.
  if (!uuidPattern.test(id)) return null

  let request = requireSupabase()
    .from('tasks')
    .select(taskColumns)
    .eq('id', id)
  if (signal) request = request.abortSignal(signal)

  const { data, error, status } = await request
    .maybeSingle()
    .overrideTypes<TaskRow, { merge: false }>()

  if (error) {
    throw new Error(explainError('Не удалось загрузить задачу', error, status))
  }
  return data === null ? null : fromRow(data)
}

// ЛР 9: создание идёт React → Node → Supabase. Браузер не пишет в таблицу
// напрямую: access token уходит в Authorization, сервер проверяет его через
// Supabase Auth, сам назначает owner_id и вставляет строку под RLS пользователя.
// В теле только предметные поля. Имя поля тега в API — tagId (во frontend
// оно называется tag); owner_id, id и created_at не отправляются вообще:
// контракт API их отклонит.
export async function createTaskViaApi(
  draft: TaskDraft,
  accessToken: string,
): Promise<Task> {
  const row = await apiFetch<TaskRow>('/api/tasks', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      tagId: draft.tag,
      title: draft.title.trim(),
      description: draft.description.trim(),
      status: draft.status,
      dueDate: draft.dueDate,
      priority: draft.priority,
    }),
  })
  // TypeScript не проверяет JSON из сети: убеждаемся, что пришла строка задачи.
  if (typeof row !== 'object' || row === null || typeof row.id !== 'string') {
    throw new Error('API вернул ответ в неожиданном формате.')
  }
  return fromRow(row)
}

// UPDATE всегда ограничен id. Если RLS скрывает строку (или её нет), запрос
// завершается без ошибки и затрагивает 0 строк — это проверяется явно, чтобы
// интерфейс не сообщал об успешном сохранении. Ответ — строка в том виде, в
// каком её сохранила база (с тегом): так на экране ответ БД, а не черновик.
export async function updateTask(id: string, draft: TaskDraft): Promise<Task> {
  const { data, error, status } = await requireSupabase()
    .from('tasks')
    .update(toWrite(draft))
    .eq('id', id)
    .select(taskColumns)
    .maybeSingle()
    .overrideTypes<TaskRow, { merge: false }>()

  if (error) {
    throw new Error(explainError('Не удалось изменить задачу', error, status))
  }
  if (data === null) throw new Error(notFoundMessage)
  return fromRow(data)
}

// DELETE тоже может затронуть 0 строк без ошибки: проверяем результат.
// У задачи нет дочерних строк, поэтому удаление ограничивает только RLS.
export async function deleteTask(id: string): Promise<void> {
  const { data, error, status } = await requireSupabase()
    .from('tasks')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) {
    throw new Error(explainError('Не удалось удалить задачу', error, status))
  }
  if (data.length === 0) throw new Error(notFoundMessage)
}
