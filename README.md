# Лабораторная работа №6. Завершение интерфейса пользователя в React

Веб-приложение «Кислоты и реакции»: SPA на React с менеджером состояний Redux Toolkit,
авторизацией по JWT и взаимодействием с Go-веб-сервисом через кодогенерацию Swagger и Axios.

## Структура репозитория

```
.
├── backend/    # Go-сервис (/home/wiame/acid_swagger: Gin, GORM, PostgreSQL, Redis, MinIO, Swagger)
├── frontend/   # React SPA (Vite, TypeScript, React-Bootstrap, Redux Toolkit)
└── readme.md
```

Фронтенд находится в корне текущего репозитория: `src/`, `public/`, `scripts/`,
`screenshots/`, `vite.config.ts`.

## Стек

- React 18, TypeScript, Vite 5
- React-Bootstrap
- Redux Toolkit, React Redux, Redux Thunk (встроен в Toolkit)
- Axios
- swagger-typescript-api (кодогенерация клиента)
- Go (Gin, GORM, JWT, Redis, MinIO, PostgreSQL)

## Запуск

### 1. Бэкенд

```bash
cd /home/wiame/acid_swagger

# PostgreSQL, Redis, Adminer (:8081)
docker compose up -d

# MinIO (:9000, консоль :9001, логин/пароль minioadmin)
# Adminer: PostgreSQL acids, postgres / postgres

PORT=8000 go run ./cmd/server    # REST API http://localhost:8000
```

Swagger UI: <http://localhost:8000/swagger/index.html>

### 2. Фронтенд

```bash
cd frontend
npm install
npm run generate-api   # генерация src/api/Api.ts из Swagger
npm run dev            # http://localhost:3000
```

Кодогенерация берёт спецификацию из `http://localhost:8000/swagger/doc.json`.
Адрес можно переопределить переменной `API_SCHEMA_URL`, а локальный файл спецификации —
переменной `API_SCHEMA_FILE`:

```bash
API_SCHEMA_FILE=../backend/docs/swagger.json npm run generate-api
```

### Тестовые данные

После запуска сервиса создайте пользователя и несколько услуг:

```bash
# Регистрация
curl -X POST http://localhost:8000/api/users/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"ivanov","password":"password"}'

# Токен
TOKEN=$(curl -s -X POST http://localhost:8000/api/users/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"ivanov","password":"password"}' \
  | python3 -c 'import sys,json;print(json.load(sys.stdin)["access_token"])')

# Черновик (multipart/form-data)
curl -X POST http://localhost:8000/api/acids \
  -H "Authorization: Bearer $TOKEN" \
  -F 'reaction_name=Взаимодействие с мелом' \
  -F 'acid_name=Соляная кислота' \
  -F 'acid_formula=HCl' \
  -F 'molar_mass=36.46' \
  -F 'concentration=10' \
  -F 'description=Выделение углекислого газа'

# Публикация (id из ответа предыдущего запроса)
curl -X PUT http://localhost:8000/api/acids/1/publish \
  -H "Authorization: Bearer $TOKEN"
```

## Обратный прокси (CORS)

В `vite.config.ts` настроены два маршрута:

| Маршрут | Куда | Назначение |
|---|---|---|
| `/api` | `http://127.0.0.1:8000` | методы веб-сервиса (префикс не срезается) |
| `/s3` | `http://127.0.0.1:9000` | изображения и видео из MinIO (префикс `/s3` убирается) |

Браузер обращается только к `localhost:3000`, поэтому ограничение CORS не возникает.
Адреса объектов MinIO (`http://localhost:9000/...`) на фронтенде переписываются в `/s3/...`
функцией `toMediaUrl`.

Плагин `backendGuard` проверяет доступность порта и сразу отдаёт `503`, если бэкенд выключен, —
клиент моментально переходит на mock-данные.

## Redux Toolkit

`src/store/index.ts`:

```
store
├── reactions  (store/slices/reactionsSlice.ts)
│   ├── items, filters.massRange
│   ├── loading, saving, error, source
│   └── thunks: fetchReactions, createReaction, fetchDraft,
│              publishReaction, deleteReaction, toggleReactionLike
└── user       (store/slices/userSlice.ts)
    └── username, isAuthenticated, loading, error
```

- Для методов услуг используются `createAsyncThunk` и сгенерированный клиент `api.*`.
- Авторизация и деавторизация выполняются **вручную через axios**, без кодогенерации
  и thunk: после ответа состояние в Redux устанавливается обычными action
  (`setUser`, `clearUser`, `setAuthLoading`, `setAuthError`).
- Redux DevTools включён (`devTools: true`).

## Авторизация и хранение JWT

- JWT сохраняется в `localStorage` под ключом `acid-redux:jwt` и дублируется в cookie
  `acid_jwt` (`src/modules/authToken.ts`) — cookie нужна, чтобы токен был виден
  во вкладке **Application → Cookies** после F5.
- `securityWorker` в `src/api/index.ts` подставляет `Authorization: Bearer <token>`
  во все запросы сгенерированного клиента.
- Redux в память не сохраняется: после F5 интерфейс возвращается в состояние гостя,
  а JWT остаётся в `Application → Local Storage` / `Cookies`.
- При выходе JWT удаляется, состояние пользователя очищается, фильтр сбрасывается,
  затем список перезагружается.

## Mock-данные

Если бэкенд недоступен **и** пользователь не авторизован, thunk `fetchReactions`
подставляет коллекцию `ACID_REACTIONS_MOCK` (`src/modules/mock.ts`).
Mock фильтруется тем же условием, что уходит в API: диапазон молярной массы.
Для авторизованного пользователя ошибка выводится на страницу.

## Страница «Добавление» — `/add`

