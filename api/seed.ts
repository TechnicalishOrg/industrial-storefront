import { initialProducts } from '../src/data/products.ts';
import { ProductModel } from './models.ts';

export async function seedCatalog() {
	if (await ProductModel.estimatedDocumentCount() > 0) return;
	await Promise.all(initialProducts.map(({ id, ...product }) =>
		ProductModel.updateOne(
			{ _id: id },
			{ $setOnInsert: { _id: id, ...product, active: true } },
			{ upsert: true },
		),
	));
}
