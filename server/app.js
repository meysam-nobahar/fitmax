import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { initDb, getDb } from './db.js';
import { seedAll } from './seed.js';
import { config, ROOT } from './config.js';
import { errorHandler, notFoundHandler } from './lib/http.js';
import { startScheduler } from './scheduler.js';
import { rendererStatus } from './services/storyCardService.js';

import authRoutes from './routes/auth.js';
import peopleRoutes from './routes/people.js';
import categoriesRoutes from './routes/categories.js';
import occasionsRoutes from './routes/occasions.js';
import calendarRoutes from './routes/calendar.js';
import dashboardRoutes from './routes/dashboard.js';
import notificationsRoutes from './routes/notifications.js';
import remindersRoutes from './routes/reminders.js';
import telegramRoutes from './routes/telegram.js';
import settingsRoutes from './routes/settings.js';
import activityRoutes from './routes/activity.js';
import reportsRoutes from './routes/reports.js';
import storycardsRoutes from './routes/storycards.js';
import crmRoutes from './routes/crm.js';

let initialized = false;
let schedulerStarted = false;

export function createApp({ serveStatic = false, startScheduling = true } = {}) {
  if (!initialized) {
    initDb();
    seedAll();
    initialized = true;
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  // Public diagnostic endpoint: which storage backend this instance is using.
  // It never exposes a connection string or any user data.
  app.get('/api/health', (req, res) => {
    res.set('cache-control', 'no-store');
    const out = {
      ok: true,
      db: config.usesPostgres ? 'postgres' : 'sqlite',
      env: {
        DATABASE_URL: Boolean(process.env.DATABASE_URL),
        POSTGRES_URL: Boolean(process.env.POSTGRES_URL),
      },
    };
    if (config.usesPostgres) {
      try {
        out.dbOk = Boolean(getDb().prepare('SELECT 1 AS ok').get());
      } catch (e) {
        out.dbOk = false;
        out.dbError = String(e.message).slice(0, 160);
      }
    }
    // `?renderer=1` also proves the native canvas + bundled font work on this host.
    if (req.query.renderer) {
      try {
        out.renderer = rendererStatus();
      } catch (e) {
        out.renderer = { ok: false, error: String(e.message).slice(0, 160) };
      }
    }
    res.json(out);
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/people', peopleRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/occasions', occasionsRoutes);
  app.use('/api/calendar', calendarRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/reminders', remindersRoutes);
  app.use('/api/telegram', telegramRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/activity', activityRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/storycards', storycardsRoutes);
  app.use('/api/crm', crmRoutes);

  app.use('/uploads', express.static(config.uploadsDir, { fallthrough: false }));

  if (serveStatic) {
    const dist = path.join(ROOT, 'dist', 'client');
    if (fs.existsSync(dist)) {
      app.use(express.static(dist));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
        res.sendFile(path.join(dist, 'index.html'));
      });
    }
  }

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  if (startScheduling && !schedulerStarted) {
    startScheduler();
    schedulerStarted = true;
  }

  return app;
}

export default createApp;
