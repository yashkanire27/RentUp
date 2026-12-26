import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectMongo() {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Connected to ${env.mongoUri}`);
    return true;
  } catch (err) {
    console.warn(`[MongoDB] Connection failed: ${err.message}`);
    return false;
  }
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}
