# OpenLingo

## Эта копия: английский, польский и запуск в Docker

Исходный проект: https://github.com/pretzelai/openlingo. Пользовательская копия: https://github.com/890su/openlingo.

Английский и польский доступны в onboarding и Settings → Learning Language.
Активен один язык; переключение сохраняет карточки и расписание повторений другого языка.
Карточки разделены по языку, а результаты уроков — по урокам. Общая активность аккаунта остаётся общей.
Для русскоязычных начальных уроков выберите Native Language → Russian.
Добавлены два стартовых блока A1 по три урока и девять упражнений каждый.
Польский словарь содержит 60 оригинальных стартовых записей с примерами и английскими переводами
(это формат словаря приложения, независимо от языка объяснений преподавателя).
Это начальные материалы, а не полный курс или полный частотный словарь.

Также добавлены два оригинальных практических курса для жизни, работы и общения:
«Английский: от мысли к фразе» (ориентировочно A2, с повторением основ) и
«Польский: практика для жизни и работы» (ориентировочно B1).
В каждом 6 тем, 12 уроков и 60 упражнений. Последовательность урока:
примеры → сборка фразы → два самостоятельных письменных ответа → устная ситуация с самооценкой.
Объяснения английского курса даны на русском, польского — на польском.
Фразы для перевода и переводы карточек польского курса остаются на русском.
Устное задание содержит пример и критерии; оно работает без AI,
не записывает голос и не выставляет автоматическую оценку произношения.
Сложность курса не заменяет определение уровня и не означает прохождение полного уровня CEFR.

Достаточно одного урока за занятие (15–20 минут), затем повторения карточек и пересказа
ситуации на следующий день. Для английского фокус — законченные фразы и вопросы;
для польского — причины, уточнения, договорённости и развёрнутые рабочие ответы.
В Learn → Browse доступны оба курса; Native Language должен быть Russian.
Переводы фраз из урока сохраняются в карточках повторения.

Для загрузки или обновления только этих двух курсов без повторного общего seed:

```sh
docker compose --env-file .env.server -f compose.server.yml run --rm --no-deps web bun run content:practice
```

Импорт использует постоянные ID и обновляет записи в транзакции, сохраняя прогресс.
Каталог `content` подключён к контейнерам только для чтения; изменения уроков можно
импортировать без пересборки приложения.

Для Read подготовлены 8 оригинальных текстов (по 4 на язык): английский A2 и польский B1.
У каждого есть русский перевод, вопросы к тексту и устное задание; API-ключ для чтения не нужен.
Для Words подготовлены по 24 фразы из практических курсов с русскими переводами.
Они добавляются в My Words выбранного языка; существующие карточки сохраняют расписание.
Словарный раздел Add Words также получает эти выражения с английскими значениями.

Загрузка материалов для существующих аккаунтов (новые аккаунты добавляются повторным запуском):

```sh
docker compose --env-file .env.server -f compose.server.yml run --rm --no-deps \
  -v "$PWD/scripts/import-practice-materials.ts:/app/scripts/import-practice-materials.ts:ro" \
  web bun scripts/import-practice-materials.ts
```

Флаг `--check` проверяет файл без записи в базу. `--user-id ID` ограничивает импорт одним аккаунтом.
Повторный импорт не дублирует тексты и не сбрасывает прогресс карточек.
При добавлении материала не меняйте ID существующих тем и порядок уже используемых уроков.

Установка Bun, Node.js, PostgreSQL и npm-пакетов на сервер-хост не требуется.
Используйте установленный Docker Engine с Compose:

```sh
cp example.env.server .env.server
# Заполните POSTGRES_PASSWORD и BETTER_AUTH_SECRET случайными значениями.
# Для POSTGRES_PASSWORD используйте hex, чтобы пароль был безопасен в URL.
# Укажите BETTER_AUTH_BASE_URL (внешний HTTPS-адрес за reverse proxy).
# ADMIN_EMAILS: email вашего аккаунта для выбора всех моделей.
# Укажите ключи нужного AI-провайдера; озвучивание использует OPENAI_API_KEY.
# Claude: ANTHROPIC_API_KEY; для прокси также задайте ANTHROPIC_BASE_URL.

docker compose --env-file .env.server -f compose.server.yml config --quiet
docker compose --env-file .env.server -f compose.server.yml --profile tools run --build --rm --no-deps check
docker compose --env-file .env.server -f compose.server.yml up -d --build web
docker compose --env-file .env.server -f compose.server.yml --profile tools run --rm seed
docker compose --env-file .env.server -f compose.server.yml ps
```

Сначала база проходит healthcheck, затем отдельный контейнер выполняет миграции,
после чего запускается приложение. Словари и уроки загружаются явной командой `seed`.
Не запускайте `seed` повторно без необходимости: исходный загрузчик может дублировать блоки уроков.
Сервис `check` проверяет новые словари/уроки настоящим парсером приложения и запускает TypeScript.

