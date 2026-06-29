import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { menu } from './routes/menu';
import { triggers } from './routes/triggers';

// ADAPTIDE Phase 1 server: only the endpoints needed to create the demo post
// and respond to install. No Redis, scheduler, realtime, or gameplay APIs;
// the combat slice is entirely client-side.
const app = new Hono();
const internal = new Hono();

internal.route('/menu', menu);
internal.route('/triggers', triggers);

app.route('/internal', internal);

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
