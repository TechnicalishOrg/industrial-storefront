import { createReadStream } from 'node:fs';
import { access, mkdir, readFile, unlink } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import sharp from 'sharp';
import { Router } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import { z } from 'zod';
import { config } from '../config.ts';
import { collectionKey } from '../collection-key.ts';
import { AuditModel, CollectionModel, ProductImageModel, ProductModel, UserModel } from '../models.ts';
import { serializeProduct } from '../serializers.ts';
import { requireAdmin, requireUser, currentUser } from '../middleware.ts';
import { randomBytes } from 'node:crypto';

const publicRouter = Router();
const adminRouter = Router();
const supportedImageMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const imageUpload = multer({
	dest: config.productImageDirectory,
	limits: { fileSize: 5 * 1024 * 1024, files: 1 },
	fileFilter: (_request, file, callback) => callback(null, supportedImageMimeTypes.has(file.mimetype)),
});

const querySchema = z.object({
	category: z.string().trim().min(1).max(60).optional(),
	search: z.string().trim().max(100).optional(),
	priceMax: z.coerce.number().min(0).max(1_000_000).optional(),
	minRating: z.coerce.number().min(0).max(5).optional(),
	inStock: z.enum(['true', 'false']).optional(),
	sort: z.enum(['featured', 'price-asc', 'price-desc', 'rating', 'newest']).default('featured'),
	page: z.coerce.number().int().min(1).max(1000).default(1),
	limit: z.coerce.number().int().min(1).max(60).default(24),
});

const productImageUrlSchema = z.string().max(300).refine((value) =>
	(/^\/assets\/[A-Za-z0-9._/-]+$/.test(value) || /^\/api\/products\/images\/[a-f0-9]{24}$/i.test(value))
	&& !value.includes('..'),
);

const productInputSchema = z.object({
	name: z.string().trim().min(2).max(120),
	category: z.string().trim().min(1).max(60),
	description: z.string().trim().min(2).max(1000),
	price: z.number().int().min(1).max(1_000_000),
	compareAt: z.number().int().min(1).max(1_000_000).optional(),
	image: productImageUrlSchema,
	images: z.array(productImageUrlSchema).min(1).max(10).refine((images) => new Set(images).size === images.length, 'Product images must be unique.').optional(),
	badge: z.string().trim().max(40).optional(),
	stock: z.number().int().min(0).max(1_000_000),
	sku: z.string().trim().min(2).max(40),
	featured: z.boolean().default(false),
	newArrival: z.boolean().default(false),
	active: z.boolean().default(true),
}).strict();

type InventorySnapshot = {
	name: string;
	sku: string;
	price: number;
	stock: number;
	active: boolean;
};

function inventorySnapshot(product: InventorySnapshot): InventorySnapshot {
	return {
		name: product.name,
		sku: product.sku,
		price: product.price,
		stock: product.stock,
		active: product.active,
	};
}

function detectImageMime(buffer: Buffer) {
	if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
	if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
	if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
	if (buffer.toString('ascii', 0, 6) === 'GIF87a' || buffer.toString('ascii', 0, 6) === 'GIF89a') return 'image/gif';
	return null;
}

function escapedSearch(value: string) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const IMAGE_VARIANTS: Record<string, { width: number }> = {
	'xtra-small': { width: 400 },
	small: { width: 800 },
	medium: { width: 1200 },
	big: { width: 1600 },
	large: { width: 2000 },
};

const imageVariantSchema = z.enum(['xtra-small', 'small', 'medium', 'big', 'large']);

function variantFilename(originalFilename: string, variant: string) {
	const ext = originalFilename.split('.').pop() ?? 'jpg';
	const base = originalFilename.slice(0, -(ext.length + 1));
	return `${base}-${variant}.${ext}`;
}

