import { initialProducts } from '../src/data/products.ts';
import { collectionKey, defaultCollectionNames } from './collection-key.ts';
import { CollectionModel, ProductModel } from './models.ts';

export async function seedCatalog() {
	if (await CollectionModel.estimatedDocumentCount() === 0) {
		await Promise.all(defaultCollectionNames.map((name) =>
			CollectionModel.updateOne(
				{ key: collectionKey(name) },
				{ $setOnInsert: { key: collectionKey(name), name } },
				{ upsert: true },
			),
		));
	}
	if (await ProductModel.estimatedDocumentCount() > 0) return;
	await Promise.all(initialProducts.map(({ id, ...product }) =>
		ProductModel.updateOne(
			{ _id: id },
			{ $setOnInsert: { _id: id, ...product, active: true } },
			{ upsert: true },
		),
	));
}
