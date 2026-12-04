import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { ProductModel } from '../models.ts';
import { serializeProduct } from '../serializers.ts';
import { requireAdmin, requireUser, currentUser } from '../middleware.ts';
import { AuditModel } from '../models.ts';
import { randomBytes } from 'node:crypto';

const publicRouter = Router();
const adminRouter = Router();

const querySchema = z.object({
	category: z.enum(['Fuel', 'Carry', 'Bundles']).optional(),
	search: z.string().trim().max(100).optional(),
	priceMax: z.coerce.number().min(0).max(1_000_000).optional(),
	minRating: z.coerce.number().min(0).max(5).optional(),
	inStock: z.enum(['true', 'false']).optional(),
	sort: z.enum(['featured', 'price-asc', 'price-desc', 'rating', 'newest']).default('featured'),
	page: z.coerce.number().int().min(1).max(1000).default(1),
	limit: z.coerce.number().int().min(1).max(60).default(24),
});

const productInputSchema = z.object({
	name: z.string().trim().min(2).max(120),
	category: z.enum(['Fuel', 'Carry', 'Bundles']),
	description: z.string().trim().min(2).max(1000),
	price: z.number().int().min(1).max(1_000_000),
	compareAt: z.number().int().min(1).max(1_000_000).optional(),
	image: z.string().regex(/^\/assets\/[A-Za-z0-9._/-]+$/).refine((value) => !value.includes('..')),
	badge: z.string().trim().max(40).optional(),
	stock: z.number().int().min(0).max(1_000_000),
	sku: z.string().trim().min(2).max(40),
	featured: z.boolean().default(false),
	newArrival: z.boolean().default(false),
	active: z.boolean().default(true),
}).strict();

function escapedSearch(value: string) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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

adminRouter.post('/', async (request, response) => {
	const input = productInputSchema.parse(request.body);
	const baseSlug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'product';
	const productId = `${baseSlug}-${randomBytes(3).toString('hex')}`;
	const product = await ProductModel.create({ ...input, _id: productId, sku: input.sku.toUpperCase() });
	await AuditModel.create({ actorId: currentUser(request).id, action: 'product.create', entityId: productId });
	response.status(201).json({ product: serializeProduct(product) });
});

adminRouter.patch('/:productId', async (request, response) => {
	const input = productInputSchema.partial().strict().parse(request.body);
	const product = await ProductModel.findByIdAndUpdate(
		request.params.productId,
		{ $set: { ...input, ...(input.sku ? { sku: input.sku.toUpperCase() } : {}) } },
		{ new: true, runValidators: true },
	);
	if (!product) {
		response.status(404).json({ error: 'Product not found.' });
		return;
	}
	await AuditModel.create({ actorId: currentUser(request).id, action: 'product.update', entityId: String(product._id) });
	response.json({ product: serializeProduct(product) });
});

adminRouter.delete('/:productId', async (request, response) => {
	const product = await ProductModel.findByIdAndUpdate(request.params.productId, { active: false }, { new: true });
	if (!product) {
		response.status(404).json({ error: 'Product not found.' });
		return;
	}
	await AuditModel.create({ actorId: currentUser(request).id, action: 'product.archive', entityId: String(product._id) });
	response.status(204).end();
});

export { adminRouter as adminProductsRouter, publicRouter as productsRouter };
