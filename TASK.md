# Тестовое задание

Сделать сайт на последней актуальной версии Next.js, который будет брать данные с https://jsonplaceholder.typicode.com/

С jsonplaceholder должны использоваться следующие эндпоинты:

- `posts`
- `posts/{ id }`
- `posts/{ id }/comments`

Сайт должен содержать 3 страницы:

### Главная страница: `/`

- Выводит список из 12 постов с короткими сниппетами контента.
- Содержит кнопку **Show More** для подгрузки следующих 12 постов.

### Страница поста: `/post-{ id }`

- Вывод полного текста поста.
- Содержит кнопку для перехода на страницу комментариев.

### Страница комментариев: `/post-{ id }-comments`

- Выводит список комментариев к посту и содержит форму для отправки комментария.
- После отправки формы новый комментарий должен отобразиться на странице.
- JSON Placeholder поддерживает POST-запросы на `/posts/{ id }/comments`.

Можно использовать любую библиотеку готовых компонентов.

> ⚠️ Нюанс с нестандартным для Next.js роутингом — важный критерий выполнения задания.

Креативность и демонстрация знаний сверх необходимого для формального выполнения задания приветствуется.

## Требования

- Использование App Router.
- Использование TypeScript.
- Нужно подготовить `Dockerfile` для сборки и запуска проекта в нём.

## Ожидаемый результат

Git-репозиторий или zip-архив, содержащий в себе все файлы проекта.

---

## Как решение отражено в этом репозитории

- Роутинг: [`docs/adr/0001-routing.md`](docs/adr/0001-routing.md)
- Рендеринг и кэш: [`docs/adr/0002-cache-components-and-rendering.md`](docs/adr/0002-cache-components-and-rendering.md)
- Show More и URL-состояние: [`docs/adr/0003-feed-url-state.md`](docs/adr/0003-feed-url-state.md)
- Комментарии: [`docs/adr/0004-comments-server-actions.md`](docs/adr/0004-comments-server-actions.md)
- Proxy, канонические URL и серверный 404: [`docs/adr/0005-proxy-canonical-urls-and-404.md`](docs/adr/0005-proxy-canonical-urls-and-404.md)
- localStorage-комментарии, тема и клавиши: [`docs/adr/0006-browser-local-comments-and-ui-polish.md`](docs/adr/0006-browser-local-comments-and-ui-polish.md)
- Полный обзор, запуск и тесты: [`README.md`](README.md)
- Живое демо: <https://cyberyozh-test-task.vercel.app>
