# Frontend

Next.js application for the browser voice assistant.

## Tech

- Next.js
- React
- TypeScript
- Socket.IO client
- Tailwind CSS

## Structure

```text
apps/frontend/
  app/          App Router pages and layout
  components/   UI components
  services/     API, websocket, audio, and i18n helpers
  styles/       Global styles
```

## Scripts

```bash
npm run dev --workspace=frontend
npm run build --workspace=frontend
npm run start --workspace=frontend
```

Environment variables live in `.env.example`.
