# Прогресс проекта

## ЛР 1 — Старт проекта на React и TypeScript
- Создан проект frontend на Vite (react-ts)
- Реализован стартовый экран Task Tracker (App.tsx, App.css, index.css)
- Настроен .node-version, README, docs/progress.md
- Пройдена проверка типов (strict: true) и сборка (npm run build)
- Репозиторий опубликован на GitHub

Коммит: fd05475 Lab 1: create React TypeScript app

## ЛР 2 — Страницы приложения и навигация
- Установлен `react-router`, подключён `BrowserRouter` в `main.tsx`
- Добавлены тип `Task` и 6 демонстрационных задач (`types/task.ts`, `data/tasks.ts`)
- Компонент `TaskCard`, страницы `TasksPage`, `TaskDetailsPage`, `NewTaskPage`, `NotFoundPage`
- Общий `AppLayout` с `NavLink` и `Outlet`; маршруты в `App.tsx`
- Стили списка, карточек и навигации (видимый фокус, узкий экран)

Проверка: `cd frontend && npm ci && npm run build && npm run dev`, затем открыть
`/` (редирект на `/tasks`), `/tasks/t1`, `/tasks/t2`, `/tasks/new`, `/unknown`,
`/tasks/missing`; обновить страницу на `/tasks/t1`; проверить «назад»/«вперёд»,
ширину 360 px и переходы клавишей Tab; в Network при кликах по ссылкам нет загрузки HTML.

Коммит: fda4183 Lab 2: App pages and navigation

## ЛР 3 — Формы и локальное состояние приложения
- Добавлен тип `TaskDraft = Omit<Task, 'id'>`; общий список вынесен в состояние `App`, добавлены `createTask`, `updateTask`, `deleteTask` (без мутаций: spread, `map`, `filter`; id создаётся через `crypto.randomUUID` до `setTasks`)
- Страницы получают данные и обработчики через props; `data/tasks.ts` используется только как начальное значение
- Переиспользуемая форма `TaskForm` (отдельный черновик, `noValidate`, `preventDefault`, отмена без сохранения); страницы `NewTaskPage` и `EditTaskPage` (`key={task.id}`)
- Проверка: название 3–100 символов, срок обязателен, предметное правило — у завершённой задачи нужно описание результата
- Удаление с подтверждением на странице задачи; фильтр по статусу со сбросом и пустыми состояниями
- В layout добавлено пояснение, что данные временные (только в памяти)

Проверка: `cd frontend && npm ci && npm run build && npm run dev`, затем в одном сеансе, без обновления страницы:
1. создать задачу, открыть карточку, вернуться к списку;
2. изменить поля и статус, проверить карточку и список;
3. внести изменения и нажать «Отмена» — запись не меняется;
4. пустое и состоящее из пробелов название, нет срока, статус «Готово» без описания — ошибка видна, поля не пропадают;
5. переключить фильтр, сбросить, получить «нет совпадений»;
6. отменить удаление, подтвердить, открыть адрес удалённой записи и `/tasks/missing/edit`;
7. удалить все записи, увидеть пустой список, создать новую;
8. открыть редактирование разных записей — поля соответствуют id;
9. обновить страницу — демонстрационный набор вернулся.
Дополнительно: отправка по Enter, ширина 360 px, консоль без ошибок; `npm run build` и `npm run preview`.

Коммит: b9d4fbd Lab 3: add local forms and CRUD

## ЛР 4 — Загрузка справочника приложения по HTTP
- Справочник тегов: `frontend/public/demo/tags.json` (5 значений: `study`, `work`, `home`, `health`, `personal`), доступен по `/demo/tags.json`
- Тип `Tag` (`types/tag.ts`); в `Task.tag` теперь хранится `id` справочника, демонстрационные задачи в `data/tasks.ts` обновлены (`Учёба`→`study`, `Быт`→`home`, `Проект`→`work`)
- Сервис `services/tags.ts`: `getTags(signal)` — `fetch` с `cache: 'no-store'`, проверка `response.ok`, `response.json()` как `unknown`; `parseTags` — type guard `isTag`, проверка массива и уникальности `id` (без `as Tag[]`)
- Хук `hooks/useTags.ts`: состояния `loading` / `error` / `success`, `retry` через счётчик `attempt`, `AbortController` и флаг `active` в очистке эффекта
- `TaskForm`: текстовое поле тега заменено на `select` (value = `id`, текст = `name`); сообщения загрузки, ошибки, пустого справочника и неизвестного тега; `canSave` блокирует кнопку и проверяется в `handleSubmit`
- В `TaskCard` добавлена метка «Тег: <id>»; фильтр по статусу, CRUD, маршруты и пояснение о временном хранении из ЛР 3 сохранены
- Отклонение от методички: `setLoad({ status: 'loading' })` убран из тела эффекта (начальное состояние уже `loading`, `retry()` ставит его сам) — иначе `eslint-plugin-react-hooks` выдаёт `react-hooks/set-state-in-effect`

Проверка: `cd frontend && npm ci && npm run build && npm run dev`, DevTools → Network, фильтр `tags.json`, включить Disable cache. Адрес — тот, что показал Vite (например, `http://localhost:5173/demo/tags.json`).
1. Загрузка: открыть `/tasks/new` — в Network один `GET /demo/tags.json` (200, Initiator — `services/tags.ts`), в Response массив; выбрать тег, заполнить название и срок, сохранить; открыть «Редактировать» — выбран сохранённый тег.
2. Ожидание: включить Slow 3G, перейти к списку и снова открыть форму — виден «Загружаем теги…», кнопка «Сохранить» недоступна, остальные поля доступны.
3. Ошибка и повтор без потери черновика: загрузить приложение, включить Offline, открыть форму, дождаться ошибки, ввести название и описание, вернуть Online, нажать «Повторить» — введённые поля на месте, теги загрузились.
4. Отсутствующий файл: временно изменить `tagsUrl` в `services/tags.ts` на несуществующий путь — ошибка `HTTP 404` (или ошибка разбора, если сервер вернул HTML с кодом 200); вернуть путь.
5. Пустой ответ: заменить содержимое `public/demo/tags.json` на `[]` — «Тегов пока нет. Сохранение недоступно.», `select` и «Сохранить» недоступны; восстановить файл, нажать «Повторить».
6. Неверная структура: в `tags.json` поочерёдно — объект вместо массива, числовой `id`, элемент без `name`, повторяющийся `id` — каждый раз сообщение об ошибке структуры или повторе идентификаторов; восстановить файл.
7. Устаревший ответ: на Slow 3G открыть форму и сразу перейти к списку — на странице списка нет ошибок, в консоли нет предупреждений React; открыть форму снова и дождаться собственного запроса.
8. Неизвестный тег: убрать `work` из `tags.json`, открыть редактирование задачи `t5` — виден «Текущий код: work…» и сообщение о выборе доступного тега, название и срок не изменились; восстановить файл.
9. Регрессия: полный CRUD, «Отмена» (смена тега в черновике не меняет запись), удаление с подтверждением, фильтр по статусу, `/unknown`, `/tasks/missing`.
10. Сборка: `npm run build`, `npm run preview` — `/demo/tags.json` открывается в preview, создание и редактирование с выбором тега работают.

Коммит: 4977eb6 Lab 4: load reference data over HTTP

## ЛР 5 — Схема данных и справочник в Supabase
- Создан учебный проект Supabase; схема описана SQL-файлами в репозитории: `supabase/migrations/202610242011_initial_schema.sql` (таблицы, ограничения, RLS, права, политика) и `supabase/seed.sql` (справочные данные)
- Схема (тема Task Tracker):

| Таблица | Назначение | Ключ | Связь | Данные |
|---|---|---|---|---|
| `tags` | справочник тегов | `id` (text) | — | публичные, только чтение |
| `tasks` | задачи пользователя | `id` (uuid) | `tag_id` → `tags.id` (restrict), `owner_id` → `auth.users.id` (cascade) | личные, закрыты от клиента до ЛР 6 |

