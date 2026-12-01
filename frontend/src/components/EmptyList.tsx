import { Link } from 'react-router'

// Исходная коллекция пуста и фильтры не заданы: записей ещё нет.
// Пустой экран — приглашение к действию.
export function EmptyList({ createHref }: { createHref: string }) {
  return (
    <div className="empty-state">
      <h2>Записей пока нет</h2>
      <p>Создайте первую задачу: укажите название, срок и тег.</p>
      <Link to={createHref}>Создать задачу</Link>
    </div>
  )
}
