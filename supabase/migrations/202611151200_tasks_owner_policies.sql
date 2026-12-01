-- ЛР 6. Личные задачи: доступ только владельцу.
--
-- До этой миграции у tasks не было ни прав для клиентских ролей, ни политик.
-- Теперь роль authenticated получает четыре операции, а Row Level Security
-- добавляет к каждой из них условие owner_id = auth.uid().
--
-- Порядок применения в SQL Editor: выполнить файл целиком один раз
-- (после 202610242011_initial_schema.sql и seed.sql). Применённую миграцию
-- не редактируют: новое изменение записывается в следующий файл.
-- 
-- Настроить безопасный доступ к таблице public.tasks
-- чтобы каждый авторизованный пользователь
-- мог работать только со своими задачами.
-- 
-- Справочник tags не затрагивается: он по-прежнему читается всеми.
-- Строки в tasks и выдача четырех операции:
-- аккаунты появляются через Auth API, а owner_id задаёт значение по умолчанию.



-- Клиент не передаёт owner_id: его берёт база из проверенного токена сессии.
alter table public.tasks
    alter column owner_id set default auth.uid();

revoke all on table public.tasks from anon, authenticated;

grant select, insert, update, delete
    on table public.tasks to authenticated;

create policy "tasks select own"
on public.tasks for select to authenticated
using ((select auth.uid()) is not null
    and (select auth.uid()) = owner_id);

create policy "tasks insert own"
on public.tasks for insert to authenticated
with check ((select auth.uid()) is not null
    and (select auth.uid()) = owner_id);

create policy "tasks update own"
on public.tasks for update to authenticated
using ((select auth.uid()) is not null
    and (select auth.uid()) = owner_id)
with check ((select auth.uid()) is not null
    and (select auth.uid()) = owner_id);

-- DELETE: только Читать и удалять можно только свои задачи.
create policy "tasks delete own"
on public.tasks for delete to authenticated
using ((select auth.uid()) is not null
    and (select auth.uid()) = owner_id);

-- RLS: Проверяет новую запись перед сохр. можно ли изм. сущ. строку;
alter table public.tags enable row level security;
alter table public.tasks enable row level security;
