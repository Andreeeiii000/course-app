import { createApp } from './app.js'

const port = Number(process.env.PORT ?? 3000)
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('PORT должен быть целым числом от 0 до 65535')
  process.exit(1)
}

// Один или несколько origin через запятую: Vite dev (5173), preview (4173).
const frontendOrigin = (process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin !== '')

const app = createApp({ frontendOrigin })

const server = app.listen(port, () => {
  console.log(`API: http://localhost:${port}`)
})

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Порт ${port} уже занят. Остановите другой процесс или задайте PORT.`
      : error.message,
  )
  process.exit(1)
})
