import mongoose from 'mongoose';
import { config } from './config.ts';

export async function connectDatabase() {
	mongoose.set('sanitizeFilter', true);
	await mongoose.connect(config.mongoUri, {
		autoIndex: false,
		serverSelectionTimeoutMS: 10_000,
	});
}
