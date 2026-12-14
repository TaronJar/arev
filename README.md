# Arev

A Windows desktop application for discovering movies and series through TMDB and finding torrent releases for streaming.

## Stack

- Electron
- React
- TypeScript
- Vite via electron-vite
- TMDB catalog via Lampa's publicly reachable TMDB proxy and image mirrors
- JacRed, TorrServer and mpv integrations

## Requirements

- Node.js 20.19+ (or a compatible newer LTS release)
- npm

## Development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Acknowledgements

- [Lampa](https://github.com/yumata/lampa-source) for the TMDB proxy and image-mirror approach used by the catalog integration.

Arev is an independent project and is not affiliated with or endorsed by Lampa or TMDB. Proxy availability and access policies are controlled by their respective operators.
