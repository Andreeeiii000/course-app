import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { TaskDraft } from '../types/task'
import { useTags } from '../hooks/useTags'
import { ApiError } from '../services/api'
import { SessionExpiredNotice } from './SessionExpiredNotice'
import {
  isTaskPriority,
  isTaskStatus,
  priorityLabels,
  priorityOptions,
  statusLabels,
  statusOptions,
} from '../types/task'

type TaskFormProps = {
  initialValues: TaskDraft
  // Асинхронное сохранение: отклонённый Promise означает ошибку, форма
  // показывает её и сохраняет введённые значения.
  onSave: (draft: TaskDraft) => Promise<void>
  onCancel: () => void
}

// Возвращает текст ошибки или пустую строку, если данные корректны.
function validateDraft(draft: TaskDraft): string {
  const title = draft.title.trim()
  if (title.length < 3 || title.length > 100) {
    return 'Название должно содержать от 3 до 100 символов.'
  }
  if (!draft.dueDate) {
    return 'Укажите срок задачи.'
  }
  // Предметное правило: у завершённой задачи должно быть описание результата.
  // Просроченный срок допустим, поэтому дату с «сегодня» не сравниваем.
  if (draft.status === 'done' && draft.description.trim() === '') {
    return 'Для завершённой задачи опишите результат в поле «Описание».'
  }
  return ''
}

