import 'dotenv/config';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function required(name: string, minimumLength = 1): string {
	const value = process.env[name]?.trim();
	if (!value || value.length < minimumLength) {
		throw new Error(`Missing or invalid required environment variable: ${name}`);
	}
	return value;
}

const origins = new Set(
	required('APP_ORIGINS')
		.split(',')
		.map((origin) => origin.trim())
		.filter(Boolean),
);

for (const origin of origins) {
	const parsed = new URL(origin);
	if (parsed.origin !== origin || !['http:', 'https:'].includes(parsed.protocol)) {
		throw new Error('APP_ORIGINS must contain exact HTTP or HTTPS origins.');
	}
	if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
		throw new Error('Production APP_ORIGINS must use HTTPS.');
	}
}

const mongoUri = required('MONGODB_URI');
const nodeEnv = process.env.NODE_ENV ?? 'development';
const smtpPort = Number(process.env.SMTP_PORT ?? 1025);
if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
	throw new Error('SMTP_PORT must be a valid TCP port.');
}
if (nodeEnv === 'production' && !mongoUri.startsWith('mongodb+srv://') && !/[?&](tls|ssl)=true(?:&|$)/i.test(mongoUri)) {
	throw new Error('Production MongoDB connections must enable TLS.');
}

export const config = {
	nodeEnv,
	port: Number(process.env.API_PORT ?? 4000),
	host: process.env.API_HOST?.trim() || '127.0.0.1',
	mongoUri,
	sessionSecret: required('SESSION_SECRET', 64),
	otpPepper: required('OTP_PEPPER', 64),
	origins,
	smtpHost: required('SMTP_HOST'),
	smtpPort,
	smtpUser: process.env.SMTP_USER?.trim() ?? '',
	smtpPassword: process.env.SMTP_PASSWORD ?? '',
	smtpFrom: process.env.SMTP_FROM?.trim() || 'Bulldozed <no-reply@bulldozed.local>',
	productImageDirectory: resolve(
		process.env.PRODUCT_IMAGE_DIRECTORY?.trim() || fileURLToPath(new URL('../data/product-images', import.meta.url)),
	),
	publicDirectory: resolve(
		process.env.PUBLIC_DIRECTORY?.trim() || fileURLToPath(new URL('../public', import.meta.url)),
	),
	assetVariantDirectory: resolve(
		process.env.ASSET_VARIANT_DIRECTORY?.trim() || fileURLToPath(new URL('../data/asset-variants', import.meta.url)),
	),
	cookieName: process.env.NODE_ENV === 'production' ? '__Host-bulldozed.sid' : 'bd.sid',
	cookieSecure: process.env.NODE_ENV === 'production',
} as const;

if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
	throw new Error('API_PORT must be a valid TCP port.');
}
