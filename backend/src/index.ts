import { createApp } from './app.js'
import { ConfigError, loadConfig } from './config.js'

// Обязательные переменные проверяются до запуска: без них сервер не стартует.
// Сообщение называет переменную, но не печатает её значение.
let config
try {
  config = loadConfig(process.env)
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(`Неверная настройка окружения:\n${error.message}`)
    console.error('Образец: backend/.env.example')
    process.exit(1)
  }
  throw error
}

const app = createApp({
  frontendOrigin: config.frontendOrigins,
  supabaseUrl: config.supabaseUrl,
  publishableKey: config.publishableKey,
})

// host = 0.0.0.0: сервис принимает соединения с сетевого интерфейса платформы,
// а не только с localhost контейнера. PORT задаёт хостинг.
const server = app.listen(config.port, config.host, () => {
  console.log(`API is listening on ${config.host}:${config.port}`)
})

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Порт ${config.port} уже занят. Остановите другой процесс или задайте PORT.`
      : error.message,
  )
  process.exit(1)
})