export function TaskForm(props: TaskFormProps) {
  // Черновик — копия начальных значений; общий список он не меняет.
  const [draft, setDraft] = useState<TaskDraft>(() => ({ ...props.initialValues }))
  const [error, setError] = useState('')
  // Состояние запроса: pending блокирует кнопки, submitError — ошибка сохранения.
  const [pending, setPending] = useState(false)
  const [submitError, setSubmitError] = useState('')
  // ЛР 9: ошибки полей, которые вернул Node API (400), и признак 401.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [sessionExpired, setSessionExpired] = useState(false)
  // Защита от повторной отправки до перерисовки (двойной клик, Enter).
  const submittingRef = useRef(false)
  // Справочник: своё состояние загрузки, отдельное от черновика формы.
  const { load, retry } = useTags()
  // Во время обновления показываем предыдущий список, чтобы выбранный тег
  // не пропадал из select; сохранение при этом недоступно (см. canSave).
  const tags =
    load.status === 'success' ? load.data
    : load.status === 'loading' ? load.previous
    : []
  const selectedTagExists = tags.some((tag) => tag.id === draft.tag)
  const canSave = load.status === 'success' && selectedTagExists

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return
    if (!canSave) {
      setError('Дождитесь справочника и выберите доступный тег.')
      return
    }
    const message = validateDraft(draft)
    if (message) {
      setError(message)
      return // введённые поля остаются в draft
    }
    setError('')
    setSubmitError('')
    setFieldErrors({})
    setSessionExpired(false)
    submittingRef.current = true
    setPending(true)
    try {
      await props.onSave({
        ...draft,
        title: draft.title.trim(),
        description: draft.description.trim(),
        tag: draft.tag.trim(),
      })
    } catch (caught: unknown) {
      // Черновик не очищается: пользователь может повторить отправку.
      if (caught instanceof ApiError && caught.status === 401) {
        // Сессия недействительна: предлагаем войти заново, значения остаются.
        setSessionExpired(true)
      } else {
        if (caught instanceof ApiError && caught.fields) {
          setFieldErrors(caught.fields)
        }
        setSubmitError(
          caught instanceof Error ? caught.message : 'Не удалось сохранить запись.'
        )
      }
    } finally {
      submittingRef.current = false
      setPending(false)
    }
  }

  return (
    <form className="task-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="task-title">Название *</label>
      <input
        id="task-title"
        value={draft.title}
        required
        maxLength={200}
        aria-invalid={fieldErrors.title ? true : undefined}
        aria-describedby={fieldErrors.title ? 'task-title-error' : undefined}
        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
      />
      {fieldErrors.title && (
        <p role="alert" className="field-error" id="task-title-error">
          {fieldErrors.title}
        </p>
      )}

      <label htmlFor="task-description">Описание</label>
      <textarea
        id="task-description"
        rows={4}
        value={draft.description}
        aria-invalid={fieldErrors.description ? true : undefined}
        aria-describedby={fieldErrors.description ? 'task-description-error' : undefined}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
      />
      {fieldErrors.description && (
        <p role="alert" className="field-error" id="task-description-error">
          {fieldErrors.description}
        </p>
      )}

      <label htmlFor="task-date">Срок *</label>
      <input
        id="task-date"
        type="date"
        value={draft.dueDate}
        required
        aria-invalid={fieldErrors.dueDate ? true : undefined}
        aria-describedby={fieldErrors.dueDate ? 'task-date-error' : undefined}
        onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
      />
      {fieldErrors.dueDate && (
        <p role="alert" className="field-error" id="task-date-error">
          {fieldErrors.dueDate}
        </p>
      )}

      <label htmlFor="task-status">Статус</label>
      <select
        id="task-status"
        value={draft.status}
        onChange={(e) => {
          const status = e.target.value
          if (isTaskStatus(status)) setDraft({ ...draft, status })
        }}
      >
        {statusOptions.map((value) => (
          <option key={value} value={value}>
            {statusLabels[value]}
          </option>
        ))}
      </select>
      {fieldErrors.status && (
        <p role="alert" className="field-error" id="task-status-error">
          {fieldErrors.status}
        </p>
      )}

      <label htmlFor="task-priority">Приоритет</label>
      <select
        id="task-priority"
        value={draft.priority}
        onChange={(e) => {
          const priority = e.target.value
          if (isTaskPriority(priority)) setDraft({ ...draft, priority })
        }}
      >
        {priorityOptions.map((value) => (
          <option key={value} value={value}>
            {priorityLabels[value]}
          </option>
        ))}
      </select>
      {fieldErrors.priority && (
        <p role="alert" className="field-error" id="task-priority-error">
          {fieldErrors.priority}
        </p>
      )}

      <label htmlFor="task-tag">Тег *</label>
      <select
        id="task-tag"
        value={draft.tag}
        required
        disabled={load.status !== 'success' || tags.length === 0}
        onChange={(event) => setDraft({ ...draft, tag: event.target.value })}
      >
        <option value="">Выберите тег</option>
        {draft.tag !== '' && !selectedTagExists && (
          <option value={draft.tag} disabled>
            Текущий код: {draft.tag} — выберите доступный тег
          </option>
        )}
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>
            {tag.name}
          </option>
        ))}
      </select>
      {fieldErrors.tagId && (
        <p role="alert" className="field-error" id="task-tag-error">
          {fieldErrors.tagId}
        </p>
      )}

      {load.status === 'loading' && (
        <p role="status" className="form-note">
          Загружаем теги…
        </p>
      )}
      {load.status === 'error' && (
        <div className="form-note form-note-error">
          <p role="alert">{load.message}</p>
          <button type="button" onClick={retry}>
            Повторить
          </button>
        </div>
      )}
      {load.status === 'success' && tags.length === 0 && (
        <p role="status" className="form-note">
          Тегов пока нет. Сохранение недоступно.
        </p>
      )}
      {load.status === 'success' &&
        tags.length > 0 &&
        draft.tag !== '' &&
        !selectedTagExists && (
          <p role="status" className="form-note">
            Тег «{draft.tag}» не найден в справочнике. Выберите доступный
            вариант из списка.
          </p>
        )}

      {load.status !== 'error' && (
        <button
          type="button"
          className="refresh-tags"
          onClick={retry}
          disabled={load.status === 'loading'}
        >
          Обновить справочник
        </button>
      )}

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {submitError && (
        <p role="alert" className="form-error">
          {submitError}
        </p>
      )}
      {sessionExpired && <SessionExpiredNotice />}

      <div className="form-actions">
        <button type="submit" disabled={!canSave || pending}>
          {pending ? 'Сохраняем…' : 'Сохранить'}
        </button>
        <button type="button" onClick={props.onCancel} disabled={pending}>
          Отмена
        </button>
      </div>
    </form>
  )
}
