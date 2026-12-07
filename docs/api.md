# Контракт API (ЛР 8)

Backend: `backend/` (Node.js, TypeScript, Express). Базовый адрес по умолчанию — `http://localhost:3000`.
Формат: JSON, кодировка UTF-8. Успех — `{ "data": ... }`, ошибка — `{ "error": { "code", "message" } }`.
В ответах нет stack trace, путей к файлам и значений окружения.

> `POST /api/summary/:kind` существует только в ЛР 8: браузер передаёт серверу уже открытый набор записей,
> API не читает Supabase, не проверяет пользователя и ничего не хранит. В ЛР 9 маршрут будет заменён
> серверной сводкой по БД с проверкой токена.

## GET /api/health

Проверка, что процесс запущен. Ничего не изменяет.

```
200 { "status": "ok" }
```

## POST /api/summary/tasks

Считает сводку по переданному набору задач.

Заголовок: `Content-Type: application/json`. Размер тела — до 100 КБ.

Вход:

```json
{ "items": [ { "status": "todo", "dueDate": "2026-09-30" } ] }
```

| Поле | Правило |
|---|---|
| `items` | массив, не более 500 элементов (пустой допустим) |
| `items[].status` | `"todo"`, `"in_progress"` или `"done"` |
| `items[].dueDate` | `null` или реальная календарная дата `YYYY-MM-DD` |

Лишние поля игнорируются. Готовые счётчики от клиента не принимаются: сервер считает сам.

Правила расчёта:

* `active` — задачи со статусом не `done`;
* `completed` — задачи со статусом `done`;
* `overdue` — не `done`, `dueDate` не `null` и строго раньше сегодняшней даты. Задача со сроком «сегодня» не просрочена.

«Сегодня» — календарная дата по UTC (`new Date().toISOString().slice(0, 10)`). Правила часовых поясов для timestamp
появятся в ЛР 9; для даты `YYYY-MM-DD` строковое сравнение корректно.

Успех:

```
200 { "data": { "active": 1, "completed": 0, "overdue": 0 } }
```

Пример:

```bash
curl -X POST http://localhost:3000/api/summary/tasks \
  -H "Content-Type: application/json" \
  -d '{"items":[{"status":"todo","dueDate":"2026-09-30"}]}'
```

Ошибки:

| Код | `error.code` | Когда |
|---|---|---|
| 400 | `VALIDATION_ERROR` | тело не JSON-объект; `items` не массив или длиннее 500; неверные поля элемента; синтаксически неверный JSON; нет `Content-Type: application/json` |
| 404 | `NOT_FOUND` | вид сводки не `tasks` (`POST /api/summary/unknown`) |
| 413 | `PAYLOAD_TOO_LARGE` | тело больше 100 КБ |
| 500 | `INTERNAL_ERROR` | непредвиденная ошибка; подробности только в журнале сервера |

```
400 { "error": { "code": "VALIDATION_ERROR", "message": "Проверьте поля элементов" } }
404 { "error": { "code": "NOT_FOUND", "message": "Вид сводки не найден" } }
```

## Любой другой маршрут или метод

```
404 { "error": { "code": "NOT_FOUND", "message": "Маршрут не найден" } }
```

Например, `GET /api/unknown` или `GET /api/summary/tasks` (маршрут принимает только POST).

## CORS

Разрешены origin из `FRONTEND_ORIGIN` (по умолчанию `http://localhost:5173`; несколько значений — через запятую),
методы `GET`, `POST`, заголовок `Content-Type`. CORS управляет только тем, может ли страница другого origin прочитать ответ
в браузере. Он не блокирует `curl` и не подтверждает пользователя: авторизация появится в ЛР 9.

## Переменные окружения backend

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `PORT` | `3000` | порт API |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | origin frontend для CORS |
