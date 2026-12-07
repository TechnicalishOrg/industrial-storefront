export class ApiError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

const SURGE_BASE = import.meta.env.VITE_SURGE_BASE ?? 'https://industrial-storefront.surge.sh';

function weservUrl(sourceUrl: string, width: number): string {
	return `https://images.weserv.nl/?url=${encodeURIComponent(sourceUrl)}&w=${width}&q=80&output=webp`;
}

export function buildImageSrcSet(url: string): Record<number, string> | undefined {
	if (url.startsWith('/assets/')) {
		const sourceUrl = `${SURGE_BASE}${url}`;
		return {
			200: weservUrl(sourceUrl, 200),
			400: weservUrl(sourceUrl, 400),
			800: weservUrl(sourceUrl, 800),
			1200: weservUrl(sourceUrl, 1200),
			1600: weservUrl(sourceUrl, 1600),
			2000: weservUrl(sourceUrl, 2000),
		};
	}
	return undefined;
}

export function buildImageSizes(containerWidth: number): string {
	return `(max-width: ${containerWidth}px) 100vw, ${containerWidth}px`;
}

export async function apiRequest<T>(
	path: string,
	options: {
		method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
		body?: unknown;
		headers?: Record<string, string>;
	} = {},
): Promise<T> {
	const formBody = options.body instanceof FormData;
	const base = import.meta.env.VITE_API_BASE ?? '';
	const response = await fetch(`${base}/api${path}`, {
		method: options.method ?? 'GET',
		credentials: 'include',
		headers: {
			...(options.body === undefined || formBody ? {} : { 'Content-Type': 'application/json' }),
			...options.headers,
		},
		body: options.body === undefined
			? undefined
			: options.body instanceof FormData
				? options.body
				: JSON.stringify(options.body),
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
