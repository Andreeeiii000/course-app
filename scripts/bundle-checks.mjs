// Проверки клиентской сборки (ЛР 10, шаг 11): общий код для check-dist.mjs и smoke.mjs.
// Скрипты не печатают найденные значения целиком: только вид проблемы и короткий фрагмент.

// Адреса из dev-настроек проекта. Строки вида http://localhost:9999 внутри supabase-js —
// код библиотеки, а не наши настройки, поэтому ищем только порты нашего приложения.
const DEV_URL = /(?:localhost|127\.0\.0\.1):(?:3000|4173|5173)\b/

// Настоящий secret key: префикс + длинное тело. Одиночный префикс «sb_secret_» есть
// в коде supabase-js (проверка формата ключа) и секретом не является.
const SECRET_KEY = /sb_secret_[A-Za-z0-9_-]{16,}/

// JWT формата eyJ…: расшифровываем payload и ищем роль service_role.
const JWT = /eyJ[A-Za-z0-9_-]{10,}\.([A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g

function hasServiceRoleJwt(text) {
  for (const match of text.matchAll(JWT)) {
    try {
      const payload = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'))
      if (payload && payload.role === 'service_role') return true
    } catch {
      // не JWT: пропускаем
    }
  }
  return false
}

/**
 * @param {{name: string, text: string}[]} files  JS/HTML/CSS файлы сборки
 * @param {{apiUrl?: string}} options  ожидаемый публичный адрес API
 * @returns {string[]} список проблем (пустой — всё в порядке)
 */
export function findBundleProblems(files, options = {}) {
  const problems = []
  for (const { name, text } of files) {
    if (SECRET_KEY.test(text)) problems.push(`${name}: найден secret key (sb_secret_…)`)
    if (hasServiceRoleJwt(text)) problems.push(`${name}: найден JWT с ролью service_role`)
    const dev = DEV_URL.exec(text)
    if (dev) problems.push(`${name}: в сборке адрес разработки «${dev[0]}»`)
  }
  if (options.apiUrl) {
    const expected = options.apiUrl.replace(/\/+$/, '')
    if (!files.some(({ text }) => text.includes(expected))) {
      problems.push(`в сборке нет ожидаемого адреса API ${expected}: проверьте VITE_API_BASE_URL и сделайте redeploy`)
    }
  }
  return problems
}
