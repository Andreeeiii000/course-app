import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTags } from '../hooks/useTags'
import {
  MAX_QUERY_LENGTH,
  emptyTaskFilters,
  normalizeFilters,
} from '../services/taskFilters'
import type { TaskFilters } from '../services/taskFilters'
import { isTaskStatus, statusLabels, statusOptions } from '../types/task'

type TaskFiltersFormProps = {
  // Применённые фильтры: то, по чему сейчас загружен (или загружается) список.
  value: TaskFilters
  // Идёт запрос списка.
  pending: boolean
  onApply: (filters: TaskFilters) => void
}

// Панель поиска и фильтров. Поля меняют только черновик (draft); запрос к БД
// запускает кнопка «Применить» (или Enter в поле поиска), поэтому сеть не
// вызывается на каждую букву. «Сбросить» возвращает исходные значения и сразу
// применяет их.
export function TaskFiltersForm({ value, pending, onApply }: TaskFiltersFormProps) {
  const [draft, setDraft] = useState<TaskFilters>(value)
  const [prevValue, setPrevValue] = useState(value)
  // Справочник тегов: своё состояние загрузки, отдельное от списка задач.
  const { load, retry } = useTags()

  // Если применённые фильтры изменила страница (кнопка «Сбросить фильтры» в
  // пустом результате), черновик следует за ними: поля и список не расходятся.
  if (value !== prevValue) {
    setPrevValue(value)
    setDraft(value)
  }

  const tags =
    load.status === 'success' ? load.data
    : load.status === 'loading' ? load.previous
    : []
  // Справочник загружен, но в нём нет тегов: фильтровать не по чему.
  const tagsEmpty = load.status === 'success' && load.data.length === 0
  // Выбранного тега может не быть в списке (справочник ещё не загрузился или
  // тег убрали): тогда он показывается отдельным пунктом, а не подменяется.
  const tagKnown =
    draft.tagId === 'all' || tags.some((tag) => tag.id === draft.tagId)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onApply(normalizeFilters(draft))
  }

  function reset() {
    setDraft(emptyTaskFilters)
    onApply(emptyTaskFilters)
  }

  return (
    <form
      className="filters"
      role="search"
      aria-label="Поиск и фильтры задач"
      aria-busy={pending}
      onSubmit={submit}
    >
      <div className="filter-field">
        <label htmlFor="filter-query">Поиск по названию</label>
        <input
          id="filter-query"
          type="search"
          autoComplete="off"
          maxLength={MAX_QUERY_LENGTH}
          value={draft.query}
          onChange={(event) => setDraft({ ...draft, query: event.target.value })}
        />
      </div>

      <div className="filter-field">
        <label htmlFor="filter-status">Статус</label>
        <select
          id="filter-status"
          value={draft.status}
          onChange={(event) => {
            const status = event.target.value
            if (status === 'all' || isTaskStatus(status)) {
              setDraft({ ...draft, status })
            }
          }}
        >
          <option value="all">Все статусы</option>
          {statusOptions.map((option) => (
            <option key={option} value={option}>
              {statusLabels[option]}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="filter-tag">Тег</label>
        <select
          id="filter-tag"
          value={draft.tagId}
          disabled={load.status === 'error' || tagsEmpty}
          onChange={(event) => setDraft({ ...draft, tagId: event.target.value })}
        >
          <option value="all">Все теги</option>
          {!tagKnown && <option value={draft.tagId}>{draft.tagId}</option>}
          {tags.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
      </div>

      <div className="filters-actions">
        <button type="submit" disabled={pending}>
          {pending ? 'Применяем…' : 'Применить'}
        </button>
        <button type="button" onClick={reset}>
          Сбросить
        </button>
        <span role="status" className="filters-status">
          {pending ? 'Загружаем список…' : ''}
        </span>
      </div>

      {tagsEmpty && (
        <p role="status" className="form-note filters-note">
          Справочник тегов пуст: фильтр по тегу недоступен.
        </p>
      )}

      {load.status === 'error' && (
        <div className="form-note form-note-error filters-note">
          <p role="alert">{load.message}</p>
          <p>Поиск по названию и статусу работает, фильтр по тегу недоступен.</p>
          <button type="button" onClick={retry}>
            Повторить
          </button>
        </div>
      )}
    </form>
  )
}
