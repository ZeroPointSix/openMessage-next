import path from 'node:path';
import AutoLoad from '@fastify/autoload';
import Cors from '@fastify/cors';
import Helmet from '@fastify/helmet';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import UnderPressure from '@fastify/under-pressure';
import type { FastifyInstance } from 'fastify';
import { checkPostgresHealth } from '#src/adapters/persistence/postgres-health-check.ts';
import { di } from '#src/server/di/index.ts';
import { getDb } from '#src/shared/db/postgres.ts';

export default async function createServer(fastify: FastifyInstance) {
  await fastify.register(Helmet, { global: true });

  await fastify.register(Cors, { origin: false });

  await fastify.register(AutoLoad, {
    dir: path.join(import.meta.dirname, 'plugins'),
    dirNameRoutePrefix: false,
    ignoreFilter: /\.spec\.[jt]s$/,
  });

  await di(fastify);

  const interfacesDir = path.join(import.meta.dirname, '../interfaces');
  await fastify.register(AutoLoad, {
    dir: interfacesDir,
    dirNameRoutePrefix: false,
    matchFilter: (routePath) => /(endpoints|messages)\.route\.ts$/.test(routePath),
  });

  await fastify.register(AutoLoad, {
    dir: interfacesDir,
    dirNameRoutePrefix: false,
    options: {
      prefix: '/api',
    },
    matchFilter: (routePath) =>
      /\.route\.ts$/.test(routePath) && !/(endpoints|messages)\.route\.ts$/.test(routePath),
  });

  await fastify.register(UnderPressure, {
    healthCheck: () => checkPostgresHealth(getDb()),
    healthCheckInterval: 5000,
    exposeStatusRoute: {
      routeOpts: { logLevel: 'silent' },
      url: '/health',
    },
  });

  return fastify.withTypeProvider<TypeBoxTypeProvider>();
}
