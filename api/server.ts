import { createApp, startBackgroundTasks } from './app.js';

const app = createApp();
const port = process.env.PORT ? Number(process.env.PORT) : 3002;

app.listen(port, () => {
  console.log(`[server] API server listening on http://localhost:${port}`);
  startBackgroundTasks();
  console.log('[server] Background schedulers started');
});

export default app;
