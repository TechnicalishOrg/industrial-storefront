export class ApiError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

export function buildImageSrcSet(url: string): Record<number, string> | undefined {
	if (url.startsWith('/api/products/images/')) {
		const imageId = url.split('/').pop();
		if (!imageId) return undefined;
		const base = `/api/products/images/${imageId}`;
		return {
			200: `${base}/xtra-small`,
			400: `${base}/xtra-small`,
			800: `${base}/small`,
			1200: `${base}/medium`,
			1600: `${base}/big`,
			2000: `${base}/large`,
		};
	}
	if (url.startsWith('/assets/')) {
		const assetPath = url.slice('/assets'.length);
		return {
			200: `/api/products/assets/xtra-small${assetPath}`,
			400: `/api/products/assets/xtra-small${assetPath}`,
			800: `/api/products/assets/small${assetPath}`,
			1200: `/api/products/assets/medium${assetPath}`,
			1600: `/api/products/assets/big${assetPath}`,
			2000: `/api/products/assets/large${assetPath}`,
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