async function generateImageVariants(inputPath: string, originalFilename: string, mimeType: string) {
	const variants: Record<string, { filename: string; width: number; height: number; size: number }> = {};
	for (const [name, { width }] of Object.entries(IMAGE_VARIANTS)) {
		const outFilename = variantFilename(originalFilename, name);
		const outPath = join(config.productImageDirectory, outFilename);
		const metadata = await sharp(inputPath)
			.resize({ width, withoutEnlargement: true })
			.toFormat((mimeType === 'image/gif' ? 'png' : mimeType) as keyof typeof sharp.format, { quality: 82 })
			.toFile(outPath);
		variants[name] = {
			filename: outFilename,
			width: metadata.width ?? width,
			height: metadata.height ?? 0,
			size: metadata.size,
		};
	}
	return variants;
}

async function generateAssetVariant(sourcePath: string, variant: string) {
	const spec = IMAGE_VARIANTS[variant];
	if (!spec) throw new Error('Unknown asset variant.');
	const ext = sourcePath.split('.').pop() ?? 'jpg';
	const base = sourcePath.slice(0, -(ext.length + 1));
	const outFilename = `${basename(base)}-${variant}.${ext}`;
	const outPath = join(config.assetVariantDirectory, outFilename);
	try {
		await access(outPath);
		return { filename: outFilename, path: outPath };
	} catch {
		await mkdir(config.assetVariantDirectory, { recursive: true });
		await sharp(sourcePath)
			.resize({ width: spec.width, withoutEnlargement: true })
			.toFormat('webp', { quality: 82 })
			.toFile(outPath);
		return { filename: outFilename, path: outPath };
	}
}

publicRouter.get('/', async (request, response) => {
	const filters = querySchema.parse(request.query);
	const conditions: Record<string, unknown> = { active: true };
	if (filters.category) conditions.category = filters.category;
	if (filters.priceMax !== undefined) conditions.price = mongoose.trusted({ $lte: filters.priceMax });
	if (filters.minRating !== undefined) conditions.rating = mongoose.trusted({ $gte: filters.minRating });
	if (filters.inStock === 'true') conditions.stock = mongoose.trusted({ $gt: 0 });
	if (filters.search) {
		const search = new RegExp(escapedSearch(filters.search), 'i');
		conditions.$or = [{ name: search }, { description: search }, { sku: search }];
	}

	const sortOptions = {
		featured: { featured: -1 as const, newArrival: -1 as const, name: 1 as const },
		'price-asc': { price: 1 as const },
		'price-desc': { price: -1 as const },
		rating: { rating: -1 as const, reviews: -1 as const },
		newest: { createdAt: -1 as const },
	};
	const [products, total] = await Promise.all([
		ProductModel.find(conditions)
			.sort(sortOptions[filters.sort])
			.skip((filters.page - 1) * filters.limit)
			.limit(filters.limit)
			.lean(),
		ProductModel.countDocuments(conditions),
	]);
	response.json({
		products: products.map((product) => serializeProduct(product)),
		page: filters.page,
		limit: filters.limit,
		total,
	});
});

publicRouter.get('/images/:imageId', async (request, response, next) => {
	if (!mongoose.isValidObjectId(request.params.imageId)) {
		response.status(404).json({ error: 'Product image not found.' });
		return;
	}
	const image = await ProductImageModel.findById(request.params.imageId).lean();
	if (!image) {
		response.status(404).json({ error: 'Product image not found.' });
		return;
	}
	const filename = image.filename;
	response.set('Content-Type', image.mimeType);
	response.set('Cache-Control', 'public, max-age=31536000, immutable');
	createReadStream(join(config.productImageDirectory, filename))
		.on('error', (error: NodeJS.ErrnoException) => {
			if (error.code === 'ENOENT' && !response.headersSent) {
				response.status(404).json({ error: 'Product image not found.' });
				return;
			}
			next(error);
		})
		.pipe(response);
});

