import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from './config.ts';

const BCRYPT_COST = 12;

export async function hashPassword(password: string) {
	return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, passwordHash: string) {
	return bcrypt.compare(password, passwordHash);
}

export function createOtp() {
	return String(randomInt(100_000, 1_000_000));
}

export function hashOtp(email: string, purpose: string, code: string) {
	return createHmac('sha256', config.otpPepper)
		.update(`${email}:${purpose}:${code}`)
		.digest('hex');
}

export function compareHashes(left: string, right: string) {
	const leftBuffer = Buffer.from(left, 'hex');
	const rightBuffer = Buffer.from(right, 'hex');
	return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}
