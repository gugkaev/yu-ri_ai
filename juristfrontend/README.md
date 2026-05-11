# LawLegends Frontend

Web-интерфейс для юридического AI-ассистента на базе Next.js с real-time обновлениями через WebSocket.

## Технологии

- **Next.js 15.5.4** - React framework с SSR/SSG
- **React 19.1.0** - UI библиотека
- **TypeScript** - типизация
- **Tailwind CSS 4** - стилизация
- **Framer Motion 11** - анимации
- **WebSocket** - real-time коммуникация с backend
- **Mammoth.js** - предпросмотр DOCX
- **docx** - создание документов

## Структура приложения

### Страницы (`src/app/`)

**Landing (`/`)**
- Главная страница с приветствием
- Кнопка "Попробовать бесплатно" → переход на `/login`

**Authentication**
- `/login` - вход в систему
- `/register` - регистрация с email
- `/verify-email` - подтверждение email (6-значный код)

**Chat (`/chat`)**
- Основной интерфейс работы с AI
- Сайдбар со списком чатов
- Область сообщений с markdown поддержкой
- Встроенный редактор документов
- Прикрепление файлов с парсингом

### Компоненты (`src/components/`)

**Chat**
- `ChatSidebar` - навигация по чатам, создание, поиск
- `ChatMessages` - отображение истории переписки
- `ChatInput` - ввод сообщений, прикрепление файлов
- `DocumentEditor` - встроенный редактор DOCX с предпросмотром

**Landing**
- `Greeting` - приветственный блок
- `Features` - описание возможностей

**UI**
- `Button` - переиспользуемая кнопка
- `Loader` - индикатор загрузки
- Другие базовые компоненты

### Сервисы (`src/services/`)

**API Client (`api.ts`)**
```typescript
apiRequest<T>(endpoint: string, options?: RequestInit): Promise<T>
```
- Централизованная обработка HTTP запросов
- Автоматическая подстановка JWT токенов
- Обработка ошибок авторизации (401 → logout)

**Authentication (`auth.service.ts`)**
- `register(data)` - регистрация пользователя
- `login(credentials)` - вход
- `verifyEmail(code)` - подтверждение email
- `refreshToken()` - обновление access token

**Chat (`chat.service.ts`)**
- `getChats()` - список чатов
- `createChat(title)` - создать чат
- `getChat(id)` - получить чат с сообщениями
- `sendMessage(chatId, content, files?)` - отправить сообщение
- `generateAiResponse(chatId)` - запросить AI ответ
- `deleteChat(id)` - удалить чат

**WebSocket (`websocket.service.ts`)**
```typescript
connect(): Promise<void>
on(eventType, handler): () => void  // возвращает unsubscribe функцию
disconnect(): void
```

События:
- `chat.message` - новое сообщение от AI
- `attachment.processed` - документ обработан

**Project (`project.service.ts`)**
- `getProjects()` - список проектов
- `createProject(data)` - создать проект
- `uploadDocument(projectId, file)` - загрузить документ

### Контексты (`src/context/`)

**AuthContext**
```typescript
{
  user: User | null
  login: (email, password) => Promise<void>
  logout: () => void
  register: (data) => Promise<void>
  isLoading: boolean
}
```

**ChatContext**
```typescript
{
  chats: Chat[]
  currentChat: ChatWithMessages | null
  selectChat: (id: number) => Promise<void>
  sendMessage: (content: string, files?: File[]) => Promise<void>
  createNewChat: (title: string) => Promise<Chat>
  deleteChat: (id: number) => Promise<void>
  isSending: boolean
  isParsing: boolean  // true во время парсинга документов
}
```

**ProjectContext**
```typescript
{
  projects: Project[]
  currentProject: Project | null
  createProject: (data) => Promise<Project>
  uploadDocument: (projectId, file) => Promise<void>
}
```

## Особенности реализации

### Real-time обновления

**WebSocket подключение:**
```typescript
websocketService.connect()  // ws://host/ws/notifications/?token={access}
```

**Подписка на события:**
```typescript
useEffect(() => {
  const unsubscribe = websocketService.on('chat.message', (data) => {
    // Обновить UI с новым сообщением
  })
  return unsubscribe
}, [])
```

**Автоматическое переподключение:**
- Максимум 5 попыток
- Задержка между попытками: 3000ms
- Сохранение состояния подписок

### Обработка документов

