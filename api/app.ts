import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { config } from './config.ts';
import { errorHandler } from './errors.ts';
import { enforceTrustedOrigin } from './middleware.ts';
import authRouter from './routes/auth.ts';
import customerRouter from './routes/customer.ts';
import { adminCollectionsRouter, collectionsRouter } from './routes/collections.ts';
import { adminProductsRouter, productsRouter } from './routes/products.ts';

const app = express();
app.disable('x-powered-by');
if (config.nodeEnv === 'production') app.set('trust proxy', 1);

app.use(helmet({
	contentSecurityPolicy: config.nodeEnv === 'production' ? {
		directives: {
			'default-src': ["'self'"],
			'script-src': ["'self'"],
			'style-src': ["'self'", "'unsafe-inline'"],
			'style-src-attr': ["'unsafe-inline'"],
			'img-src': ["'self'", 'data:', 'blob:'],
			'font-src': ["'self'", 'data:'],
			'connect-src': ["'self'"],
			'object-src': ["'none'"],
			'base-uri': ["'self'"],
			'frame-ancestors': ["'none'"],
			'form-action': ["'self'"],
		},
	} : false,
	crossOriginEmbedderPolicy: false,
}));

app.use(cors({
	origin(origin, callback) {
		if (!origin || config.origins.has(origin)) {
			callback(null, true);
			return;
		}
		callback(new Error('CORS_REJECTED'));
	},
	credentials: true,
	methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
	allowedHeaders: ['Content-Type', 'Idempotency-Key'],
	maxAge: 600,
}));
app.use(enforceTrustedOrigin(config.origins));
app.use(express.json({ limit: '16kb', strict: true }));
app.use(session({
	name: config.cookieName,
	secret: config.sessionSecret,
	resave: false,
	saveUninitialized: false,
	rolling: true,
	store: MongoStore.create({
		mongoUrl: config.mongoUri,
		collectionName: 'sessions',
		ttl: 4 * 60 * 60,
		stringify: false,
		autoRemove: 'native',
	}),
	cookie: {
		httpOnly: true,
		secure: config.cookieSecure,
		sameSite: 'strict',
		path: '/',
		maxAge: 4 * 60 * 60 * 1000,
	},
}));
app.use('/api', rateLimit({
	windowMs: 60 * 1000,
	limit: 120,
	standardHeaders: true,
	legacyHeaders: false,
}));

app.get('/api/health', (_request, response) => {
	if (mongoose.connection.readyState !== 1) {
		response.status(503).json({ status: 'unavailable' });
		return;
	}
	response.json({ status: 'ok' });
});
app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/admin/products', adminProductsRouter);
app.use('/api', collectionsRouter);
app.use('/api/admin/collections', adminCollectionsRouter);
app.use('/api', customerRouter);
app.use('/api', (_request, response) => response.status(404).json({ error: 'Not found.' }));
app.use(errorHandler);

export default app;