publicRouter.get('/images/:imageId/:variant', async (request, response, next) => {
	if (!mongoose.isValidObjectId(request.params.imageId)) {
		response.status(404).json({ error: 'Product image not found.' });
		return;
	}
	const variant = imageVariantSchema.safeParse(request.params.variant);
	if (!variant.success) {
		response.status(400).json({ error: 'Invalid image variant.' });
		return;
	}
	const image = await ProductImageModel.findById(request.params.imageId).lean();
	if (!image || !image.variants?.[variant.data]) {
		response.status(404).json({ error: 'Product image not found.' });
		return;
	}
	const variantFile = image.variants[variant.data];
	response.set('Content-Type', image.mimeType);
	response.set('Cache-Control', 'public, max-age=31536000, immutable');
	createReadStream(join(config.productImageDirectory, variantFile.filename))
		.on('error', (error: NodeJS.ErrnoException) => {
			if (error.code === 'ENOENT' && !response.headersSent) {
				response.status(404).json({ error: 'Product image not found.' });
				return;
			}
			next(error);
		})
		.pipe(response);
});

publicRouter.get(/\/assets\/([a-z0-9-]+)\/(.+)/, async (request, response, next) => {
	const variant = imageVariantSchema.safeParse(request.params[0]);
	if (!variant.success) {
		response.status(400).json({ error: 'Invalid image variant.' });
		return;
	}
	const rawPath = request.params[1];
	if (
		!rawPath ||
		rawPath.includes('..') ||
		rawPath.startsWith('/') ||
		!/^[A-Za-z0-9._/-]+\.(png|jpg|jpeg|webp|gif)$/i.test(rawPath)
	) {
		response.status(400).json({ error: 'Invalid asset path.' });
		return;
	}
	const resolvedSource = resolve(config.publicDirectory, rawPath);
	if (!resolvedSource.startsWith(config.publicDirectory + sep)) {
		response.status(400).json({ error: 'Invalid asset path.' });
		return;
	}
	const sourcePath = join(config.publicDirectory, 'assets', rawPath);
	try {
		await access(sourcePath);
	} catch {
		response.status(404).json({ error: 'Asset not found.' });
		return;
	}
	const { path: outPath } = await generateAssetVariant(sourcePath, variant.data);
	response.set('Content-Type', 'image/webp');
	response.set('Cache-Control', 'public, max-age=31536000, immutable');
	createReadStream(outPath)
		.on('error', (error: NodeJS.ErrnoException) => {
			if (error.code === 'ENOENT' && !response.headersSent) {
				response.status(404).json({ error: 'Asset not found.' });
				return;
			}
			next(error);
		})
		.pipe(response);
});

publicRouter.get('/:productId', async (request, response) => {
	const product = await ProductModel.findOne({ _id: request.params.productId, active: true }).lean();
	if (!product) {
		response.status(404).json({ error: 'Product not found.' });
		return;
	}
	response.json({ product: serializeProduct(product) });
});

adminRouter.use(requireUser, requireAdmin);

adminRouter.get('/', async (_request, response) => {
	const products = await ProductModel.find().sort({ createdAt: -1 }).lean();
	response.json({ products: products.map((product) => serializeProduct(product)) });
});

adminRouter.get('/images', async (_request, response) => {
	const images = await ProductImageModel.find().sort({ createdAt: -1 }).limit(100).lean();
	const imageUrls = images.map((image) => `/api/products/images/${String(image._id)}`);
	const products = imageUrls.length
		? await ProductModel.find({
			$or: [
				{ image: mongoose.trusted({ $in: imageUrls }) },
				{ images: mongoose.trusted({ $in: imageUrls }) },
			],
		}).select('image images').lean<Array<{ image: string; images?: string[] }>>()
		: [];
	const imageUsage = new Map<string, number>();
	for (const product of products) {
		const productImageUrls = product.images?.length ? product.images : [product.image];
		for (const url of new Set(productImageUrls)) {
			imageUsage.set(url, (imageUsage.get(url) ?? 0) + 1);
		}
	}
	response.json({
		images: images.map((image, index) => ({
			id: String(image._id),
			url: imageUrls[index],
			originalName: image.originalName,
			mimeType: image.mimeType,
			size: image.size,
			createdAt: image.createdAt,
			productCount: imageUsage.get(imageUrls[index]) ?? 0,
			variants: Object.fromEntries(
				Object.entries(image.variants ?? {}).map(([name, v]) => [name, v ? `/api/products/images/${String(image._id)}/${name}` : null])
			),
		})),
	});
});

