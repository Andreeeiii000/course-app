import { useNavigate, useParams } from 'react-router'
import { SingleTaskGate } from '../components/SingleTaskGate'
import { TaskForm } from '../components/TaskForm'
import { useTask } from '../hooks/useTask'
import type { Task, TaskDraft } from '../types/task'

type EditTaskPageProps = {
  userId: string | null
  // Сохраняет изменения в Supabase и возвращает строку в том виде, в каком её
  // сохранила база (вместе с тегом).
  onUpdate: (id: string, draft: TaskDraft) => Promise<Task>
}

export function EditTaskPage({ userId, onUpdate }: EditTaskPageProps) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, reload } = useTask(userId, id)

  return (
    <SingleTaskGate state={state} onRetry={reload}>
      {(task) => {
        const initialValues: TaskDraft = {
          title: task.title,
          description: task.description,
          status: task.status,
          dueDate: task.dueDate,
          priority: task.priority,
          tag: task.tag,
        }

        return (
          <section>
            <h1>Редактирование задачи</h1>
            <TaskForm
              key={task.id}
              initialValues={initialValues}
              onSave={async (draft) => {
                // Переход к карточке — только после ответа базы. Ошибка
                // доходит до формы: страница остаётся, введённое сохраняется.
                // Карточка сама загрузит запись с тем же select, поэтому
                // на экране окажется то, что сохранено в БД, а не черновик.
                const saved = await onUpdate(task.id, draft)
                navigate(`/tasks/${saved.id}`)
              }}
              onCancel={() => navigate(`/tasks/${task.id}`)}
            />
          </section>
        )
      }}
    </SingleTaskGate>
  )
}
