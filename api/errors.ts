import type { ErrorRequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
	if (response.headersSent) return;

	if (error instanceof ZodError) {
		response.status(400).json({
			error: 'Invalid request data.',
			fields: error.issues.map((issue) => ({
				field: issue.path.join('.'),
				message: issue.message,
			})),
		});
		return;
	}

	if (error instanceof multer.MulterError) {
		const tooLarge = error.code === 'LIMIT_FILE_SIZE';
		response.status(tooLarge ? 413 : 400).json({
			error: tooLarge ? 'Images must be 5 MB or smaller.' : 'The image upload is invalid.',
		});
		return;
	}

	if (error?.code === 11000) {
		response.status(409).json({ error: 'A record with those details already exists.' });
		return;
	}

	if (error?.name === 'ValidationError' || error?.name === 'CastError') {
		response.status(400).json({ error: 'Invalid request data.' });
		return;
	}

	if (error?.message === 'CORS_REJECTED') {
		response.status(403).json({ error: 'Request origin is not allowed.' });
		return;
	}

	console.error('api_error', {
		name: typeof error?.name === 'string' ? error.name : 'Error',
		path: request.path,
	});
	response.status(500).json({ error: 'An unexpected server error occurred.' });
};