Приложение доступно на loopback сервера: `127.0.0.1:3015`; PostgreSQL не публикует порт.
Для доступа из локальной сети задайте `OPENLINGO_BIND_ADDRESS` равным LAN-адресу сервера
и укажите этот же адрес с портом в `BETTER_AUTH_BASE_URL`.
Данные находятся в Docker-томе `openlingo_pgdata`. Для внешнего доступа нужен reverse proxy на сервере.
Для временного доступа через SSH: `ssh -L 3015:127.0.0.1:3015 USER@SERVER`, затем откройте `http://localhost:3015`.
При этом оставьте `BETTER_AUTH_BASE_URL=http://localhost:3015`.
Пустые ключи Turnstile подходят для закрытой установки; для публичной регистрации настройте настоящую пару ключей.
Публичный ключ Turnstile встраивается при сборке — после его изменения пересоберите образ.
`GET /api/health` проверяет соединение с базой.

Публичный адрес OpenLingo: https://lingo.sekond.pl (Cloudflare Tunnel).
Отдельный сервис `tunnel` в профиле `public` подключается к `web:3000` внутри Docker.
Файл `.cloudflared/config.yml` и `credentials.json` находятся только на сервере;
они исключены из Git и контекста сборки. Образец конфигурации — `cloudflared.example.yml`.
Для HTTPS задайте `BETTER_AUTH_BASE_URL=https://lingo.sekond.pl` в `.env.server`.
DNS-запись имени должна указывать на этот туннель. Существующие аккаунты и данные сохраняются.

```sh
docker compose --env-file .env.server -f compose.server.yml --profile public up -d --no-build web tunnel
docker compose --env-file .env.server -f compose.server.yml logs --tail 30 tunnel
```

Контейнер туннеля читает конфигурацию от UID/GID 1000 по умолчанию;
при другом владельце файлов задайте `CLOUDFLARED_UID` и `CLOUDFLARED_GID` в `.env.server`.

Google-вход требует отдельного OAuth-клиента Google Cloud типа Web application.
В Google Auth Platform → Clients укажите Authorized JavaScript origin
`https://lingo.sekond.pl` и Authorized redirect URI
`https://lingo.sekond.pl/api/auth/callback/google`.
Добавьте Client ID и Client Secret в `GOOGLE_CLIENT_ID` и `GOOGLE_CLIENT_SECRET`
серверного `.env.server`, затем пересоздайте сервис `web`.
Эти значения не относятся к `GOOGLE_AI_API_KEY`; секрет OAuth не хранится в Git.
Настройка Google Cloud должна включать экран согласия и подходящую аудиторию;
при тестовом режиме добавьте аккаунты, которым разрешён вход, в Test users.

Основной AI-преподаватель — `gemini-3.5-flash-lite`; в чате также доступны
`gemini-3.5-flash`, Claude Sonnet 5.6 и модели OpenAI. Для Gemini задайте
`GOOGLE_AI_API_KEY` (также поддерживается `GEMINI_API_KEY`) в `.env.server`
и пересоздайте `web`. Только провайдеры с ключами появляются в списке моделей.
Бесплатная квота и тарификация зависят от проекта Google; наличие ключа не
означает неограниченное бесплатное использование. При ошибке квоты переход
к платному провайдеру автоматически не выполняется.
Для Claude используйте `ANTHROPIC_API_KEY` и при необходимости
`ANTHROPIC_BASE_URL`. Старые `LLM_PROXY_URL`/`LLM_PROXY_API_KEY` также поддерживаются.
Для OpenAI используйте `OPENAI_API_KEY`. Сохранённая недоступная модель
заменяется доступной. Определение языка и перевод Read используют Gemini
в первую очередь, OpenAI — только при отсутствии ключа Gemini.
Распознавание речи использует ключ OpenAI. Озвучивание дополнительно требует
настроенного хранилища R2. Голосовые запросы разрешены только после входа.
Локальный `.env.openai.local` можно использовать для временной передачи ключа;
он исключён из Git и Docker-контекста, его содержимое не следует публиковать.

Words: `/words?deck=polish-nuances` открывает польские выражения из юнитов 07–11,
независимо от выбранного языка чата. В карточках есть русский перевод,
польское пояснение употребления, ситуация, сравнение четырёх вариантов и пример.
`Powtórz teraz` показывает до 20 новых или уже назначенных к повторению карточек;
будущие повторения не переносятся досрочно. Ответ раскрывается после попытки,
затем пользователь оценивает себя. AI для этого режима не требуется.

Импорт для существующих аккаунтов: `bun run content:polish-phrases` внутри
контейнера; для одного аккаунта добавьте `--user-id ID`. Повторный импорт обновляет
учебные пояснения, сохраняя статус, даты повторений и параметры SRS.
Новые пользователи могут добавить пакет кнопкой в Words.

