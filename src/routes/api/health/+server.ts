import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { MODEL_COUNT, MODEL_ROUTE_TOTAL } from '$lib/data/models';
import { STUDIOS } from '$lib/data/studios';

export const GET: RequestHandler = () => json({
  ok: true,
  service: 'gurustudio',
  version: '2.4.0',
  time: new Date().toISOString(),
  edge: true,
  studios: STUDIOS.length,
  models: MODEL_COUNT,
  routes: MODEL_ROUTE_TOTAL,
  capabilities: ['generate', 'storyboard', 'shorts', 'voice', 'mcp', 'sync']
}, { headers: { 'cache-control': 'no-store', 'content-type': 'application/json' } });