**Workflow загрузки файла:**
1. Пользователь прикрепляет файл
2. `ChatInput` → `sendMessage(content, files)`
3. Frontend отправляет через `FormData`
4. Backend возвращает 201 Created
5. `isParsing = true` (блокируется кнопка отправки)
6. Backend парсит в фоне через Celery
7. WebSocket событие `attachment.processed`
8. `isParsing = false`, автоматически запускается `generateAiResponse()`

**Защита от дубликатов:**
```typescript
const processedAttachments = new Set<number>()  // отслеживание обработанных вложений
```

### Редактор документов

**DocumentEditor компонент:**
- Открывается в правой половине экрана (`50%` ширины)
- Предпросмотр DOCX через Mammoth.js
- Сохранение изменений обратно в `.docx`
- Анимация появления через Framer Motion

**Проверка несохраненных изменений:**
```typescript
window.closeDocumentEditor = () => {
  if (hasUnsavedChanges) {
    const confirmed = confirm('Есть несохраненные изменения...')
    if (!confirmed) return
  }
  closeEditor()
}
```

### Стилизация

**Tailwind настройки (`tailwind.config.js`):**
```javascript
{
  fontFamily: {
    opensans: ['OpenSans', 'sans-serif'],
    playfair: ['PlayfairDisplay', 'serif'],
  }
}
```

**Кастомные стили (`globals.css`):**
- Скрытие scrollbar с сохранением функциональности
- Анимации появления/исчезания (`slideInFromRight`, `slideInFromLeft`)
- Font faces для OpenSans и PlayfairDisplay

**Адаптивность:**
- Mobile-first подход
- Breakpoints: `sm`, `md`, `lg`, `xl`, `2xl`
- Динамические размеры через `vw` для крупных экранов

## Переменные окружения

`.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

Production (в Docker):
```env
NEXT_PUBLIC_API_BASE_URL=https://api.your-domain.com
NEXT_PUBLIC_WS_URL=wss://api.your-domain.com
```

## Настройка и запуск

### Локальная разработка
```bash
# Установка зависимостей
npm install

# Запуск dev сервера
npm run dev

# Открыть http://localhost:3000
```

### Production сборка
```bash
# Сборка
npm run build

# Запуск production сервера
npm start
```

### Docker
```bash
docker compose up -d frontend
```

## Структура роутинга

```
/                    - Landing страница
├── /login           - Вход
├── /register        - Регистрация
├── /verify-email    - Подтверждение email
└── /chat            - Главное приложение (protected)
```

**Protected routes:**
Все роуты кроме `/`, `/login`, `/register`, `/verify-email` требуют аутентификации. Редирект на `/login` если токен отсутствует.

## API интеграция

**Base URL конфигурация:**
```typescript
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'
```

**Автоматическая авторизация:**
```typescript
headers: {
  'Authorization': `Bearer ${getToken()}`,
  'Content-Type': 'application/json'
}
```

**Refresh token logic:**
- При 401 ошибке → попытка `refreshToken()`
- Если refresh успешен → повтор запроса
- Если refresh failed → logout + redirect `/login`

## Производительность

**Next.js оптимизации:**
- Server-side rendering для статичных страниц
- Image optimization через `next/image`
- Code splitting автоматически
- Turbopack для быстрой сборки (dev mode)

**Lazy loading:**
- Markdown renderer через `react-markdown`
- Framer Motion анимации по требованию

**Build output:**
```
Route                    Size    First Load JS
├ ○ /                    0 B     118 kB
├ ○ /chat                303 kB  457 kB
├ ○ /landing             10.6 kB 165 kB
├ ○ /login               5.7 kB  129 kB
└ ○ /register            5.71 kB 129 kB
```

## Тестирование

```bash
# ESLint
npm run lint

# TypeScript проверка
npx tsc --noEmit
```

## Известные проблемы

**Next.js 15.5.4:**
- Ошибки `returnNaN is not defined` в логах (не влияет на работу)
- Turbopack еще в beta, возможны падения в dev режиме
- Решение: откат на Next.js 15.0.3 или отключение Turbopack в production

**WebSocket reconnection:**
- Иногда требуется ручной reload после долгого оффлайна
- Workaround: увеличен `maxReconnectAttempts` до 5

## Требования

- Node.js 18+
- npm 10+
- 512MB RAM минимум

## Браузеры

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

## Лицензия

Проект разработан для курсовой работы.
