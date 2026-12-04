import type { SafeUser } from '../serializers.ts';

declare global {
	namespace Express {
		interface Request {
			currentUser?: SafeUser;
		}
	}
}

export {};