- Ограничения: `tags` — `id`/`name` не пустые и без пробелов по краям, `name` уникально; `tasks` — название 3–100 символов, допустимые `status` и `priority`, у `done` непустое описание (правило формы ЛР 3), даты `date`, `created_at` `timestamptz`. Индексы по `owner_id` и `tag_id`
- Доступ: RLS включён на обеих таблицах; `revoke all` у `anon` и `authenticated`; `grant select` и политика `using (true)` только у `tags`; у `tasks` нет ни прав, ни политик
- Seed: те же `id`, что в JSON ЛР 4 (`study`, `work`, `home`, `health`, `personal`), UPSERT — повторное применение безопасно
- Установлен `@supabase/supabase-js`; `lib/supabase.ts` создаёт один клиент из `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY`; `.env.local` в `.gitignore`, `.env.example` с заглушками в репозитории
- `services/tags.ts`: `getTags` читает `tags` (`select('id, name')`, `order('name')`, `abortSignal`), проверяет `error` до передачи данных, `parseTags` сохранён; `tagsUrl` и `fetch` удалены, `public/demo/tags.json` удалён, скрытого резервного массива нет
- `TaskForm`: добавлена кнопка «Обновить справочник» (`type="button"`, недоступна во время загрузки, не отправляет форму); основные записи, маршруты, фильтр, отмена и удаление из ЛР 3–4 не менялись; задачи по-прежнему только в состоянии `App`
- Отклонения от методички:
  - `lib/supabase.ts` не бросает исключение при загрузке модуля, а экспортирует `supabase = null` и `supabaseConfigError`: исключение при импорте оставило бы пустую страницу, а методичка требует «сообщить об ошибке настройки». `getTags` выбрасывает эту ошибку, она видна в форме, список задач при этом работает;
  - `useTags` хранит `previous` (последний успешный справочник) в состоянии `loading`: при обновлении список тегов не исчезает, выбранный тег остаётся виден;
  - в миграцию добавлены CHECK `tasks_done_requires_description` и индексы по внешним ключам;
  - в кнопке «Повторить» пустого состояния нет: оно обновляется кнопкой «Обновить справочник».

Порядок применения (SQL Editor, один раз): 1) файл миграции целиком; 2) `seed.sql`. Фактически применено: 02.11.2026, 18:45.

Проверка (по одному запросу в SQL Editor; ошибка ограничения — ожидаемый результат):
1. Table Editor: `tags` — 5 строк, `tasks` — пусто; типы столбцов, PK и FK соответствуют схеме.
2. Справочник и ограничения:
```sql
select id, name from public.tags order by name;
insert into public.tags (id, name) values ('', 'Пусто');          -- tags_id_not_blank
insert into public.tags (id, name) values ('x1', '');             -- tags_name_not_blank
insert into public.tags (id, name) values ('study', 'Дубль');    -- PK, 23505
insert into public.tags (id, name) values ('y1', 'Учёба');       -- unique name, 23505
```
3. Внешний ключ: запрос из методички (случайный `owner_id`) завершается ошибкой FK; `tag_id` проверяется в ЛР 6 с реальным пользователем. Строки в `auth.users` вручную не создаются.
4. Права и RLS (ожидается `true, false, false, false, false, false` и `true / true` в `rowsecurity`):
```sql
select
  has_table_privilege('anon', 'public.tags', 'select')           as anon_select_tags,
  has_table_privilege('anon', 'public.tags', 'insert')           as anon_insert_tags,
  has_table_privilege('authenticated', 'public.tags', 'update')  as auth_update_tags,
  has_table_privilege('authenticated', 'public.tags', 'delete')  as auth_delete_tags,
  has_table_privilege('anon', 'public.tasks', 'select')          as anon_select_tasks,
  has_table_privilege('authenticated', 'public.tasks', 'insert') as auth_insert_tasks;
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('tags', 'tasks');
select tablename, policyname, cmd, roles from pg_policies where schemaname = 'public';
```
Политика ровно одна: `tags are publicly readable`, `SELECT`, роли `anon` и `authenticated`.
5. Чтение: `cd frontend && npm ci && npm run dev`, DevTools → Network, фильтр `rest/v1/tags`. Открыть `/tasks/new` — один `GET` к домену проекта Supabase (200, Initiator — `services/tags.ts`), в Response пять строк. Выбрать тег, создать задачу, открыть «Редактировать» — на странице задачи виден `id` (`study`), в форме — `name` («Учёба»).
6. Ошибка и повтор: временно заменить `'tags'` в `getTags` на `'tagz'` — в форме сообщение об ошибке Supabase и «Повторить»; ввести название и описание, вернуть правильное имя таблицы, нажать «Повторить» — поля на месте.
7. Пустой результат: в SQL Editor `delete from public.tags;` — задач в БД нет, удаление допустимо. «Обновить справочник» — «Тегов пока нет. Сохранение недоступно.», `select` и «Сохранить» недоступны. Выполнить `seed.sql`, нажать «Обновить справочник» без перезагрузки — теги вернулись, черновик не потерян.
8. Изменение `name` при прежнем `id`: `update public.tags set name = 'Учебные задачи' where id = 'study';` — после «Обновить справочник» в форме новое название, выбранный тег и введённые поля прежние. Затем вернуть `'Учёба'` (или обновить `seed.sql`, чтобы БД и репозиторий совпадали).
9. Запрет записи из браузера: временно добавить в эффект любого компонента
```ts
const w = await supabase!.from('tags').insert({ id: 'hack', name: 'Не должно сохраниться' })
const r = await supabase!.from('tasks').select('id')
console.log(w.error?.code, w.error?.message, r.error?.code, r.error?.message)
```
Ожидается `42501 permission denied for table tags` и `42501 permission denied for table tasks`; в `tags` новой строки нет. Проверочный код удалить до коммита; разрешающие политики не добавлять.
10. Конфигурация: переименовать `.env.local`, перезапустить Vite — список задач работает, форма показывает «Не настроены переменные Supabase в .env.local», сетевых запросов к API нет; вернуть файл и перезапустить Vite.
11. Устаревший ответ: на Slow 3G открыть форму и сразу перейти к списку — в консоли нет ошибок, запрос отменён.
12. Регрессия: полный CRUD, «Отмена», удаление с подтверждением, фильтр по статусу, `/unknown`, `/tasks/missing`; после обновления страницы вернулись 6 демонстрационных задач (основные записи пока локальны).
13. Сборка: `npm run build`, `npm run preview` — форма читает справочник из Supabase, в Network нет `/demo/tags.json`.
14. Репозиторий: `git status` показывает миграцию, seed, `lib/supabase.ts`, сервис, `package.json`, lock-файл и `.env.example`, но не `.env.local`; в чистой копии `npm ci` и `npm run build` проходят после создания `.env.local`.

Коммит: 82e10ba Lab 5: add Supabase schema and reference data

## ЛР 6 — Авторизация и сохранение личных записей
- Подготовка (Шаг 1): состояние ЛР 5 зафиксировано коммитами `82e10ba` и `cb5de29`; `frontend/.env.local` исключён из Git правилом `*.local` (`git check-ignore -v frontend/.env.local`), `.env.example` содержит только имена `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY`
- Настройки Auth (Шаг 1; заполнить по Dashboard → Authentication):

| Параметр | Значение |
|---|---|
| Вход по email и паролю | разрешён |
| Подтверждение email | включено |
| Site URL | `http://localhost:5173` |
| Redirect URLs (локально) | `http://localhost:5173` |

  Пароли проверочных аккаунтов в Git и Moodle не записываются.
