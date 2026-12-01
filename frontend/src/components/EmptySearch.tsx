// Фильтры заданы, а подходящих записей нет: это не то же самое, что «записей
// ещё нет». Предлагается сброс, который возвращает полный список.
export function EmptySearch({ onReset }: { onReset: () => void }) {
  return (
    <div className="empty-state" role="status">
      <h2>Совпадений нет</h2>
      <p>
        Ни одна задача не подошла под выбранные условия. Измените запрос или
        сбросьте фильтры.
      </p>
      <button type="button" onClick={onReset}>
        Сбросить фильтры
      </button>
    </div>
  )
}
