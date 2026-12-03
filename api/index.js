import { createApp } from '../server/app.js';

// Vercel entry point. The SPA is served from dist/client by the CDN; this
// function only handles /api/* and /uploads/* (see vercel.json rewrites).
// The in-process scheduler is disabled: serverless instances do not live long
// enough for a timer loop. Run `npm run reminders:run` from a cron on a
// long-lived host instead.
const app = createApp({ serveStatic: false, startScheduling: false });

export default app;