Пошаговая форма создания услуги: сначала черновик с медиа и названием, затем публикация
с описанием, молярной массой и концентрацией.

**Кнопки и поля:**

- **Хедер** — заголовок «Новая кислота»;
- **Превью «Фото»** — на шаге создания кнопка «Выбрать фото» открывает выбор изображения
  и показывает превью выбранного файла; на шаге публикации показывает фото из черновика;
- **Превью «Видео»** — аналогично открывает выбор видео и показывает превью; на шаге
  публикации показывает видео из черновика;
- **Поле «Название кислоты»** — название услуги (`acid_name`), без него форма не отправляется;
- **Кнопка «Далее»** — создаёт черновик (`createReaction`) и открывает форму публикации;
  блокируется, пока идёт запрос;
- **Поле «Описание»** — текст описания услуги (`description`), многострочное;
- **Поле «Молярная масса, г/моль»** — число, минимум 0, шаг 0.01;
- **Поле «Концентрация, %»** — число от 0 до 100, шаг 1;
- **Кнопка «Опубликовать»** — отправляет поля (`publishReaction`) и после успеха
  открывает `/tiles`.

Страница доступна только авторизованным: гость перенаправляется на `/login`.
При открытии загружается черновик (`GET /api/acids/draft`); если он уже есть,
форма создания пропускается. Не выбранные файлы в запрос не передаются; при ошибке
загрузки `onError` подставляет `/DefaultImage.svg` для фото и `/DefaultVideo.mp4`
для видео. Ошибки запросов выводятся над формой.

## Страница «Лента» — `/`

Полноэкранная карточка услуги в формате TikTok: видео на весь фон, текст поверх него.

**Кнопки и поля:**

- **Видео** — ролик услуги (`video_url`); если ссылки нет, подставляется
  `/DefaultVideo.mp4`, при ошибке загрузки `onError` также переключает на дефолтное видео,
  а при повторной ошибке показывается постер `/DefaultImage.svg`;
- **Постер** — изображение услуги (`image_url`), по умолчанию `/DefaultImage.svg`;
- **Название** — кислота и формула (`acid_name`, `acid_formula`) поверх видео;
- **Описание** — по умолчанию свёрнуто; клик по тексту раскрывает его полностью
  и сворачивает обратно;
- **Иконка «Лайк»** — количество лайков (`likes`), доступна только авторизованному;
- **Кнопка «→»** — показывает следующую услугу, список зациклен;
- **Чипы «М.м.» / «Конц.»** — молярная масса (`molar_mass`) и концентрация (`concentration`).

Переход из «Плитки» открывает выбранную услугу через `/?id=N`.
Во время запроса показывается блокирующий `LoadingOverlay`.

## Страница «Плитка» — `/tiles`

Список услуг сеткой под заголовком «Каталог реакций».

**Кнопки и поля:**

- **Заголовок** — «Каталог реакций»;
- **Фильтр по молярной массе** — двойной ползунок (`range`) со шкалой 0–200 г/моль
  и подписью текущего диапазона; значение хранится в Redux (`filters.massRange`);
- **Кнопка «Найти»** — применяет фильтр и повторяет `fetchReactions`; автозапросов
  при перемещении ползунка нет. Диапазон уходит в `GET /api/acids?min=&max=`;
- **Карточка услуги** (компонент `ReactionCard`):
  - изображение — при пустом `image_url` подставляется `/DefaultImage.svg`,
    при ошибке загрузки то же значение задаёт `onError`;
  - название кислоты и формула;
  - молярная масса и концентрация;
  - количество лайков (иконка сердца);
  - кнопка «Удалить» — только для своих услуг (`is_mine = 1`);
- **Клик по карточке** — открывает эту услугу на странице «Лента» (`/?id=N`);
- при отсутствии результатов выводится «Ничего не найдено :(».

## Страница «Вход» — `/login`

Форма входа по логину и паролю; после успешной авторизации открывается каталог.

**Кнопки и поля:**

- **Хедер** — заголовок «Вход»;
- **Поле «Имя пользователя»** — логин (`username`);
- **Поле «Пароль»** — пароль (`password`), ввод скрыт;
- **Кнопка «Войти»** — отправляет логин и пароль; блокируется, пока идёт запрос;
- **Предупреждение** — при пустых полях выводится «Введите имя пользователя и пароль»,
  при ошибке сервиса — «Неверное имя пользователя или пароль».

Авторизация выполняется вручную через axios (`POST /api/users/login`), без сгенерированного
клиента и thunk: JWT сохраняется в `localStorage` под ключом `acid-redux:jwt`, затем состояние
пользователя обновляется в Redux (`setUser`) и выполняется переход на `/tiles`.
После входа в панели навигации «Вход» заменяется на имя пользователя и «Выход».

## Порядок показа (скриншоты)

1. **1–2** — `/` и `/tiles` без запущенного сервиса (mock, режим гостя).
2. **3–6** — `/`, `/tiles`, `/add`, `/login` с запущенным бэкендом.
3. **7–8** — изменение записи в БД через Adminer и отображение изменений во фронтенде.
4. **9** — вход, F5: Redux снова гость, JWT остаётся в Local Storage / Cookies.
5. **10** — JWT из Application используется в Insomnia/Postman:
   `GET /api/acids` с `Authorization: Bearer <token>`; у своих услуг `is_mine = 1`.
6. **11–12** — состояния Redux в DevTools и axios в сгенерированном `Api.ts`.
7. **13–14** — thunk'и на сгенерированном клиенте с тематическими именами.
8. **15–16** — Network: запросы `/api/...` через прокси и `/s3/...` к MinIO.

## Проверки

```bash
cd frontend
npm run generate-api
npm run build
```
