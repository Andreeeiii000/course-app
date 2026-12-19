# Публикация Task Tracker (ЛР 10)

Документ описывает, как приложение запускается в production и как это воспроизвести с нуля.
**Значения секретов и пароли здесь не записываются:** только имена переменных и безопасные примеры.

## Публичные адреса

Заполняются после первого успешного deploy (поля пустые, пока публикация не выполнена).

| Что | Адрес |
|---|---|
| Frontend (static site) | `https://<заполнить>.onrender.com` |
| Health Node API | `https://<заполнить>.onrender.com/api/health` → `200 {"status":"ok"}` |
| Репозиторий | `https://github.com/Andreeeiii000/course-app` |
| Коммит / тег ЛР 10 | `<заполнить после push>` |

Хостинг в примере — Render (Blueprint `render.yaml` в корне). Тариф и ограничения платформы проверяйте
перед занятием: на бесплатных тарифах web service обычно «засыпает» при простое, и первый запрос после паузы
идёт заметно дольше обычного. Перед демонстрацией «разбудите» API, открыв `/api/health`.

## Как устроена система

Три независимых origin; каждый настраивается отдельно, и ни одна из настроек не заменяет RLS:

```
Браузер ──(HTML/JS, статика)──► Frontend      https://<frontend>      static site, папка frontend/dist
   │
   ├──(Authorization: Bearer)──► Node API      https://<backend>       web service, папка backend
   │                                │
   │                                └─(токен пользователя)─► Supabase (Auth + PostgREST, RLS)
   │
   └──(supabase-js: вход, чтение, изменение, удаление)───► Supabase   https://<project>.supabase.co
```

| Origin | Что проверяет доступ |
|---|---|
| Frontend ↔ Node API | CORS (`FRONTEND_ORIGIN`) разрешает браузеру читать ответы; безопасность даёт `requireUser` (проверка токена через Supabase Auth) |
| Frontend ↔ Supabase | publishable key + RLS (политики владельца) |
| Supabase Auth → Frontend | Site URL и Redirect URLs (куда вернуть пользователя после подтверждения email) |

## Рабочие папки и команды

Репозиторий — монорепозиторий: у каждого сервиса своя рабочая папка (`Root directory`).

| | Backend (web service) | Frontend (static site) |
|---|---|---|
| Root directory | `backend` | `frontend` |
| Версия Node | `24.13.1` (`NODE_VERSION`; нужна ≥ 22.9) | `24.13.1` (`NODE_VERSION`) |
| Build command | `npm ci && npm run build` | `npm ci && npm run build` |
| Start / publish | `npm start` (= `node dist/index.js`) | Publish directory: `dist` |
| Health check | `/api/health` | — |
| SPA fallback | — | `/*` → `/index.html` (rewrite) |

`npm start` запускает собранный `dist/index.js` и не зависит от `tsx` (это devDependency, нужная только для `npm run dev`).
`npm run build` у frontend выполняет `tsc -b && vite build`: ошибка типов останавливает сборку.

## Переменные окружения (только имена)

### Backend — runtime (читаются при запуске процесса)

| Имя | Значение | Примечание |
|---|---|---|
| `SUPABASE_URL` | `https://<project>.supabase.co` | тот же проект, что у frontend |
| `SUPABASE_PUBLISHABLE_KEY` | publishable key (`sb_publishable_…`) | secret key и `service_role` запрещены: сервер откажется стартовать |
| `FRONTEND_ORIGIN` | `https://<frontend>` | точный origin: без пути, без `/` на конце, нижний регистр; несколько — через запятую |
| `PORT` | задаёт платформа | не записывается в код и Blueprint; допустимы 1–65535 |
| `HOST` | по умолчанию `0.0.0.0` | обычно не задаётся |

Изменение значения вступает в силу после **перезапуска** сервиса.

### Frontend — build-time (подставляются в JavaScript при сборке)

| Имя | Значение | Примечание |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://<project>.supabase.co` | публичное |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable key | публичное; безопасность — на RLS |
| `VITE_API_BASE_URL` | `https://<backend>` | **без** `/` на конце и **без** `/api` (код сам дописывает `/api/...`) |

Изменение значения вступает в силу только после **новой сборки (redeploy frontend)**: Vite вписывает значение в bundle.
В `VITE_*` нельзя класть ничего секретного. Реальные `.env`, `.env.local` в Git не входят; образцы — `backend/.env.example`
и `frontend/.env.example`.

## Порядок публикации с нуля

1. **Supabase.** Схема воспроизводится SQL из Git. В SQL Editor по одному разу и в порядке:
   1. `supabase/migrations/202610242011_initial_schema.sql`
   2. `supabase/seed.sql` (только справочник тегов; личные записи и `auth.users` не импортируются)
   3. `supabase/migrations/202611151200_tasks_owner_policies.sql`
   4. `supabase/migrations/202611271200_tasks_tag_fk_and_indexes.sql`

   Если проект уже использовался в ЛР 5–9, повторно ничего выполнять не нужно: сравните политики в Dashboard с миграциями.
