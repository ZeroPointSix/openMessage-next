import assert from 'node:assert/strict';
import test from 'node:test';
import UnderPressure from '@fastify/under-pressure';
import Fastify from 'fastify';
import errorHandler from './error-handler.ts';

test('preserves HTTP 503 for a failed external health check', async () => {
  const app = Fastify({ ajv: { customOptions: { keywords: ['example'] } } });
  try {
    await app.register(errorHandler);
    await app.register(UnderPressure, {
      healthCheck: async () => false,
      exposeStatusRoute: { url: '/health', routeOpts: {} },
    });
    const response = await app.inject({ method: 'GET', url: '/health' });
    assert.equal(response.statusCode, 503);
    assert.equal(response.json().statusCode, 503);
    assert.equal(response.json().error, 'Service Unavailable');
  } finally {
    await app.close();
  }
});

test('unexpected errors remain HTTP 500 without exposing private details', async () => {
  const app = Fastify({ ajv: { customOptions: { keywords: ['example'] } } });
  try {
    await app.register(errorHandler);
    app.get('/failure', async () => {
      throw new Error('private database detail');
    });
    const response = await app.inject({ method: 'GET', url: '/failure' });
    assert.equal(response.statusCode, 500);
    assert.equal(response.json().message, 'Internal Server Error');
    assert.ok(!response.body.includes('private database detail'));
  } finally {
    await app.close();
  }
});
