import type { NextFunction, Request, Response } from 'express';
import { UserModel } from './models.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function enforceTrustedOrigin(allowedOrigins: Set<string>) {
	return (request: Request, response: Response, next: NextFunction) => {
		if (!SAFE_METHODS.has(request.method)) {
			const origin = request.get('origin');
			if (!origin || !allowedOrigins.has(origin)) {
				response.status(403).json({ error: 'Request origin is not allowed.' });
				return;
			}
		}
		next();
	};
}

export async function requireUser(request: Request, response: Response, next: NextFunction) {
	try {
		if (!request.session.userId) {
			response.status(401).json({ error: 'Authentication required.' });
			return;
		}
		const user = await UserModel.findById(request.session.userId)
			.select('name email phone role emailVerified');
		if (!user || !user.emailVerified) {
			request.session.destroy(() => undefined);
			response.status(401).json({ error: 'Authentication required.' });
			return;
		}
		request.currentUser = {
			id: String(user._id),
			name: user.name,
			email: user.email,
			phone: user.phone ?? '',
			role: user.role,
		};
		next();
	} catch (error) {
		next(error);
	}
}

export function requireAdmin(request: Request, response: Response, next: NextFunction) {
	if (request.currentUser?.role !== 'admin') {
		response.status(403).json({ error: 'Administrator access required.' });
		return;
	}
	next();
}

export function currentUser(request: Request) {
	if (!request.currentUser) throw new Error('Authenticated user was not loaded.');
	return request.currentUser;
}
