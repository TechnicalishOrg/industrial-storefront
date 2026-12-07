import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import type { Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { config } from '../config.ts';
import { sendOtpEmail } from '../email.ts';
import { VerificationModel, UserModel } from '../models.ts';
import { currentUser, requireUser } from '../middleware.ts';
import { compareHashes, createOtp, hashOtp, hashPassword, verifyPassword } from '../security.ts';
import { serializeUser } from '../serializers.ts';

const authRouter = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const otpLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const otpLifetimeMs = 5 * 60 * 1000;
const genericRegistrationMessage = 'If the details can be used, a verification code will be sent shortly.';
const genericResetMessage = 'If an account matches that email, reset instructions will be sent shortly.';

const emailSchema = z.string().trim().email().max(254);
const passwordSchema = z.string()
	.min(12, 'Use at least 12 characters.')
	.max(72, 'Password must be 72 bytes or fewer.')
	.refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be 72 bytes or fewer.');
const phoneSchema = z.string().trim().regex(/^[+0-9 ()-]{7,24}$/);
const registrationSchema = z.object({
	name: z.string().trim().min(2).max(100),
	email: emailSchema,
	phone: phoneSchema,
	password: passwordSchema,
}).strict();
const otpSchema = z.object({
	email: emailSchema,
	code: z.string().regex(/^\d{6}$/),
}).strict();

async function regenerateSession(request: Request, userId: string) {
	await new Promise<void>((resolve, reject) => {
		request.session.regenerate((error) => error ? reject(error) : resolve());
	});
	request.session.userId = userId;
}

authRouter.post('/register', otpLimiter, async (request, response) => {
	const input = registrationSchema.parse(request.body);
	const email = input.email.toLowerCase();
	const code = createOtp();
	const verification = {
		email,
		purpose: 'register' as const,
		codeHash: hashOtp(email, 'register', code),
		passwordHash: await hashPassword(input.password),
		name: input.name,
		phone: input.phone,
		attempts: 0,
		expiresAt: new Date(Date.now() + otpLifetimeMs),
	};

	await VerificationModel.findOneAndUpdate(
		{ email, purpose: 'register' },
		verification,
		{ upsert: true, setDefaultsOnInsert: true },
	);
	try {
		await sendOtpEmail(email, code, 'register');
	} catch {
		await VerificationModel.deleteOne({ email, purpose: 'register' });
		response.status(503).json({ error: 'Email verification is temporarily unavailable.' });
		return;
	}
	response.status(202).json({ message: genericRegistrationMessage });
});

const resendSchema = z.object({ email: emailSchema }).strict();
authRouter.post('/resend-registration', otpLimiter, async (request, response) => {
	const { email: rawEmail } = resendSchema.parse(request.body);
	const email = rawEmail.toLowerCase();
	const pending = await VerificationModel.findOne({
		email,
		purpose: 'register',
		expiresAt: mongoose.trusted({ $gt: new Date() }),
	});
	if (pending) {
		const code = createOtp();
		pending.codeHash = hashOtp(email, 'register', code);
		pending.attempts = 0;
		pending.expiresAt = new Date(Date.now() + otpLifetimeMs);
		await pending.save();
		try {
			await sendOtpEmail(email, code, 'register');
		} catch {
			console.error('registration_email_delivery_failed');
		}
	}
	response.status(202).json({ message: genericRegistrationMessage });
});

authRouter.post('/verify-registration', otpLimiter, async (request, response) => {
	const input = otpSchema.parse(request.body);
	const email = input.email.toLowerCase();
	const pending = await VerificationModel.findOne({
		email,
		purpose: 'register',
		expiresAt: mongoose.trusted({ $gt: new Date() }),
		attempts: mongoose.trusted({ $lt: 5 }),
	}).select('+codeHash +passwordHash');

	if (!pending || !pending.passwordHash || !compareHashes(pending.codeHash, hashOtp(email, 'register', input.code))) {
		if (pending) {
			pending.attempts += 1;
			await pending.save();
			if (pending.attempts >= 5) await VerificationModel.deleteOne({ _id: pending._id });
		}
		response.status(400).json({ error: 'The code is invalid or expired.' });
		return;
	}

	try {
		const user = await UserModel.create({
			name: pending.name,
			email,
			phone: pending.phone,
			passwordHash: pending.passwordHash,
			role: 'customer',
			emailVerified: true,
		});
		await VerificationModel.deleteOne({ _id: pending._id });
		await regenerateSession(request, String(user._id));
		response.status(201).json({ user: serializeUser(user) });
	} catch (error) {
		if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
			await VerificationModel.deleteOne({ _id: pending._id });
			response.status(400).json({ error: 'The code is invalid or expired.' });
			return;
		}
		throw error;
	}
});

