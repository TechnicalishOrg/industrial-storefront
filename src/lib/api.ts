export class ApiError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

export async function apiRequest<T>(
	path: string,
	options: {
		method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
		body?: unknown;
		headers?: Record<string, string>;
	} = {},
): Promise<T> {
	const response = await fetch(`/api${path}`, {
		method: options.method ?? 'GET',
		credentials: 'include',
		headers: {
			...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
			...options.headers,
		},
		body: options.body === undefined ? undefined : JSON.stringify(options.body),
	});

	if (response.status === 204) return undefined as T;
	let result: { error?: string } & Record<string, unknown>;
	try {
		result = await response.json() as { error?: string } & Record<string, unknown>;
	} catch {
		throw new ApiError('The server returned an unreadable response.', response.status);
	}
	if (!response.ok) {
		const publicAuthPaths = [
			'/auth/login',
			'/auth/register',
			'/auth/resend-registration',
			'/auth/verify-registration',
			'/auth/forgot-password',
			'/auth/reset-password',
		];
		if (response.status === 401 && !publicAuthPaths.some((authPath) => path.startsWith(authPath))) {
			window.dispatchEvent(new Event('bulldozed:session-expired'));
		}
		throw new ApiError(result.error || 'The request could not be completed.', response.status);
	}
	return result as T;
}