adminRouter.post('/images', imageUpload.single('image'), async (request, response) => {
	const file = request.file;
	if (!file) {
		response.status(400).json({ error: 'Choose a JPEG, PNG, WebP, or GIF image to upload.' });
		return;
	}
	const mimeType = detectImageMime(await readFile(file.path));
	if (!mimeType || mimeType !== file.mimetype) {
		await unlink(file.path);
		response.status(400).json({ error: 'The uploaded file is not a supported image.' });
		return;
	}

	const originalName = Array.from(basename(file.originalname.replaceAll('\\', '/')))
		.filter((character) => {
			const codePoint = character.codePointAt(0) ?? 0;
			return codePoint >= 32 && codePoint !== 127;
		})
		.join('')
		.trim()
		.slice(0, 255) || 'product-image';
	try {
		const variants = await generateImageVariants(file.path, file.filename, mimeType);
		const image = await ProductImageModel.create({
			filename: file.filename,
			originalName,
			mimeType,
			size: file.size,
			uploadedBy: currentUser(request).id,
			variants,
		});
		response.status(201).json({
			image: {
				id: String(image._id),
				url: `/api/products/images/${String(image._id)}`,
				originalName: image.originalName,
				mimeType: image.mimeType,
				size: image.size,
				createdAt: image.createdAt,
				productCount: 0,
				variants: Object.fromEntries(
					Object.entries(variants).map(([name]) => [name, `/api/products/images/${String(image._id)}/${name}`])
				),
			},
		});
	} catch (error) {
		await unlink(file.path);
		throw error;
	}
});

adminRouter.delete('/images/:imageId', async (request, response) => {
	if (!mongoose.isValidObjectId(request.params.imageId)) {
		response.status(404).json({ error: 'Product image not found.' });
		return;
	}
	const image = await ProductImageModel.findById(request.params.imageId).lean();
	if (!image) {
		response.status(404).json({ error: 'Product image not found.' });
		return;
	}
	const imageUrl = `/api/products/images/${String(image._id)}`;
	const productCount = await ProductModel.countDocuments({
		$or: [
			{ image: imageUrl },
			{ images: imageUrl },
		],
	});
	if (productCount > 0) {
		response.status(409).json({
			error: `This image is assigned to ${productCount} product${productCount === 1 ? '' : 's'}. Change those products' images before deleting it.`,
			productCount,
		});
		return;
	}
	try {
		await unlink(join(config.productImageDirectory, image.filename));
		if (image.variants) {
			for (const variant of Object.values(image.variants)) {
				if (variant && typeof variant === 'object' && 'filename' in variant && variant.filename) {
					try {
						await unlink(join(config.productImageDirectory, variant.filename as string));
					} catch {
						// ignore missing variant files
					}
				}
			}
		}
	} catch (error) {
		if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
	}
	await ProductImageModel.deleteOne({ _id: image._id });
	response.status(204).end();
});