2. **Локальная контрольная сборка** (шаг 1 методички): `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, `npm start` в `backend`; `npm ci`, `npm run build`, `npm run preview` в `frontend`.
3. **Создайте сервисы.** Render → New → Blueprint → выберите репозиторий (читается `render.yaml`) и введите значения для переменных
   с `sync: false`. Адреса сервисов друг другу ещё неизвестны: введите временные значения.
4. **Подставьте реальные адреса** (после первого deploy):
   * у API: `FRONTEND_ORIGIN` = адрес static site → перезапуск сервиса;
   * у static site: `VITE_API_BASE_URL` = адрес API → **redeploy** (новая сборка).
5. **Supabase Auth → URL Configuration** (см. ниже).
6. **Smoke-проверка:** `node scripts/smoke.mjs --frontend <URL frontend> --api <URL API>`.
7. **Ручной сценарий в чистом сеансе** (чек-лист в `docs/progress.md`, раздел «ЛР 10»).

Ручная настройка без Blueprint даёт тот же результат: значения из таблицы «Рабочие папки и команды» вводятся в форму
Web Service и Static Site, а правило SPA fallback — в Settings → Redirects/Rewrites (Source `/*`, Destination `/index.html`, Action `Rewrite`).

## SPA fallback

Static-хостинг ищет физический файл по URL. Маршрут `/tasks/<id>` — клиентский, файла нет, поэтому без правила хостинг
отвечает 404 при прямом открытии и обновлении страницы (внутри приложения переходы работают).

* Render: `routes: - type: rewrite, source: /*, destination: /index.html` в `render.yaml` (или Settings → Redirects/Rewrites).
* Netlify и Cloudflare Pages: файл `frontend/public/_redirects` (`/*  /index.html  200`) копируется в `dist` при сборке.
* Правило должно быть **rewrite** (код 200), а не redirect: иначе адрес в строке браузера заменится на `/`.

Проверка: открыть `https://<frontend>/tasks/123` напрямую — должна загрузиться страница приложения (для гостя — перенаправление на `/auth`), а не 404 хостинга.

## Supabase Auth для публичного URL

Authentication → URL Configuration:

```text
Site URL:
https://<frontend>

Redirect URLs:
https://<frontend>
https://<frontend>/**
http://localhost:5173/**
http://localhost:4173/**
```

* Приложение при регистрации передаёт `emailRedirectTo: window.location.origin` (адрес **без** слэша на конце), поэтому в список
  добавлен точный `https://<frontend>`; запись `/**` покрывает остальные пути (в Supabase `**` — любая последовательность символов,
  `*` — без разделителей `.` и `/`). Для production Supabase рекомендует по возможности указывать точные адреса вместо `**`:
  если дополнительные пути не нужны, `/**` можно убрать.
* Если `redirectTo` не разрешён списком, Supabase вернёт на Site URL, поэтому Site URL обязан быть production-адресом.
* Локальные адреса оставлены для разработки; их можно удалить, если проект используется только для демонстрации.
* Подтверждение email не отключается ради обхода неверного redirect. Проверка — **регистрация новой** учётной записи.

## CORS

`FRONTEND_ORIGIN` сравнивается с заголовком `Origin` точно, по строке. Сервер при старте отклоняет значения с путём, слэшем на конце,
`*`, без схемы и с заглавными буквами в хосте. Разрешены методы `GET`, `POST` (и служебный `OPTIONS` для preflight) и заголовки
`Authorization`, `Content-Type`, то есть ровно то, что нужно контракту API (`docs/api.md`). Маршрутов `PATCH`/`DELETE` в Node нет:
изменение и удаление идут напрямую в Supabase под RLS. CORS не отменяет `requireUser`: запрос без токена получает `401`.

## Проверка без секретов

```bash
# Собранный frontend: нет secret key, service_role и адресов разработки (localhost:3000/4173/5173), адрес API на месте
cd frontend && npm run build && node ../scripts/check-dist.mjs dist --api https://<backend>

# Публичная система: health, 401 без токена, CORS (свой и чужой origin), SPA fallback, bundle
node scripts/smoke.mjs --frontend https://<frontend> --api https://<backend>
```

Одиночные строки `localhost` и `sb_secret_` в bundle — это код библиотеки `supabase-js`, а не настройки проекта; скрипт ищет только
адреса разработки приложения и настоящие ключи (длинное тело после префикса, JWT с ролью `service_role`).
Локальная сборка с `frontend/.env.local` (`VITE_API_BASE_URL=http://localhost:3000`) проверку **не проходит**: для публикации её использовать нельзя.

## Известные ограничения

* Бесплатный web service может «засыпать»: первый запрос после паузы медленный; frontend в это время показывает ошибку «Сервер API недоступен».
* Backend не кэширует результат проверки токена: каждый защищённый запрос делает сетевой вызов Supabase Auth.
* Чтение, изменение и удаление задач идут напрямую в Supabase (граница объёма ЛР 9), поэтому защита этих операций — только RLS.
* Автоматических тестов frontend нет: проверка публичного сценария выполняется вручную по `docs/progress.md`.
* Smoke-скрипт не входит в аккаунт и не создаёт данные: регистрация, создание через Node, два аккаунта и телефон проверяются вручную.