const loginSchema = z.object({
	email: emailSchema,
	password: z.string().min(1).max(72),
}).strict();
const dummyPasswordHash = await hashPassword(randomBytes(32).toString('hex'));

authRouter.post('/login', loginLimiter, async (request, response) => {
	const input = loginSchema.parse(request.body);
	const user = await UserModel.findOne({ email: input.email.toLowerCase() })
		.select('+passwordHash name email phone role emailVerified');

	const passwordMatches = await verifyPassword(input.password, user?.passwordHash ?? dummyPasswordHash);

	if (!user || !user.emailVerified || !passwordMatches || user.role === 'admin') {
		response.status(401).json({ error: 'Email or password is incorrect.' });
		return;
	}
	await regenerateSession(request, String(user._id));
	response.json({ user: serializeUser(user) });
});

authRouter.post('/admin/login', loginLimiter, async (request, response) => {
	const input = loginSchema.parse(request.body);
	const user = await UserModel.findOne({ email: input.email.toLowerCase() })
		.select('+passwordHash name email phone role emailVerified');

	const passwordMatches = await verifyPassword(input.password, user?.passwordHash ?? dummyPasswordHash);

	if (!user || !user.emailVerified || !passwordMatches || user.role !== 'admin') {
		response.status(401).json({ error: 'Email or password is incorrect.' });
		return;
	}
	await regenerateSession(request, String(user._id));
	response.json({ user: serializeUser(user) });
});

authRouter.post('/logout', async (request, response, next) => {
	if (!request.session.userId) {
		response.clearCookie(config.cookieName, {
			httpOnly: true,
			secure: config.cookieSecure,
			sameSite: 'strict',
			path: '/',
		});
		response.status(204).end();
		return;
	}
	request.session.destroy((error) => {
		if (error) {
			next(error);
			return;
		}
		response.clearCookie(config.cookieName, {
			httpOnly: true,
			secure: config.cookieSecure,
			sameSite: 'strict',
			path: '/',
		});
		response.status(204).end();
	});
});

authRouter.get('/me', async (request, response) => {
	if (!request.session.userId) {
		response.json({ user: null });
		return;
	}
	const user = await UserModel.findById(request.session.userId).select('name email phone role emailVerified');
	if (!user || !user.emailVerified) {
		request.session.destroy(() => undefined);
		response.json({ user: null });
		return;
	}
	response.json({ user: serializeUser(user) });
});

const profileSchema = z.object({
	name: z.string().trim().min(2).max(100),
	phone: phoneSchema,
}).strict();
authRouter.put('/profile', requireUser, async (request, response) => {
	const input = profileSchema.parse(request.body);
	const user = await UserModel.findByIdAndUpdate(
		currentUser(request).id,
		{ $set: input },
		{ returnDocument: 'after', runValidators: true },
	);
	if (!user) {
		response.status(401).json({ error: 'Authentication required.' });
		return;
	}
	response.json({ user: serializeUser(user) });
});

const changeEmailSchema = z.object({ email: emailSchema }).strict();
authRouter.post('/change-email', requireUser, otpLimiter, async (request, response) => {
	const { email: rawEmail } = changeEmailSchema.parse(request.body);
	const email = rawEmail.toLowerCase();
	const owner = currentUser(request);
	if (email === owner.email.toLowerCase()) {
		response.status(400).json({ error: 'That is already your email address.' });
		return;
	}
	if (await UserModel.exists({ email })) {
		response.status(409).json({ error: 'That email address is already in use.' });
		return;
	}

	const code = createOtp();
	await VerificationModel.findOneAndUpdate(
		{ email, purpose: 'email-change' },
		{
			email,
			purpose: 'email-change',
			userId: owner.id,
			codeHash: hashOtp(email, 'email-change', code),
			attempts: 0,
			expiresAt: new Date(Date.now() + otpLifetimeMs),
		},
		{ upsert: true, setDefaultsOnInsert: true },
	);
	try {
		await sendOtpEmail(email, code, 'email-change');
	} catch {
		await VerificationModel.deleteOne({ email, purpose: 'email-change', userId: owner.id });
		response.status(503).json({ error: 'Email verification is temporarily unavailable.' });
		return;
	}
	response.status(202).json({ message: 'A verification code has been sent to your new email address.' });
});