adminRouter.get('/mutations', async (request, response) => {
	const mutations = await AuditModel.find({
		action: mongoose.trusted({ $in: ['product.create', 'product.update', 'product.archive', 'product.sale'] }),
	}).sort({ createdAt: -1 }).limit(100).lean();
	const actorIds = [...new Set(mutations.map((mutation) => String(mutation.actorId)))];
	const productIds = [...new Set(mutations.map((mutation) => mutation.entityId))];
	const [actors, products] = await Promise.all([
		UserModel.find({ _id: mongoose.trusted({ $in: actorIds }) }).select('name email').lean(),
		ProductModel.find({ _id: mongoose.trusted({ $in: productIds }) }).select('_id name').lean(),
	]);
	const actorsById = new Map(actors.map((actor) => [String(actor._id), { name: actor.name, email: actor.email }]));
	const productsById = new Map(products.map((product) => [String(product._id), product.name]));

	response.json({
		mutations: mutations.map((mutation) => {
			const details = mutation.details as {
				productName?: string;
				before?: InventorySnapshot | null;
				after?: InventorySnapshot | null;
			} | undefined;
			return {
				id: String(mutation._id),
				action: mutation.action,
				productId: mutation.entityId,
				productName: details?.productName ?? productsById.get(mutation.entityId) ?? mutation.entityId,
				createdAt: mutation.createdAt,
				actor: actorsById.get(String(mutation.actorId)) ?? { name: 'Unknown administrator', email: '' },
				before: details?.before ?? null,
				after: details?.after ?? null,
			};
		}),
	});
});

adminRouter.post('/', async (request, response) => {
	const input = productInputSchema.parse(request.body);
	const collection = await CollectionModel.findOne({ key: collectionKey(input.category) }).lean();
	if (!collection) {
		response.status(400).json({ error: 'Choose an existing collection.' });
		return;
	}
	const baseSlug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'product';
	const productId = `${baseSlug}-${randomBytes(3).toString('hex')}`;
	const images = input.images ?? [input.image];
	const product = await ProductModel.create({
		...input,
		image: images[0],
		images,
		category: collection.name,
		_id: productId,
		sku: input.sku.toUpperCase(),
	});
	await AuditModel.create({
		actorId: currentUser(request).id,
		action: 'product.create',
		entityId: productId,
		details: { productName: product.name, before: null, after: inventorySnapshot(product) },
	});
	response.status(201).json({ product: serializeProduct(product) });
});

adminRouter.patch('/:productId', async (request, response) => {
	const input = productInputSchema.partial().strict().parse(request.body);
	const existing = await ProductModel.findById(request.params.productId);
	if (!existing) {
		response.status(404).json({ error: 'Product not found.' });
		return;
	}
	if (input.category) {
		const collection = await CollectionModel.findOne({ key: collectionKey(input.category) }).lean();
		if (!collection) {
			response.status(400).json({ error: 'Choose an existing collection.' });
			return;
		}
		input.category = collection.name;
	}
	const images = input.images ?? (input.image ? [input.image] : undefined);
	const product = await ProductModel.findByIdAndUpdate(
		request.params.productId,
		{ $set: { ...input, ...(images ? { image: images[0], images } : {}), ...(input.sku ? { sku: input.sku.toUpperCase() } : {}) } },
		{ returnDocument: 'after', runValidators: true },
	);
	if (!product) {
		response.status(404).json({ error: 'Product not found.' });
		return;
	}
	await AuditModel.create({
		actorId: currentUser(request).id,
		action: 'product.update',
		entityId: String(product._id),
		details: {
			productName: product.name,
			before: inventorySnapshot(existing),
			after: inventorySnapshot(product),
		},
	});
	response.json({ product: serializeProduct(product) });
});

adminRouter.delete('/:productId', async (request, response) => {
	const existing = await ProductModel.findById(request.params.productId);
	if (!existing) {
		response.status(404).json({ error: 'Product not found.' });
		return;
	}
	if (!existing.active) {
		response.status(204).end();
		return;
	}
	const product = await ProductModel.findByIdAndUpdate(request.params.productId, { active: false }, { returnDocument: 'after' });
	if (!product) {
		response.status(404).json({ error: 'Product not found.' });
		return;
	}
	await AuditModel.create({
		actorId: currentUser(request).id,
		action: 'product.archive',
		entityId: String(product._id),
		details: {
			productName: product.name,
			before: inventorySnapshot(existing),
			after: inventorySnapshot(product),
		},
	});
	response.status(204).end();
});

export { adminRouter as adminProductsRouter, publicRouter as productsRouter };
