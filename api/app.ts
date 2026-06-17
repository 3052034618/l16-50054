import express from 'express';
import cors from 'cors';
import authRoutes, { getAuthUser } from './routes/auth.js';
import contentRoutes from './routes/content.js';
import reviewRoutes from './routes/review.js';
import statsRoutes from './routes/stats.js';
import configRoutes from './routes/config.js';
import { startRetryScheduler } from './services/WebhookService.js';
import { releaseExpired } from './services/ContentService.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/content', contentRoutes);
  app.use('/api/review', reviewRoutes);
  app.use('/api/stats', statsRoutes);
  app.use('/api/config', configRoutes);

  app.use((err: any, req: express.Request, res: express.Response, _next: any) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  });

  return app;
}

export function startBackgroundTasks() {
  startRetryScheduler();
  setInterval(() => {
    try {
      const n = releaseExpired();
      if (n > 0) console.log(`[LockExpire] Released ${n} expired task locks`);
    } catch (e) {
      console.error('[LockExpire] Error:', e);
    }
  }, 60000);
}

export default createApp;