- Миграция `supabase/migrations/202611151200_tasks_owner_policies.sql` (ЛР 5 не изменялась): `owner_id` по умолчанию `auth.uid()`; `revoke all` у `anon` и `authenticated`, затем `grant select, insert, update, delete` только `authenticated`; четыре отдельные политики владельца (`tasks select own`, `tasks insert own`, `tasks update own`, `tasks delete own`); справочник `tags` и его публичный `SELECT` не затронуты
- Модель доступа: **`tags` читают все; `tasks` читает и изменяет только владелец** (SQL и описание совпадают, подробности — в README, раздел «Модель доступа»)
- `hooks/useAuth.ts`: состояния `checking` / `guest` / `authenticated`, `onAuthStateChange` (синхронный callback) и `getSession`, поздний начальный ответ не перезаписывает событие, `subscription.unsubscribe()` в cleanup
- `pages/AuthPage.tsx`: режимы «Вход» и «Регистрация», поля `email`, `password`, `pending`, `error`, `message`; `type="email"`, `autoComplete` `email` / `current-password` / `new-password`; `signUp` с `emailRedirectTo: window.location.origin`, при `data.session === null` — инструкция «Проверьте почту…»; `signInWithPassword`; кнопки блокируются на время запроса; email при ошибке не очищается; пароль не логируется
- `app/RequireAuth.tsx` (`Outlet`, статус при `checking`, `Navigate` на `/auth` для гостя), `/auth` публичный, вошедшего перенаправляет на `/tasks`; `AppLayout` показывает email и «Выйти» (`signOut({ scope: 'local' })`); обработка неизвестного адреса сохранена
- `services/tasks.ts`: `TaskRow`, `fromRow`, `toWrite` (без `id`, `owner_id`, `created_at`), `getTasks`, `createTask`, `updateTask`, `deleteTask`; `overrideTypes` для ответов
- `hooks/useTasks.ts`: список зависит от `session.user.id`; гость — запросов нет; при выходе и смене пользователя прежний список очищается до нового запроса; устаревшие ответы игнорируются; `reload` («Повторить») и `refresh` (после create/update/delete)
- `App.tsx`: `initialTasks` и `data/tasks.ts` удалены, обработчики асинхронные (`onCreate: Promise<string>`, `onUpdate` и `onDelete`: `Promise<void>`); `TaskForm` ожидает асинхронный `onSave`, добавлены `pending` и `submitError`; предметная валидация ЛР 3 и проверка справочника выполняются до запроса, «Отмена» ничего не отправляет, подтверждение удаления осталось перед `deleteTask`
- Удалено сообщение «данные хранятся только в памяти» из layout и стиль `.memory-note`
- Отклонения от методички:
  - имя миграции `202611151200_…` вместо `202609220001_…`: метка времени должна быть больше, чем у `202610242011_initial_schema.sql`, иначе порядок применения по имени файла нарушается;
  - импорты из `react-router` (как в проекте с ЛР 2), а не из `react-router-dom`;
  - `supabase` может быть `null` (решение ЛР 5): `useAuth` тогда даёт `guest`, `AuthPage` показывает ошибку настройки, сервисы используют `requireSupabase()`;
  - `updateTask` и `deleteTask` запрашивают `select('id')` и считают ноль затронутых строк ошибкой «Задача не найдена или недоступна» — одинаково для отсутствующей и для чужой строки;
  - ошибка перезагрузки списка после успешной записи показывается в списке с «Повторить», а не в форме — иначе возможен дубль при повторной отправке;
  - страницы `TaskDetailsPage` и `EditTaskPage` получают состояние загрузки (`TasksGate`): при ошибке загрузки показывается ошибка с повтором, а не «Задача не найдена».

Порядок применения новой миграции (SQL Editor, один раз, после ЛР 5): файл `202611151200_tasks_owner_policies.sql` целиком. Фактически применено: 17.11.2026, 9:45.

Проверка (по одному запросу в SQL Editor):
1. Права и RLS (ожидается `false, false, true, true, true, true, true, false` и `true / true` в `rowsecurity`):
```sql
select
  has_table_privilege('anon', 'public.tasks', 'select')          as anon_select_tasks,
  has_table_privilege('anon', 'public.tasks', 'insert')          as anon_insert_tasks,
  has_table_privilege('authenticated', 'public.tasks', 'select') as auth_select_tasks,
  has_table_privilege('authenticated', 'public.tasks', 'insert') as auth_insert_tasks,
  has_table_privilege('authenticated', 'public.tasks', 'update') as auth_update_tasks,
  has_table_privilege('authenticated', 'public.tasks', 'delete') as auth_delete_tasks,
  has_table_privilege('anon', 'public.tags', 'select')           as anon_select_tags,
  has_table_privilege('authenticated', 'public.tags', 'update')  as auth_update_tags;
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('tags', 'tasks');
```
2. Политики — пять: `tags are publicly readable` (`SELECT`, `anon` и `authenticated`) и четыре на `tasks` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, роль `authenticated`):
```sql
select tablename, policyname, cmd, roles from pg_policies
where schemaname = 'public' order by tablename, cmd;
select column_default from information_schema.columns
where table_schema = 'public' and table_name = 'tasks' and column_name = 'owner_id'; -- auth.uid()
```
3. До создания пользователей `tasks` пуста; строки и пользователи через SQL не добавляются.
4. Сборка: `cd frontend && npm ci && npm run build && npm run preview`.
5. Гость: открыть `/tasks`, `/tasks/new`, `/tasks/<любой id>` — перенаправление на `/auth`; обновить страницу на личном адресе — на мгновение виден только статус «Проверяем сессию…», данных нет.
6. Регистрация: слабый пароль — ошибка и email сохранён; при включённом подтверждении после регистрации сессии нет, показана инструкция; вход до подтверждения — понятная ошибка; неверный пароль — ошибка, email на месте.
7. Два аккаунта (A и B, пароли не записываются):
   1. A: создать две записи, обновить страницу, изменить одну, записать `id`; «Отмена» в форме не меняет запись;
   2. выйти — список очищается, `/tasks/:id` ведёт на `/auth`; войти снова — записи на месте;
   3. B: список A не виден; создать запись, обновить страницу; открыть `/tasks/<id A>` — «Задача не найдена»;
   4. временно, под сессией B (подставить `A_ID` из Dashboard → Authentication → Users и `A_TASK_ID`):
```ts
const sel = await supabase!.from('tasks').select('id').eq('owner_id', A_ID)
const upd = await supabase!.from('tasks').update({ title: 'Проверка' }).eq('id', A_TASK_ID).select('id')
const del = await supabase!.from('tasks').delete().eq('id', A_TASK_ID).select('id')
const ins = await supabase!.from('tasks').insert({
  owner_id: A_ID, tag_id: 'study', title: 'Подмена владельца',
  status: 'todo', due_date: '2026-12-01', priority: 'low',
})
console.log(sel.data, upd.data, upd.error, del.data, del.error, ins.error?.code, ins.error?.message)
```
   Ожидается: `[]`, `[]` и `null`, `[]` и `null`, `42501` и сообщение о нарушении политики строк. Проверочный код удалить до коммита; secret key и `service_role` не использовать;
   5. A: записи не изменены, запись B не видна; в Dashboard (Table Editor) строки обоих пользователей видны — это роль администратора и браузерным доступом не считается.
8. Ошибки: выключить сеть при загрузке списка — сообщение и «Повторить»; при сохранении — сообщение, черновик (название, описание) на месте, после возврата сети повторная отправка проходит; быстро дважды нажать «Сохранить» — одна запись; во время запроса кнопки «Сохранить», «Отмена» и «Удалить» недоступны.
9. Регрессия: создание, редактирование, отмена, удаление с подтверждением, фильтр по статусу, выбор тега из справочника (читается и без входа), `/unknown`; демонстрационных задач ЛР 2 нет, список нового аккаунта пуст.
10. Репозиторий: `git status` показывает миграцию, `hooks`, `services`, страницы, `README.md` и `docs/progress.md`, но не `.env.local`; в чистой копии `npm ci` и `npm run build` проходят после создания `.env.local`.

Коммит: 27c6833 Lab 6: add auth and persistent personal records

## ЛР 7 — Полный CRUD, связи и поиск
- Подготовка (Шаг 1): перед изменениями проверена ЛР 6 (вход, создание, перезагрузка, изменение и удаление записи, справочник, защищённые маршруты, два аккаунта), `npm run build` проходит; состояние зафиксировано коммитом 27c6833 и тегом `lab6-complete`; `.env.local` по-прежнему исключён из Git
- Сценарий темы (Шаг 1):

| Что | Значение |
|---|---|
| Основная таблица | `tasks` (личные задачи) |
| Связанная таблица | `tags` (публичный справочник, только чтение) |
| Параметры отбора | текст по названию и статус (обязательные); тег — третий, естественный для темы и показывающий связь |
| Удаление родителя | `restrict`: тег, на который ссылаются задачи, удалить нельзя; из интерфейса теги не удаляются и не изменяются |

