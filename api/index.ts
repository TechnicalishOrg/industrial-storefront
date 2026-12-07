import mongoose from 'mongoose';
import app from './app.ts';
import { config } from './config.ts';
import { connectDatabase } from './db.ts';
import {
	AuditModel,
	CartModel,
	CollectionModel,
	OrderModel,
	ProductImageModel,
	ProductModel,
	UserModel,
	VerificationModel,
	WishlistModel,
} from './models.ts';
import { seedCatalog } from './seed.ts';

await connectDatabase();
await Promise.all([
	AuditModel.init(),
	CartModel.init(),
	CollectionModel.init(),
	OrderModel.init(),
	ProductImageModel.init(),
	ProductModel.init(),
	UserModel.init(),
	VerificationModel.init(),
	WishlistModel.init(),
]);
await seedCatalog();

const server = app.listen(config.port, config.host, () => {
	console.info(`api_listening port=${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
	process.on(signal, () => {
		server.close(() => {
			void mongoose.disconnect().finally(() => process.exit(0));
		});
	});
}
