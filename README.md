# Arev

Настольное приложение для Windows: каталог фильмов и сериалов через TMDB, поиск раздач и потоковое воспроизведение.

## Технологии

- Electron
- React
- TypeScript
- Vite via electron-vite
- TMDB catalog via Lampa's publicly reachable TMDB proxy and image mirrors
- JacRed, TorrServer and mpv integrations

## Требования

- Node.js 20.19+ (or a compatible newer LTS release)
- npm

## Разработка

```bash
npm install
npm run dev
```

## Сборка приложения

```bash
npm run build
npm run preview
```

## Благодарности

- [Lampa](https://github.com/yumata/lampa-source) for the TMDB proxy and image-mirror approach used by the catalog integration.

Arev is an independent project and is not affiliated with or endorsed by Lampa or TMDB. Proxy availability and access policies are controlled by their respective operators.