- Миграция `supabase/migrations/202611271200_tasks_tag_fk_and_indexes.sql` (применённые миграции не изменялись; метка времени больше, чем у `202611151200_…`): внешний ключ `tasks_tag_id_fkey` пересоздан явно — `on update cascade on delete restrict` (по смыслу совпадает с ключом ЛР 5, теперь поведение записано в отдельной миграции); составной индекс `tasks_owner_status_idx (owner_id, status)` — под список «мои задачи со статусом»; `tasks_tag_id_idx` уже существовал с ЛР 5 (`create index if not exists` ничего не меняет) — он нужен фильтру по тегу и проверке `restrict`. Индекс под `ilike '%текст%'` не добавлялся: обычный B-tree с шаблоном, начинающимся с `%`, не помогает, а набор данных учебный
- Шаг 3 пропущен по условию методички: связанная таблица `tags` — публичный справочник. Внешний ключ проверяет только существование `id` тега; доступ к самой задаче по-прежнему определяют четыре политики владельца ЛР 6, дочерних личных таблиц нет, поэтому `owner_id` и `exists (...)` для родителя не нужны
- `types/task.ts`: в `Task` добавлено `tagName` (название тега из связи), `tag` по-прежнему хранит `id`; `TaskDraft = Omit<Task, 'id' | 'tagName'>` — название тега форма не редактирует
- `services/taskFilters.ts` (чистый модуль без клиента Supabase): `TaskFilters` (`query`, `status`, `tagId`), `emptyTaskFilters`, `MAX_QUERY_LENGTH = 100`, `normalizeFilters` (обрезка пробелов и длины), `hasActiveFilters`, `toIlikePattern` (экранирует `%`, `_`, `\`; `*` заменяет на `_`, потому что по документации PostgREST `*` в `like`/`ilike` — синоним `%`)
- `services/tasks.ts`: `TaskRow` с `tags: { id; name } | null`; `taskColumns` с `tags(id, name)` — один запрос вместо запросов за названием на карточку; `fromRow` преобразует вложенный объект в `tagName`, `tags: null` (и тег без названия) — явная ошибка, а не пустое название; `getTasks(filters, signal?)` добавляет только активные условия (`ilike`, `eq('status')`, `eq('tag_id')`), клиентского `owner_id` нет; `getTask(id)` (`maybeSingle`, не-uuid → `null` без запроса); `createTask` и `updateTask` возвращают сохранённую строку с тегом (`updateTask` ранее возвращал `void`), ноль затронутых строк по-прежнему ошибка; `deleteTask` без изменений по смыслу
- `services/errors.ts`: `explainError` — сеть (`status 0`), `23503` по `tasks_tag_id_fkey`, `23514` по `tasks_title_length` и `tasks_done_requires_description`, `42501`, `401`/`PGRST301`, `PGRST200`; остальное — текст ошибки базы
- `hooks/useTasks.ts`: `useTasks(userId, filters)`; результат хранится вместе с `userId` и объектом фильтров, поэтому ответ другого пользователя или других фильтров на экран не попадает; смена фильтров отменяет предыдущий запрос (`AbortController`) и отбрасывает его ответ по номеру; в состоянии `loading` есть `previous` — прежний список остаётся на экране приглушённым, после ошибки `previous` сбрасывается; `refresh` удалён. `hooks/useTask.ts` — одна задача по id: `loading` / `error` / `notFound` / `success`
- `components/TaskFiltersForm.tsx`: `value`, `pending`, `onApply`; черновик отдельно от применённых фильтров, `label` у всех полей, `type="search"` с `maxLength`, запрос только по «Применить»/Enter, «Сбросить» применяет `emptyTaskFilters` сразу, внешний сброс (из пустого результата) обновляет и поля панели; справочник тегов читает `useTags`, при его ошибке доступны поиск и статус. `components/TaskResults.tsx`, `EmptyList.tsx`, `EmptySearch.tsx` — «Записей пока нет» и «Совпадений нет» различаются; `components/SingleTaskGate.tsx` — состояния карточки и редактирования; `TasksGate` дополнен `previous`
- `pages/TasksPage.tsx` хранит применённые фильтры и вызывает `useTasks(userId, filters)`; `TaskDetailsPage` и `EditTaskPage` читают задачу через `useTask` (прямой адрес работает при любых фильтрах); `TaskCard` и карточка показывают `tagName`; `App.tsx` больше не хранит список и не перезагружает его; `TaskForm`, `NewTaskPage` и Auth/RLS/маршруты ЛР 6 не менялись
- Стили: панель фильтров, приглушённый список (`.is-stale`), пустые состояния; устаревший блок `.filter` ЛР 3 удалён
- Отклонения от методички:
  - тип фильтров и чистые функции вынесены в `services/taskFilters.ts` рядом с сервисом, а не в `tasks.ts`: их можно проверять без клиента Supabase;
  - вместо объяснения поведения `ilike` реализован буквальный поиск с экранированием (методичка допускает оба варианта); `*` заменяется на `_`, а не экранируется, потому что в PostgREST экранировать `*` нельзя;
  - список и фильтры перенесены из `App` на страницу списка, а карточка и редактирование читают задачу по id: при фильтрах в запросе БД нужная задача может не попасть в отфильтрованный список, и поиск по списку дал бы ложное «Задача не найдена»;
  - вместо отдельного `reloadTask` перед `navigate` `create` и `update` возвращают строку, полученную из БД тем же `select`, а карточка выполняет свой запрос при открытии: на экране ответ базы, а не черновик, и нет второго запроса, сбой которого после уже выполненной записи выглядел бы как отказ сохранения (дубль при повторной отправке — то же решение, что в ЛР 6);
  - внешний ключ и индекс `tasks_tag_id_idx` уже были в ЛР 5: миграция ЛР 7 делает поведение явным, а новый индекс — только `tasks_owner_status_idx`;
  - при обрыве сети `supabase-js` повторяет GET три раза (паузы 1, 2, 4 с), поэтому ошибка списка появляется примерно через 7 секунд; POST, PATCH и DELETE не повторяются, ошибка сохранения видна сразу.

Запуск и проверка интерфейса: `npm run preview` показывает папку `dist`, а не исходники. Если после наложения изменений на странице `/tasks` остался интерфейс ЛР 6 (только выпадающий список «Статус» и «Сбросить фильтр», в карточках `Тег: home` вместо названия), значит `dist` старый: выполнить `npm run build` (при ошибке `tsc -b` сборка прерывается и `dist` не обновляется), затем `npm run preview` и `Ctrl+F5`. Все файлы проекта должны быть на месте: `git status` не должен показывать удалённых (` D`) файлов.

Порядок применения новой миграции (SQL Editor, один раз, после ЛР 6): файл `202611271200_tasks_tag_fk_and_indexes.sql` целиком; повторный запуск безопасен. Фактически применено: 01.12.2026, 9:35.

Проверка миграции (по одному запросу в SQL Editor):
1. Внешние ключи `tasks` (ожидается две строки: `tasks_owner_id_fkey` — `a`, `c`; `tasks_tag_id_fkey` — `c`, `r`, то есть `on update cascade`, `on delete restrict`):
```sql
select conname, confupdtype, confdeltype
from pg_constraint
where conrelid = 'public.tasks'::regclass and contype = 'f'
order by conname;
```
2. Индексы (ожидается четыре: `tasks_owner_id_idx`, `tasks_owner_status_idx`, `tasks_pkey`, `tasks_tag_id_idx`):
```sql
select indexname from pg_indexes
where schemaname = 'public' and tablename = 'tasks'
order by indexname;
```
3. Повторно выполнить файл миграции целиком — без ошибок, проверки 1 и 2 дают тот же результат.
4. Поведение `restrict` (сначала создать в приложении хотя бы одну задачу с тегом «Учёба»; запросы выполнять по одному):
```sql
select count(*) from public.tasks where tag_id = 'study';   -- больше 0
delete from public.tags where id = 'study';                 -- ожидается ошибка 23503
select id, name from public.tags order by id;               -- пять строк, study на месте
```
Ожидаемая ошибка: `update or delete on table "tags" violates foreign key constraint "tasks_tag_id_fkey" on table "tasks"`. Если первый запрос вернул 0, `delete` пройдёт — тогда выполнить `seed.sql` (UPSERT вернёт тег). Интерфейс тег удалить не может: у `authenticated` в `tags` только `SELECT`.
5. Права и политики ЛР 6 не изменились: проверки 1–2 из раздела ЛР 6 дают прежний результат.

Проверка приложения (`cd frontend && npm ci && npm run build && npm run dev`; DevTools → Network, фильтр `rest/v1/tasks`, параметры запроса смотреть в виде декодированного текста; два аккаунта A и B, пароли не записываются):
1. Данные: под A создать четыре задачи: «Подготовить отчёт по ЛР 7» (Запланировано, Учёба), «Сдать ЛР 7» (В работе, Учёба), «Купить продукты» (Готово, Дом, описание «Куплено»), «Скидка 50% — проверка» (Запланировано, Личное). После каждого сохранения открывается карточка, в строке «Тег» — название (например, «Учёба», а не `study`); обновление страницы (F5) оставляет карточку на месте.
2. Список без фильтров: в Network один `GET /rest/v1/tasks?select=…tags(id,name)&order=created_at.desc`, без параметров `title`, `status`, `tag_id` и без запросов к `tags` для каждой карточки; в карточках «Тег: Учёба» и т. д. (названия, не коды); счётчик «Всего задач: 4». В `npm run dev` рядом может быть отменённый (`canceled`) дубль первого запроса — это StrictMode запускает эффект дважды; в `npm run preview` его нет.
3. Первый параметр (текст): ввести «отчёт» — пока не нажато «Применить», новых запросов нет; нажать — в запросе `title=ilike.%отчёт%`, одна карточка, «Найдено задач: 1»; регистр не важен («ОТЧЁТ» находит ту же запись; если для кириллицы это не так, выполнить `show lc_ctype;` — для `ILIKE` нужна UTF-8 локаль базы, а не `C`).
4. Второй параметр (статус): сбросить, выбрать «Готово» — `status=eq.done`, «Купить продукты». Затем статус «Все» и тег «Учёба» — `tag_id=eq.study`, две задачи.
5. Сочетание: текст «ЛР», статус «В работе», тег «Учёба» — один запрос с тремя условиями, «Сдать ЛР 7». Текст «ЛР» со статусом «Готово» — «Совпадений нет» (не «Записей пока нет»), есть «Сбросить фильтры».
6. Сброс: «Сбросить фильтры» в пустом результате — поля панели очищены, снова четыре карточки; «Сбросить» в панели делает то же. На Slow 3G до ответа виден «Загружаем задачи…», а не «Совпадений нет»; при повторном применении прежний список приглушён, потом заменяется.
7. Спецсимволы: «50%» находит только «Скидка 50% — проверка»; «%» — тоже только её; «_» — «Совпадений нет» (в названиях нет подчёркивания). Звёздочка по документации PostgREST — шаблон, поэтому заменяется на «любой один символ» (этот пункт проверяет и саму замену на живой БД): «ЛР*» находит обе задачи про ЛР 7 («ЛР » с пробелом), а «Подготовить*ЛР» ничего не находит — как «любая последовательность» `*` не работает.
8. Пустое состояние: под B (записей нет) — «Записей пока нет» с кнопкой «Создать задачу»; в панели фильтров B текст «отчёт» — «Совпадений нет».
9. Прямое открытие: скопировать адрес карточки «Купить продукты», в списке выбрать другой статус, открыть адрес в новой вкладке — карточка открывается; F5 на `/tasks/<id>` и `/tasks/<id>/edit` работает; `/tasks/missing` (запроса в Network нет) и `/tasks/<случайный uuid>` — «Задача не найдена».
10. Обновление: открыть «Сдать ЛР 7» → «Редактировать», выбрать тег «Работа», статус «Готово» без описания — ошибка формы до запроса; добавить описание, сохранить — в Network `PATCH` по `id`, затем `GET` этой задачи; на карточке «Тег: Работа»; после F5 значение то же; фильтр «Работа» находит задачу. «Отмена» ничего не сохраняет.
11. Сеть при сохранении: форма создания, ввести название, срок, выбрать тег; DevTools → Network → Offline; «Сохранить» — сообщение «Не удалось создать задачу: нет связи с сервером…», поля на месте, кнопка снова активна; вернуть Online, «Сохранить» — создана одна запись.
12. Сеть при загрузке: Offline, «Применить» — примерно через 7 секунд сообщение с «Повторить», прежний список не показан; Online, «Повторить» — список загружен.
13. Двойное нажатие: быстро дважды нажать «Сохранить» (или Enter и клик) — в Network один `POST`, создана одна строка; пока идёт запрос, «Сохранить» и «Отмена» недоступны.
14. Внешний ключ через интерфейс: в форме создания выбрать тег «Здоровье» (задач с ним ещё нет), в SQL Editor выполнить `delete from public.tags where id = 'health';`, нажать «Сохранить» — «выбранный тег не найден в справочнике. Нажмите «Обновить справочник»…», текст формы сохранён. Выполнить `seed.sql`, «Обновить справочник», «Сохранить» — запись создана.
15. Два аккаунта: под B список A не виден, поиск и фильтры B показывают только записи B; `/tasks/<id A>` и `/tasks/<id A>/edit` — «Задача не найдена». Временно (под сессией B, `A_ID` и `A_TASK_ID` из Dashboard → Authentication → Users и Table Editor):
```ts
const sel = await supabase!.from('tasks').select('id, tags(id, name)').eq('owner_id', A_ID)
const upd = await supabase!.from('tasks').update({ title: 'Проверка' }).eq('id', A_TASK_ID).select('id')
const del = await supabase!.from('tasks').delete().eq('id', A_TASK_ID).select('id')
console.log(sel.data, upd.data, upd.error, del.data, del.error)
```
Ожидается: `[]`, `[]` и `null`, `[]` и `null`. Проверочный код и чужие `id` удалить до коммита (`git diff` без `console.log`); `secret key` и `service_role` не использовать. Под A записи не изменены.
16. Регрессия ЛР 2–6: вход, выход, защищённые маршруты (гость на `/tasks…` попадает на `/auth`), список очищается при смене аккаунта, выбор тега из справочника («Повторить», «Обновить справочник»), создание, редактирование, подтверждение удаления, `/unknown`.
17. Сборка и репозиторий: `npm run build`, `npm run lint`, `npm run preview`; `git status` показывает миграцию, `taskFilters.ts`, `errors.ts`, `useTask.ts`, новые компоненты, страницы, `README.md` и `docs/progress.md`, но не `.env.local`; в чистой копии `npm ci` и `npm run build` проходят после создания `.env.local`, вход, CRUD, оба фильтра, сброс и обрыв сети при сохранении повторяются.

Коммит: 14c39a3 Lab 7: complete database workflow and filters

## ЛР 8 — Node API и экран сводки
- Подготовка (Шаг 1): перед изменениями проверен frontend ЛР 7 (`npm run build`, вход, CRUD, фильтры); отдельный пакет `backend` создан в корне репозитория, зависимости frontend не менялись
- Backend (`backend/`): Express 5, `cors`, TypeScript (ESM, `strict`), `tsx` для разработки. Команды: `npm run dev` (порт 3000), `npm run typecheck`, `npm test` (сборка + `node --test`), `npm run build`, `npm start` (запускает `dist/index.js`). `backend/package-lock.json` создаётся командой `npm install` и коммитится; `.env` в Git не добавляется, образец — `backend/.env.example` (`PORT`, `FRONTEND_ORIGIN`)
- Файлы: `src/summary.ts` (чистая функция `calculateTaskSummary(items, today)`), `src/validation.ts` (`parseSummaryBody`, проверка JSON во время выполнения), `src/errors.ts` (`HttpError`), `src/app.ts` (`createApp`: CORS → `express.json({ limit: '100kb' })` → маршруты → 404 → обработчик ошибок), `src/index.ts` (чтение `PORT`/`FRONTEND_ORIGIN`, запуск). Приложение отделено от запуска, чтобы HTTP-тесты работали на свободном порту
- Маршруты: `GET /api/health` → `{status:'ok'}`; `POST /api/summary/tasks` → `{data:{active,completed,overdue}}`. Ошибки в одном конверте `{error:{code,message}}`: 400 (валидация и неверный JSON), 404 (неизвестный маршрут или вид сводки), 413 (тело > 100 КБ), 500 (без stack trace). Контракт — `docs/api.md`
- Предметное правило: просрочена только незавершённая задача со сроком строго раньше сегодняшней даты (по UTC); срок «сегодня» и завершённые задачи не считаются. Лимиты: до 500 элементов, срок — реальная дата `YYYY-MM-DD` или `null`; лишние поля отбрасываются
- Frontend: `services/summary.ts` (`getTaskSummary`: отправляет только `status` и `dueDate`, адрес из `VITE_API_BASE_URL`, проверка формы ответа, понятная ошибка при остановленном API), `hooks/useTaskSummary.ts` (состояния: не рассчитано / считаем / результат / ошибка; защита от устаревших ответов и отмена при уходе со страницы), `components/TaskSummaryPanel.tsx` (кнопка «Рассчитать» блокируется на время запроса; числа помечаются устаревшими, если список изменился), панель подключена в `pages/TasksPage.tsx`. Переменная добавлена в `frontend/.env.example` и `vite-env.d.ts`
- Что НЕ менялось: Supabase, миграции, Auth, CRUD, фильтры ЛР 7. API не получает токен и не читает БД; сводка считается по задачам текущего списка с учётом фильтров

Автоматические проверки (выполнены при подготовке работы):
1. `backend`: тесты чистой функции (пустой набор; срок «сегодня» не просрочен; завершённая задача исключена; `null`; границы дня, месяца и года) и валидации (не объект, нет `items`, > 500 элементов, неверные статус и дата, `2026-02-30`, 10 000 символов вместо даты) — 13 тестов проходят; сборка `tsc` без ошибок
2. `frontend`: `tsc -b` и `eslint .` без ошибок; сервис `summary.ts` проверен с подменённым `fetch` (успех, 400 с сообщением, не-JSON ответ, обрыв сети, отмена, неожиданная форма ответа, не задан `VITE_API_BASE_URL`; в теле запроса нет `id`, `title` и других полей)
3. HTTP-тесты `backend/src/http.test.ts` (200, пустой набор, 400 по полям, 400 по неверному JSON и без `Content-Type`, 413, 404 для вида сводки, маршрута и метода, CORS и preflight, CORS-заголовки у ответа с ошибкой) написаны и запускаются командой `npm test` после `npm install`

Ручная проверка (`cd backend && npm install && npm test && npm run dev`; во втором терминале `cd frontend && npm run dev`; DevTools → Network):
1. Health: `http://localhost:3000/api/health` — `{"status":"ok"}` и больше ничего (нет значений окружения)
2. Сводка: на `/tasks` нажать «Рассчитать» — в Network один `POST /api/summary/tasks` (статус 200), в Payload только `status` и `dueDate`; на экране «Активные / Выполнены / Просрочены» совпадают с карточками
3. Изменение данных: «Редактировать» задачу (например, статус «Готово»), вернуться к списку — сводка снова «ещё не рассчитана»; «Рассчитать» — числа изменились. Применить фильтр — прежние числа приглушены и помечены устаревшими
4. Пустой набор: фильтр без совпадений (или аккаунт без задач) → «Рассчитать» — три нуля, ответ 200
5. Граница срока: задача со сроком «сегодня» (по UTC) не попадает в «Просрочены», задача со вчерашним сроком — попадает; завершённая просроченная — не попадает
6. Неверное тело (curl или DevTools): `curl -i -X POST localhost:3000/api/summary/tasks -H "Content-Type: application/json" -d "{\"items\":[{\"status\":\"x\",\"dueDate\":null}]}"` — 400 `VALIDATION_ERROR`; `-d "{"` — 400 JSON, а не HTML; без `Content-Type` — 400
7. Маршруты: `GET /api/unknown` и `POST /api/summary/unknown` — 404 с конвертом `error`
8. Остановить backend (`Ctrl+C`): «Рассчитать» — сообщение «API сводки недоступен…», в Network `ERR_CONNECTION_REFUSED`; список, создание, редактирование и удаление через Supabase работают
9. CORS: в Network у запроса есть `Access-Control-Allow-Origin: http://localhost:5173`; при открытии frontend через `npm run preview` (порт 4173) без `FRONTEND_ORIGIN` браузер сообщает CORS error — это ожидаемо, нужно добавить origin
10. Сборка и репозиторий: `backend`: `npm run typecheck`, `npm test`, `npm run build`, `npm start`; `frontend`: `npm run build`, `npm run lint`; `git status` показывает `backend/` (с `package-lock.json`, без `.env`, `node_modules`, `dist`), `docs/api.md`, новые файлы frontend, `README.md`, `docs/progress.md`, но не `.env.local`

Коммит: ce965e1 Lab 8: add summary API

## ЛР 9 — React, Node и Supabase в одном сценарии
- Подготовка (Шаг 1): перед изменениями backend собирался, 24 теста ЛР 8 проходили; в `backend` добавлен `@supabase/supabase-js` (`^2.118.0`, та же версия, что во frontend), `package.json` и `package-lock.json` обновлены; `backend/.env.example` содержит только имена `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `FRONTEND_ORIGIN`, `PORT`; реальный `backend/.env` в Git не добавляется (`.gitignore`). `src/config.ts` проверяет обязательные переменные при старте (сообщение называет переменную, но не значение) и отказывается запускаться с secret key или `service_role` в `SUPABASE_PUBLISHABLE_KEY`. Скрипты `dev` и `start` читают `.env` сами (`--env-file-if-exists`), `prebuild` очищает `dist`, `npm test` запускает все `dist/**/*.test.js`
- Токен из frontend (Шаг 2): `frontend/src/services/api.ts` — `apiFetch(path, accessToken, init)` и `ApiError`. Токен берётся из актуальной `Session` (`App.tsx` → `auth.session.access_token`), отдельно не кэшируется и не попадает в URL, `localStorage`, журнал и текст ошибки; заголовок `Authorization` выставляется последним и не может быть подменён вызывающим кодом. `401` → «Сессия истекла. Войдите заново.» (`SessionExpiredNotice`, кнопка «Войти заново»); обрыв сети → `ApiError` со статусом 0 и понятным текстом
- Проверка токена на сервере (Шаг 3): `src/auth.ts` — `createRequireUser`: форма заголовка (`Bearer ` + токен), затем `auth.getUser(token)` через Auth-клиент без сессии (`src/supabase.ts`), `{ token, userId }` кладётся в `res.locals.auth` только на время запроса. Отказ — всегда `401` без различия причин; техническая причина пишется в журнал без токена. Недоступность Supabase Auth — не `401`, а `500`: иначе пользователю сообщили бы об истёкшей сессии из-за сетевого сбоя
- Клиент запроса (Шаг 4): `createUserClient(settings, token)` создаётся внутри обработчика с `accessToken: async () => token`, `persistSession/autoRefreshToken/detectSessionInUrl: false`; глобальных переменных токена и `setSession` нет
- Runtime-схема (Шаг 5): `parseCreateTask` в `src/validation.ts` возвращает новый объект только с известными полями (`tagId`, `title`, `description`, `status`, `dueDate`, `priority`). `owner_id`, `id`, `created_at` во входном контракте нет; любое неизвестное поле, включая `owner_id`, даёт `400` с `fields`. Строки обрезаются, длина названия считается в символах (как `char_length` в БД), даты проверяются как реальные календарные, правило «у завершённой задачи есть описание» повторяет `CHECK` из БД
- POST основной сущности (Шаг 6): `POST /api/tasks` → `requireUser` → разбор тела → валидация → `insertTask` клиентом запроса; `owner_id` — из проверенного `user.id`, `WITH CHECK` из ЛР 6 подтверждает совпадение; ответ `201` с тем же `select`, что у прямых запросов frontend (`tags(id, name)`). `mapSupabaseError` (`src/supabaseErrors.ts`): `23514`/`23503`/`22*`/`23502` → `400` с полем, `23505` → `409`, `42501` → `404`, `PGRST301–303` → `401`, всё остальное (сеть, 5xx, неизвестный код) → `500` с записью кода и сообщения в журнал
- Форма (Шаг 7): в `services/tasks.ts` прямая вставка заменена на `createTaskViaApi(draft, accessToken)`. Поле тега во frontend называется `tag`, а в контракте API — `tagId`, поэтому тело собирается явно (отправка `draft` как есть была бы отклонена как неизвестное поле). `TaskForm` показывает ошибки полей из `fields`, при `401` — уведомление о сессии; при любой ошибке черновик остаётся, кнопка разблокируется. Чтение, изменение и удаление по-прежнему прямые запросы под RLS
- Сводка (Шаги 8–9): `POST /api/summary/:kind` удалён (вместе с `parseSummaryBody` и его тестами); `GET /api/summary?from&to` защищён `requireUser`, `parseDateRange` проверяет обе даты, `from ≤ to`, период ≤ 366 дней и отклоняет посторонние параметры (`userId` и т. п.). `loadAllTasksForSummary` читает страницы по 500 с `order('id')` (без устойчивого порядка страницы могут пересекаться), заканчивает на неполной странице, ограничен 50 000 строками. Считает та же чистая `calculateTaskSummary`. Frontend: `services/summary.ts` (GET по периоду), `hooks/useTaskSummary.ts`, `components/TaskSummaryPanel.tsx` (даты «С»/«По», расчёт при открытии и по кнопке, состояния «считаем / результат / ошибка / сессия истекла», отмена и отбрасывание устаревших ответов)
- Ошибки (Шаг 10): один формат `{error:{code,message,fields?}}`; `409` не создаётся искусственно: в `tasks` нет `UNIQUE`, поэтому он только переведён из `23505`. Запрос без токена получает `401` раньше, чем `400`/`413` (разбор тела стоит в маршруте после `requireUser`)
- Что НЕ менялось: схема БД, миграции, политики RLS, `useAuth`, чтение/изменение/удаление задач, справочник тегов, фильтры ЛР 7. Новых миграций нет: правила БД из ЛР 5–7 уже закрепляют длину, статусы, описание и связь с тегом
- Отличия от примеров методички: `createRequireUser(verify)` вместо модульной функции (проверяющий клиент создаётся из конфигурации); устойчивый порядок страниц; `tagId` вместо `tag`; неизвестные поля → `400`

Автоматические проверки (выполнены при подготовке работы):
1. `backend`: `tsc --noEmit` без ошибок; `npm test` — 61 тест проходит. Состав: валидация создания (нормализация, `owner_id`/`id`/`created_at`/`__proto__`, границы названия 3/100 в символах, enum, дата, правило «done требует описание»), период (включаемые границы, 366 дней, лишние параметры), разбор заголовка `Authorization`, конфигурация (обязательные переменные, отказ от `sb_secret_`/`service_role`, значения не попадают в сообщение), маппинг ошибок Supabase (`400/401/404/409/500`, внутренности не уходят клиенту)
2. Интеграционные HTTP-проверки (`src/tasks-api.test.ts`): настоящий `createApp` и настоящий `supabase-js` обращаются к двойнику Supabase (`src/test-support/fakeSupabase.ts`: `GET /auth/v1/user` и PostgREST `/rest/v1/tasks` с моделью RLS ЛР 6). Проверено: `401` без токена, при неверной форме и со случайной строкой (без обращения к данным, без stack trace); `201` и владелец из токена; один и тот же токен в проверке и в запросе к данным, publishable key в `apikey`; токена нет ни в ответах, ни в журнале; `owner_id` в теле → `400`, записи нет; неизвестный тег → `400`, не `500`; `413` для вошедшего и `401` без токена; сводки A и B различаются; границы периода включаются; сводка по 1203 и ровно 1000 строкам (3 запроса) учитывает все строки; 20 раундов одновременных запросов A и B не смешивают контексты; недоступность БД и Auth → `500`; удалённый `POST /api/summary/...` → `404`; CORS с `Authorization`
3. Проверка чувствительности: в копии `dist` фабрика клиента временно заменена общим клиентом с глобальным токеном — тест параллельных запросов падает (остальные проходят)
4. Собранный сервер (`node dist/index.js`): без переменных — выход с кодом 1 и именами переменных; с `sb_secret_…` — отказ; с корректными — `health` 200, `GET /api/summary` и `POST /api/tasks` без токена 401, с токеном 201 и 200
5. `frontend`: `tsc -b` и `eslint .` без ошибок; `apiFetch`, `getTaskSummary`, `validatePeriod`, `defaultPeriod` проверены с подменённым `fetch` (11 проверок: заголовки, `401`, `400` с полями, `500`, не-JSON ответ, обрыв сети, отмена, неверная форма ответа)

Не выполнялось при подготовке: `vite build` (в среде проверки нет нативной зависимости сборщика для этой ОС — выполните `npm run build` локально) и любые обращения к настоящему проекту Supabase. Двойник Supabase не заменяет проверку RLS на настоящем проекте.

Ручная проверка (два тестовых аккаунта A и B и третий одноразовый C; `cd backend && npm run dev`, во втором терминале `cd frontend && npm run dev`; токены не сохранять и не коммитить):
1. Health: `curl -i http://localhost:3000/api/health` — `200 {"status":"ok"}`
2. Без токена: `curl -i -X POST http://localhost:3000/api/tasks` и `curl -i "http://localhost:3000/api/summary?from=2026-12-01&to=2026-12-31"` — оба `401 UNAUTHORIZED`
3. Случайная строка: добавить `-H "Authorization: Bearer abc"` — `401`, в теле нет stack trace
4. Войти как A, создать задачу на `/tasks/new`; в Network найти `POST http://localhost:3000/api/tasks` — статус `201`, в Request Headers есть `Authorization: Bearer …` (на скриншоте токен закрасить), в Payload нет `owner_id`, а есть `tagId`; в ответе `owner_id` равен id аккаунта A
5. Обновить страницу; в Supabase Table Editor проверить строку (`owner_id` = id аккаунта A, Authentication → Users)
6. Панель «Сводка» у A: запрос `GET /api/summary?from=…&to=…` со статусом `200`; числа сверить с карточками списка за тот же период (срок «сегодня» не просрочен, завершённые не считаются)
7. Войти как B, создать другую задачу, получить отдельную сводку: записей A нет ни в списке, ни в сводке
8. Подмена владельца: в Network у `POST` из сессии B выбрать Copy → Copy as cURL, добавить в JSON `"owner_id":"<id аккаунта A>"`, выполнить в терминале — `400` с `fields.owner_id`, новой строки в таблице нет (RLS ЛР 6 дополнительно не пропустила бы такую вставку)
9. Параллельные контексты: окно A и приватное окно B; почти одновременно нажать «Сохранить» и «Рассчитать» в обоих; в таблице у каждой новой строки владелец своего окна, сводки не перепутаны
10. Недействительная сессия: войти как C (без задач), в Dashboard → Authentication → Users удалить C, не выходя из приложения, нажать «Сохранить» — форма показывает «Сессия истекла. Войдите заново.» и кнопку «Войти заново», введённые значения на месте (токен ещё не истёк по сроку, но `getUser` видит, что пользователя нет; декодирование payload этого бы не заметило)
11. Остановить backend: «Сохранить» показывает «API недоступен…», черновик остаётся; редактирование и удаление существующей задачи через Supabase работают
12. Ошибка БД: cURL из пункта 8 с `"tagId":"no-such-tag"` вместо `owner_id` — `400`, `fields.tagId`, в ответе нет имён ограничений БД
13. Уборка: удалить созданные задачи через интерфейс; временные скриншоты и cURL с токенами не хранить
14. Сборка и репозиторий: `backend`: `npm run typecheck`, `npm test`, `npm run build`, `npm start`; `frontend`: `npm run build`, `npm run lint`; `git status` показывает `backend/package-lock.json`, `backend/src/*`, `docs/api.md`, изменённые файлы frontend, `README.md`, `docs/progress.md`, но не `backend/.env` и не `frontend/.env.local`

Коммит: 92aa1eb Lab 9: connect Node API to Supabase

## ЛР 10 — Публикация full-stack приложения
- Контрольная сборка (Шаг 1): `npm ci` по lock-файлам в обоих пакетах. **Найдена и исправлена ошибка:** `backend/src/validation.ts` заканчивался 137 нулевыми байтами (`\0`, остаток неудачного сохранения файла), из-за чего не выполнялись ни `npm run typecheck`, ни `npm test`, ни `npm run build` (`TS1127: Invalid character`). Нулевые байты удалены, остальное содержимое файла не менялось; в других файлах `backend/src`, `frontend/src`, `docs`, `supabase` таких байтов нет. После этого: `typecheck` без ошибок, `npm test` — 65 тестов проходят (61 из ЛР 9 + 4 новых на конфигурацию), `npm run build`, `npm start`; `frontend`: `npm run lint` без замечаний, `npm run build`, `npm run preview`
- Порт и интерфейс (Шаг 2): `backend/src/config.ts` принимает `PORT` как целое 1–65535 (порт 0 больше не допускается), добавлена переменная `HOST` (по умолчанию `0.0.0.0`); `src/index.ts` вызывает `app.listen(port, host)` и пишет `API is listening on <host>:<port>`. Production-порт нигде не зашит. `GET /api/health` по-прежнему возвращает только `{ "status": "ok" }`. `npm start` = `node --env-file-if-exists=.env dist/index.js`: `tsx` (devDependency) не нужен; в `package.json` добавлено `engines.node >= 22.9`
- CORS (Шаг 3): `FRONTEND_ORIGIN` стал **обязательным** (раньше при его отсутствии молча использовался `http://localhost:5173`). Каждое значение проверяет `isExactOrigin`: схема `http(s)` + хост (+ порт), без пути, слэша на конце, `*`, без схемы и с заглавными буквами в хосте; сообщение называет переменную, но не печатает значение. Методы `GET`, `POST` (+ `OPTIONS`) и заголовки `Authorization`, `Content-Type` соответствуют контракту (маршрутов `PATCH`/`DELETE` в Node нет, они идут напрямую в Supabase). `origin: true` и `*` не используются; `requireUser` по-прежнему обязателен
- Хостинг как код (Шаги 4, 6): `render.yaml` описывает web service (`rootDir: backend`, `npm ci && npm run build`, `npm start`, `healthCheckPath: /api/health`, `NODE_VERSION`) и static site (`rootDir: frontend`, `staticPublishPath: dist`, rewrite `/*` → `/index.html`). Значения переменных помечены `sync: false` и в Git не попадают. Для Netlify/Cloudflare Pages добавлен `frontend/public/_redirects`
- Build-time значения (Шаг 5): `frontend/src/services/api.ts` нормализует `VITE_API_BASE_URL` (убирает `/` и случайный `/api` на конце, чтобы не получить `/api/api/...`); тексты ошибок переписаны для production («Сервер API недоступен. Проверьте подключение к интернету…», «Приложение собрано без адреса API…») вместо «запустите backend, `npm run dev`»; `frontend/.env.example` и `backend/.env.example` объясняют разницу build-time и runtime и содержат production-образцы
- Схема Supabase (Шаг 7): состав и порядок миграций не менялись (`202610242011_initial_schema` → `seed.sql` → `202611151200_tasks_owner_policies` → `202611271200_tasks_tag_fk_and_indexes`); `seed.sql` вставляет только справочник `tags`, строк в `auth.users` и личных записей в SQL нет. Новых миграций ЛР 10 не добавляет
- Auth URLs (Шаг 8): в `docs/deployment.md` описаны Site URL и Redirect URLs (точный `https://<frontend>`, т. к. `emailRedirectTo` = `window.location.origin` без слэша, `https://<frontend>/**` и localhost для разработки); синтаксис wildcard сверен с документацией Supabase (`**` — любая последовательность символов, `*` — без `.` и `/`)
- Секреты (Шаг 11): в исходниках, во всей истории Git (`git rev-list --all`) и в отслеживаемых файлах нет `sb_secret_…`, JWT с ролью `service_role` и значений ключей из локальных `.env`/`.env.local` (сравнение по значению, значения не выводились); `.env`, `.env.local`, `dist`, `node_modules` в Git не отслеживаются; единственный `console.log` — служебная строка запуска. Строки `localhost` и `sb_secret_` в bundle — код библиотеки `supabase-js`, а не настройки. `npm audit` для production-зависимостей: backend — 0 уязвимостей; frontend — 1 (high: `react-router` 8.0.0–8.5.0, относится к SSR и `turbo-stream`, которые SPA не использует), исправлено `npm audit fix`: `react-router` 8.4.0 → 8.5.5 в пределах `^8.4.0`, изменился только `package-lock.json`; после этого `npm ci`, `lint`, `build` проходят, 0 уязвимостей
- Инструменты проверки: `scripts/check-dist.mjs` (+ `npm run check:dist` во frontend) проверяет `dist`: нет настоящих secret key и JWT `service_role`, нет адресов разработки (`localhost`/`127.0.0.1` с портами 3000, 4173, 5173), при `--api` — ожидаемый адрес API на месте. `scripts/smoke.mjs` проверяет публичную систему без входа: HTTPS, `/api/health` (ровно `{"status":"ok"}`), `401` без токена и с выдуманным токеном, CORS preflight со своим и чужим origin, главную страницу, прямой переход на внутренний маршрут (SPA fallback) и bundle
- Документация (Шаг 12): `README.md` (раздел «Публикация»), `docs/deployment.md` (новый), `docs/api.md` (правило базового URL, CORS, переменные), `.env.example` обоих пакетов

Автоматические и локальные проверки (выполнены при подготовке работы):
1. `backend`: `typecheck`, `npm test` (65 из 65), `npm run build`; собранный сервер (`node dist/index.js`): `health` — 200, `GET /api/summary` и `POST /api/tasks` без токена — 401, неизвестный маршрут — 404 в формате `{error}`
2. Режим «как на хостинге» (`PORT=10000`, `FRONTEND_ORIGIN=https://tracker.example.com`): preflight с этого origin — `204` и `Access-Control-Allow-Origin` равен origin, методы `GET,POST`, заголовки `Content-Type,Authorization`; preflight с чужого origin и с `http://localhost:5173` — без `Access-Control-Allow-Origin`
3. Отказ при неверной настройке (код выхода 1, значение в сообщении не печатается): `FRONTEND_ORIGIN` со слэшем на конце, `*` или отсутствующий; `PORT=0`, `PORT=abc`
4. `frontend`: `npm ci` с нуля, `lint`, `build`; production-сборка с публичными значениями (`VITE_API_BASE_URL` с лишним `/api/` на конце) — `check-dist` проходит; локальная сборка с `.env.local` (`http://localhost:3000`) — `check-dist` **ожидаемо не проходит**
5. Репетиция `smoke.mjs` на своей машине (собранный backend + `vite preview`): проходят health, CORS, главная, SPA fallback и bundle; статика без fallback даёт `✗` с `404` на внутреннем маршруте. Проверка `401` с выдуманным токеном в среде подготовки вернула `500`, потому что из неё недоступен `*.supabase.co`, и сервер по задуманной логике (сбой проверки ≠ плохой токен) ответил 500; ветку `401` покрывают интеграционные тесты с двойником Supabase

**Не выполнялось при подготовке** (требует аккаунтов хостинга и Supabase, поэтому отмечается автором после выполнения): публикация сервисов, ввод переменных на платформе, настройка Supabase Auth Site URL/Redirect URLs, проверка с реальным Supabase, ручной сценарий в чистом сеансе и на втором устройстве. Двойник Supabase и локальная репетиция не заменяют проверку на настоящих сервисах.

Сценарий демонстрации и чек-лист (отметьте после выполнения; токены, пароли и скриншоты с токенами не хранить):
- [ ] Backend опубликован; `https://<backend>/api/health` → `200 {"status":"ok"}`; ошибка `502` не возникает (проверены `PORT`, `0.0.0.0`, `npm start`, `dist`)
- [ ] Frontend опубликован; в Environment static site заданы три `VITE_*`; после смены адреса API сделан redeploy
- [ ] `FRONTEND_ORIGIN` = адрес frontend (без слэша), сервис перезапущен
- [ ] Supabase Auth: Site URL и Redirect URLs указывают на публичный frontend
- [ ] `node scripts/smoke.mjs --frontend … --api …` — все проверки `✓`
- [ ] Чистый сеанс (приватное окно): внутренний URL `/tasks/123` открывается напрямую (для гостя → `/auth`), не 404 хостинга
- [ ] Регистрация нового аккаунта; ссылка из письма ведёт на публичный frontend, а не на localhost; вход
- [ ] Создание задачи: в Network `POST https://<backend>/api/tasks` → `201` (в Payload нет `owner_id`); после перезагрузки задача на месте; в Supabase Table Editor строка с `owner_id` аккаунта A
- [ ] Открыть карточку, изменить задачу, связь с тегом, два фильтра
- [ ] Сводка: `GET https://<backend>/api/summary?from=…&to=…` → `200`, 2–3 показателя сверены со списком
- [ ] Второй аккаунт B: записей A нет ни в списке, ни в сводке
- [ ] Удалить запись, выйти; `/tasks` без входа ведёт на `/auth`
- [ ] Те же шаги на телефоне или другом компьютере (в сборке нет localhost, оба сервиса по HTTPS)
- [ ] Ошибки: недоступный API (временно неверный `VITE_API_BASE_URL` в локальной production-сборке) → понятное сообщение, форма не теряется; `401` → «Сессия истекла»; ошибка валидации → ошибки у полей
- [ ] `cd frontend && npm run build && node ../scripts/check-dist.mjs dist --api https://<backend>` (сборка с production-значениями) — секретов нет; в Network и в Git нет secret key и `service_role`
- [ ] Публичные ссылки и ссылка на коммит/тег внесены в `README.md` и `docs/deployment.md`; после `git push` дождаться deploy обоих сервисов и повторить smoke-проверку

Коммит: <заполнить после git push> (`Lab 10: deploy full-stack application`)
