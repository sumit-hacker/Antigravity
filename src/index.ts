import Fastify from 'fastify';
import cors from '@fastify/cors';
import { PrismaClient } from '@prisma/client';
import { createClient } from 'redis';

const fastify = Fastify({ logger: true });
const prisma = new PrismaClient();
const redis = createClient({ url: process.env.REDIS_URL });

// Base62 Character Set
const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function toBase62(num: number): string {
  if (num === 0) return BASE62[0];
  let arr = [];
  let base = BASE62.length;
  while (num) {
    arr.push(BASE62[num % base]);
    num = Math.floor(num / base);
  }
  return arr.reverse().join('');
}

// Connect to Redis
redis.on('error', (err) => console.log('Redis Client Error', err));
redis.connect().then(() => console.log('Connected to Redis'));

fastify.register(cors, { origin: '*' });

// Health Check
fastify.get('/health', async () => {
  return { status: 'ok' };
});

// Shorten URL
fastify.post<{ Body: { url: string; alias?: string } }>('/api/shorten', async (request, reply) => {
  const { url, alias } = request.body;

  if (!url) {
    return reply.code(400).send({ error: 'URL is required' });
  }

  try {
    let shortCode = alias;

    if (shortCode) {
      // Check if alias exists
      const existing = await prisma.link.findUnique({ where: { shortCode } });
      if (existing) {
        return reply.code(409).send({ error: 'Alias already in use' });
      }
    } else {
      // Generate new code
      // Simple strategy: Use ID counter. In prod, use a distributed ID generator (Snowflake) or random string with retry.
      // For this demo, we'll insert first to get ID, then update with code.
      // A better approach for high scale is pre-generating keys or using random strings.
      // Let's use random string for now to avoid 2 DB calls.
      shortCode = Math.random().toString(36).substring(2, 8);
    }

    const link = await prisma.link.create({
      data: {
        original: url,
        shortCode: shortCode!,
      },
    });

    // Cache it
    await redis.set(link.shortCode, link.original);

    return { shortCode: link.shortCode, original: link.original };
  } catch (error) {
    request.log.error(error);
    return reply.code(500).send({ error: 'Internal Server Error' });
  }
});

// Redirect
fastify.get<{ Params: { alias: string } }>('/api/:alias', async (request, reply) => {
  const { alias } = request.params;

  // 1. Check Cache
  const cachedUrl = await redis.get(alias);
  if (cachedUrl) {
    // Async tracking (fire and forget)
    // In prod, push to a queue (Kafka/BullMQ) to process analytics later
    prisma.link.findUnique({ where: { shortCode: alias } }).then(link => {
        if(link) {
             prisma.click.create({
                data: {
                    linkId: link.id,
                    ip: request.ip,
                    userAgent: request.headers['user-agent'] || ''
                }
            }).catch(err => console.error("Analytics Error", err));
        }
    });

    return reply.redirect(cachedUrl);
  }

  // 2. Check DB
  const link = await prisma.link.findUnique({ where: { shortCode: alias } });

  if (!link) {
    return reply.code(404).send({ error: 'Link not found' });
  }

  // 3. Cache it for next time
  await redis.set(alias, link.original);

  // 4. Track Click
  await prisma.click.create({
      data: {
          linkId: link.id,
          ip: request.ip,
          userAgent: request.headers['user-agent'] || ''
      }
  });

  return reply.redirect(link.original);
});

// Analytics Endpoint
fastify.get<{ Params: { alias: string } }>('/api/stats/:alias', async (request, reply) => {
    const { alias } = request.params;
    const link = await prisma.link.findUnique({
        where: { shortCode: alias },
        include: { _count: { select: { clicks: true } } }
    });

    if (!link) return reply.code(404).send({ error: 'Link not found' });

    return {
        shortCode: link.shortCode,
        original: link.original,
        clicks: link._count.clicks
    };
});

const start = async () => {
  try {
    await fastify.listen({ port: parseInt(process.env.PORT || '3000'), host: '0.0.0.0' });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
