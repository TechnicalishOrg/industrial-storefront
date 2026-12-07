import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { collectionKey } from '../collection-key.ts';
import { CollectionModel, ProductModel } from '../models.ts';
import { requireAdmin, requireUser } from '../middleware.ts';

const publicRouter = Router();
const adminRouter = Router();
const collectionInputSchema = z.object({
	name: z.string().trim().min(2).max(60),
}).strict();

async function listCollections(activeProductsOnly = false) {
	const productCountPipeline = activeProductsOnly
		? [{ $match: { active: true } }, { $group: { _id: '$category', count: { $sum: 1 } } }]
		: [{ $group: { _id: '$category', count: { $sum: 1 } } }];
	const [collections, counts] = await Promise.all([
		CollectionModel.find().sort({ name: 1 }).lean(),
		ProductModel.aggregate<{ _id: string; count: number }>(productCountPipeline),
	]);
	const productCounts = new Map(counts.map(({ _id, count }) => [_id, count]));
	return collections.map((collection) => ({
		id: String(collection._id),
		name: collection.name,
		productCount: productCounts.get(collection.name) ?? 0,
	}));
}

publicRouter.get('/collections', async (_request, response) => {
	response.json({ collections: await listCollections(true) });
});

adminRouter.use(requireUser, requireAdmin);

adminRouter.get('/', async (_request, response) => {
	response.json({ collections: await listCollections() });
});

adminRouter.post('/', async (request, response) => {
	const { name } = collectionInputSchema.parse(request.body);
	const key = collectionKey(name);
	if (await CollectionModel.exists({ key })) {
		response.status(409).json({ error: 'A collection with that name already exists.' });
		return;
	}
	const collection = await CollectionModel.create({ name, key });
	response.status(201).json({
		collection: { id: String(collection._id), name: collection.name, productCount: 0 },
	});
});

adminRouter.delete('/:collectionId', async (request, response) => {
	if (!mongoose.isValidObjectId(request.params.collectionId)) {
		response.status(404).json({ error: 'Collection not found.' });
		return;
	}
	const collection = await CollectionModel.findById(request.params.collectionId).lean();
	if (!collection) {
		response.status(404).json({ error: 'Collection not found.' });
		return;
	}
	const productCount = await ProductModel.countDocuments({ category: collection.name });
	if (productCount > 0) {
		response.status(409).json({
			error: `Move the ${productCount} product${productCount === 1 ? '' : 's'} in this collection before deleting it.`,
			productCount,
		});
		return;
	}
	await CollectionModel.deleteOne({ _id: collection._id });
	response.status(204).end();
});

export { adminRouter as adminCollectionsRouter, publicRouter as collectionsRouter };
