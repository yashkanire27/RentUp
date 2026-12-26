import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { connectMongo, isMongoConnected } from './config/db.js';
import { initRedis, isRedisConnected } from './config/redis.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import { LOCAL_UPLOADS_DIR } from './services/storageService.js';
import { Listing, Promotion, RentalRequest } from './models/index.js';
import { MAX_REPLACEMENT_VALUE_INR, INSPECTION_WINDOW_HOURS, INITIAL_CITIES } from './utils/constants.js';

import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import categoriesRoutes from './routes/categories.routes.js';
import listingsRoutes from './routes/listings.routes.js';
import rentalsRoutes from './routes/rentals.routes.js';
import { createMessagesRouter } from './routes/messages.routes.js';
import {
  notificationsRouter,
  promotionsRouter,
  reportsRouter,
  reviewsRouter,
} from './routes/misc.routes.js';
import adminRoutes from './routes/admin.routes.js';

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: env.clientUrl,
    credentials: true,
  },
});

io.of('/chat').on('connection', (socket) => {
  socket.on('conversation:join', ({ conversationId }) => {
    if (conversationId) socket.join(`conv:${conversationId}`);
  });
});

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(LOCAL_UPLOADS_DIR));
app.use('/api', apiLimiter);

// Health & Public Config
app.get('/api/health', (_req, res) => {
  const mongoOk = isMongoConnected();
  res.json({
    success: true,
    data: {
      status: mongoOk ? 'ok' : 'degraded',
      stack: 'MERN',
      brand: env.brandName,
      mongodb: mongoOk,
      redis: isRedisConnected(),
      devMockOtpEnabled: env.devMockOtpEnabled,
      maxReplacementValue: MAX_REPLACEMENT_VALUE_INR,
      inspectionWindowHours: INSPECTION_WINDOW_HOURS,
      cities: INITIAL_CITIES,
    },
  });
});

// Core REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/listings', listingsRoutes);
app.use('/api/rentals', rentalsRoutes);
app.use('/api/messages', createMessagesRouter(() => io));
app.use('/api/notifications', notificationsRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/promotions', promotionsRouter);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'API endpoint not found.' },
  });
});

app.use(errorHandler);

// Periodic 15-minute sweep: 12-hour auto-refund & boost expiry
function startBackgroundJobs() {
  const timer = setInterval(async () => {
    if (!isMongoConnected()) return;
    try {
      const now = new Date();
      // Auto-refund expired inspections with no claim
      const expiredRentals = await RentalRequest.find({
        status: 'INSPECTION_PENDING',
        inspectionDeadlineAt: { $lte: now },
        'damageClaim.status': { $ne: 'OPEN' },
      });
      for (const r of expiredRentals) {
        r.status = 'COMPLETED';
        r.depositStatus = 'REFUND_INITIATED';
        r.depositRefundedAmount = r.securityDeposit;
        r.timeline.push({
          status: 'COMPLETED',
          note: '12-hour inspection elapsed with no claim. Full deposit refund initiated.',
        });
        await r.save();
      }

      // Expire elapsed promotions
      const expiredPromos = await Promotion.find({ status: 'ACTIVE', endsAt: { $lte: now } });
      for (const p of expiredPromos) {
        p.status = 'EXPIRED';
        await p.save();
        await Listing.updateOne({ _id: p.listing }, { $set: { isFeatured: false, featuredUntil: null } });
      }
    } catch (err) {
      console.warn('[Jobs] Sweep warning:', err.message);
    }
  }, 15 * 60 * 1000);
  timer.unref();
}

async function start() {
  initRedis();
  await connectMongo();
  startBackgroundJobs();
  server.listen(env.port, () => {
    console.log(`[RentUp Server] Listening on http://localhost:${env.port}/api (env=${env.nodeEnv})`);
  });
}

start();
