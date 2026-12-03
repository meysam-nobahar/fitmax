import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { initDb } from './db.js';
import { seedAll } from './seed.js';
import { config, ROOT } from './config.js';
import { errorHandler, notFoundHandler } from './lib/http.js';
import { startScheduler } from './scheduler.js';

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