Начальные немецкий и испанский курсы: `practice-german-a1` и
`practice-spanish-a1`, по 3 юнита, 6 уроков и 48 упражнений. Учебные файлы
`content/a1-de-*.md` и `content/a1-es-*.md` содержат русские объяснения,
мини-диалоги и устную самооценку. Это стартовые темы A1, а не полный экзаменационный курс.
Проверка/импорт: внутри контейнера `bun scripts/import-a1-programs.ts --check`
или без `--check`. Если скрипт добавлен после сборки образа, подключите его
read-only через `-v ./scripts/import-a1-programs.ts:/app/scripts/import-a1-programs.ts:ro`.
Импорт затрагивает только два этих курса и их шесть юнитов.

Сборка и проверки контейнера требуют работающего Docker Engine; сама конфигурация не означает,
что приложение уже развёрнуто. Первоначальный upstream-вариант запуска описан ниже.

A free, open-source, AI-powered language learning platform. Practice through conversations with an AI tutor, interactive exercises, spaced repetition flashcards, and translated reading material — all in 15+ languages.

Live version: [https://openlingo.dev](https://openlingo.dev)

## Features

### AI Chat Tutor

Conversational language practice powered by your choice of LLM. The tutor adapts to your level, remembers context across sessions via a persistent memory system, and can generate exercises on the fly.

For example you can ask: `create a unit about the benefits of open source software in spanish A1 level`
Output: [https://www.openlingo.dev/unit/1ba528d4-b507-4211-9369-03300928fab6](https://www.openlingo.dev/unit/1ba528d4-b507-4211-9369-03300928fab6)

### AI Tools

The chat tutor has access to tools it can call during conversation:

| Tool               | Description                                                           |
| ------------------ | --------------------------------------------------------------------- |
| `readMemory`       | Recall persistent notes about the learner                             |
| `addMemory`        | Save new notes to the learner's memory                                |
| `rewriteAllMemory` | Reorganize the full memory                                            |
| `srs`              | Query and mutate the learner's SRS flashcard deck                     |
| `presentExercise`  | Render an interactive exercise inline                                 |
| `createUnit`       | Generate a full lesson unit from a topic                              |
| `addWordsToSrs`    | Bulk-add dictionary words to the SRS deck with CEFR/frequency filters |
| `switchLanguage`   | Change the target or native language                                  |
| `readArticle`      | Fetch a web article and translate it to the target language           |

### Spaced Repetition (SRS)

SM-2 algorithm with automatic scheduling. Cards progress through `new → learning → review` states. The AI tutor can add words during conversation, or you can bulk-import from the built-in dictionaries (15+ languages, frequency-ranked, CEFR-classified).

### Interactive Exercises

9 exercise types that can appear in lessons or be generated by the AI tutor:

- Multiple choice
- Translation
- Fill in the blank
- Matching pairs
- Listening (TTS-powered)
- Word bank
- Speaking (STT with feedback)
- Free-text writing
- Flashcard review

### Courses & Units

Pre-built or AI-generated learning content. Units are stored as markdown with YAML frontmatter, containing multiple lessons with progressive difficulty. The AI can generate entire units from a topic on demand.

### Reading

Paste any web article URL and OpenLingo will fetch, extract, and translate it paragraph-by-paragraph to your target language at your CEFR level. Includes optional audio narration.

### Text-to-Speech & Speech-to-Text

- **TTS:** OpenAI GPT-4o-mini-tts for pronunciation and listening exercises
- **STT:** OpenAI Whisper for speaking exercises and voice input
- Audio cached in Cloudflare R2

## Supported Languages

German, French, Spanish, Italian, Portuguese, Russian, Arabic, Hindi, Korean, Mandarin Chinese, Japanese (Hiragana, Katakana, Kanji), English — with pre-loaded frequency dictionaries and CEFR classifications for each.

## Tech Stack

| Layer     | Technology                                  |
| --------- | ------------------------------------------- |
| Framework | Next.js 16, React 19                        |
| Language  | TypeScript 5                                |
| Database  | PostgreSQL 16 (Drizzle ORM)                 |
| Auth      | Better Auth (email/password + Google OAuth) |
| AI        | Vercel AI SDK 6                             |
| TTS/STT   | OpenAI (GPT-4o-mini-tts, Whisper)           |
| Storage   | Cloudflare R2 (audio cache)                 |
| Styling   | Tailwind CSS 4                              |
| Runtime   | Bun                                         |

## Getting Started

### Prerequisites

- [Bun](https://bun.sh)
- [Docker](https://www.docker.com/) (for PostgreSQL)
- At least one AI provider API key (OpenAI, Anthropic, or Google)

### 1. Clone and install

```bash
git clone https://github.com/pretzelai/openlingo.git
cd openlingo
bun install
```

### 2. Configure environment

```bash
cp example.env.local .env.local
```

Edit `.env.local` with your API keys

### 3. Start the database

```bash
bun run db:up        # starts PostgreSQL via Docker
bun run db:migrate   # run migrations
bun run db:seed      # load dictionaries and sample content
```

### 4. Run the app

```bash
bun run dev
```

## License

MIT