const verifyEmailChangeSchema = otpSchema;
authRouter.post('/verify-email-change', requireUser, otpLimiter, async (request, response) => {
	const input = verifyEmailChangeSchema.parse(request.body);
	const email = input.email.toLowerCase();
	const owner = currentUser(request);
	const pending = await VerificationModel.findOne({
		email,
		purpose: 'email-change',
		userId: owner.id,
		expiresAt: mongoose.trusted({ $gt: new Date() }),
		attempts: mongoose.trusted({ $lt: 5 }),
	}).select('+codeHash');

	if (!pending || !compareHashes(pending.codeHash, hashOtp(email, 'email-change', input.code))) {
		if (pending) {
			pending.attempts += 1;
			await pending.save();
			if (pending.attempts >= 5) await VerificationModel.deleteOne({ _id: pending._id });
		}
		response.status(400).json({ error: 'The code is invalid or expired.' });
		return;
	}

	try {
		const user = await UserModel.findByIdAndUpdate(
			owner.id,
			{ $set: { email, emailVerified: true } },
			{ returnDocument: 'after', runValidators: true },
		);
		if (!user) {
			response.status(401).json({ error: 'Authentication required.' });
			return;
		}
		await VerificationModel.deleteOne({ _id: pending._id });
		response.json({ user: serializeUser(user) });
	} catch (error) {
		if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
			response.status(409).json({ error: 'That email address is already in use.' });
			return;
		}
		throw error;
	}
});

const resetRequestSchema = z.object({ email: emailSchema }).strict();
authRouter.post('/forgot-password', otpLimiter, async (request, response) => {
	const { email: rawEmail } = resetRequestSchema.parse(request.body);
	const email = rawEmail.toLowerCase();
	const user = await UserModel.findOne({ email, emailVerified: true }).select('_id');
	if (user) {
		const code = createOtp();
		await VerificationModel.findOneAndUpdate(
			{ email, purpose: 'reset' },
			{
				email,
				purpose: 'reset',
				codeHash: hashOtp(email, 'reset', code),
				attempts: 0,
				expiresAt: new Date(Date.now() + otpLifetimeMs),
			},
			{ upsert: true, setDefaultsOnInsert: true },
		);
		try {
			await sendOtpEmail(email, code, 'reset');
		} catch {
			await VerificationModel.deleteOne({ email, purpose: 'reset' });
			console.error('password_reset_email_delivery_failed');
		}
	}
	response.status(202).json({ message: genericResetMessage });
});

const resetSchema = otpSchema.extend({ password: passwordSchema }).strict();
authRouter.post('/reset-password', otpLimiter, async (request, response) => {
	const input = resetSchema.parse(request.body);
	const email = input.email.toLowerCase();
	const pending = await VerificationModel.findOne({
		email,
		purpose: 'reset',
		expiresAt: mongoose.trusted({ $gt: new Date() }),
		attempts: mongoose.trusted({ $lt: 5 }),
	}).select('+codeHash');
	if (!pending || !compareHashes(pending.codeHash, hashOtp(email, 'reset', input.code))) {
		if (pending) {
			pending.attempts += 1;
			await pending.save();
			if (pending.attempts >= 5) await VerificationModel.deleteOne({ _id: pending._id });
		}
		response.status(400).json({ error: 'The code is invalid or expired.' });
		return;
	}
	const user = await UserModel.findOne({ email, emailVerified: true }).select('_id');
	if (!user) {
		await VerificationModel.deleteOne({ _id: pending._id });
		response.status(400).json({ error: 'The code is invalid or expired.' });
		return;
	}
	user.set({ passwordHash: await hashPassword(input.password) });
	await user.save();
	await VerificationModel.deleteOne({ _id: pending._id });
	await mongoose.connection.collection('sessions').deleteMany({ 'session.userId': String(user._id) });
	response.status(204).end();
});

export default authRouter;
