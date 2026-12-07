import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import mongoose from 'mongoose';
import { config } from '../config.ts';
import { connectDatabase } from '../db.ts';
import { AddressModel, CartModel, CollectionModel, OrderModel, ProductImageModel, ProductModel, UserModel, VerificationModel } from '../models.ts';
import { hashOtp, hashPassword } from '../security.ts';

const api = process.env.TEST_API_URL ?? `http://${config.host}:${config.port}`;
const origin = [...config.origins][0];
const password = `${randomBytes(20).toString('base64url')}!`;
const sessionIds: string[] = [];
let checkoutSucceeded = false;
let fixtureProductId: string | null = null;
const adminProductIds: string[] = [];
const adminCollectionIds: string[] = [];
const uploadedImageIds: string[] = [];
let uploadedImageUrl: string | null = null;

test('private data is scoped to the signed-in customer and admin role', async (context) => {
	await connectDatabase();
	await Promise.all([AddressModel.init(), CollectionModel.init(), OrderModel.init(), ProductImageModel.init(), ProductModel.init(), UserModel.init(), VerificationModel.init()]);

	const suffix = randomUUID();
	const userA = await UserModel.create({
		name: 'Security Test One',
		email: `security-one-${suffix}@example.test`,
		phone: '+911234567890',
		passwordHash: await hashPassword(password),
		role: 'customer',
		emailVerified: true,
	});
	const userB = await UserModel.create({
		name: 'Security Test Two',
		email: `security-two-${suffix}@example.test`,
		passwordHash: await hashPassword(password),
		role: 'customer',
		emailVerified: true,
	});
	const admin = await UserModel.create({
		name: 'Inventory Test Admin',
		email: `inventory-admin-${suffix}@example.test`,
		passwordHash: await hashPassword(password),
		role: 'admin',
		emailVerified: true,
	});
	const order = await OrderModel.create({
		userId: userA._id,
		number: `BD-TEST-${randomBytes(5).toString('hex')}`,
		idempotencyKey: randomUUID(),
		items: [{ productId: 'shift-gum-blue', name: 'Private order item', price: 499, quantity: 1 }],
		subtotal: 499,
		shipping: 99,
		tax: 25,
		total: 623,
		status: 'Confirmed',
		paymentStatus: 'Unpaid',
		customer: { name: userA.name, email: userA.email, phone: '+911234567890' },
		address: { street: '1 Private Test Road', city: 'Test City', region: 'Test State', postalCode: '000001' },
	});

	context.after(async () => {
		try {
			const uploadedImages = await ProductImageModel.find({
				_id: mongoose.trusted({ $in: uploadedImageIds }),
			}).select('filename').lean();
			await Promise.all([
				mongoose.connection.collection('orders').deleteMany({ userId: { $in: [userA._id, userB._id] } }),
				mongoose.connection.collection('users').deleteMany({ _id: { $in: [userA._id, userB._id, admin._id] } }),
				AddressModel.deleteMany({ userId: mongoose.trusted({ $in: [userA._id, userB._id] }) }),
				VerificationModel.deleteMany({ userId: mongoose.trusted({ $in: [userA._id, userB._id] }) }),
				mongoose.connection.collection<{ _id: string }>('sessions').deleteMany({ _id: { $in: sessionIds } }),
				mongoose.connection.collection('carts').deleteMany({ userId: { $in: [userA._id, userB._id] } }),
				ProductModel.deleteMany({ _id: mongoose.trusted({ $in: adminProductIds }) }),
				CollectionModel.deleteMany({ _id: mongoose.trusted({ $in: adminCollectionIds }) }),
				ProductImageModel.deleteMany({ _id: mongoose.trusted({ $in: uploadedImageIds }) }),
				mongoose.connection.collection('audits').deleteMany({ actorId: { $in: [userA._id, userB._id, admin._id] } }),
			]);
			await Promise.all(uploadedImages.map((image) =>
				unlink(join(config.productImageDirectory, image.filename)),
			));
			if (checkoutSucceeded && fixtureProductId) {
				await mongoose.connection.collection<{ _id: string; stock: number }>('products')
					.updateOne({ _id: fixtureProductId }, { $inc: { stock: 1 } });
			}
		} finally {
			await mongoose.disconnect();
		}
	});

	async function login(email: string) {
		const response = await fetch(`${api}/api/auth/login`, {
			method: 'POST',
			headers: { Origin: origin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, password }),
		});
		assert.equal(response.status, 200);
		const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
		assert.ok(cookie, 'login must set a session cookie');
		const signedSessionId = decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1)).slice(2);
		const signatureSeparator = signedSessionId.lastIndexOf('.');
		assert.ok(signatureSeparator > 0, 'session cookie should be signed');
		sessionIds.push(signedSessionId.slice(0, signatureSeparator));
		assert.match(response.headers.get('set-cookie') ?? '', /HttpOnly/i);
		assert.match(response.headers.get('set-cookie') ?? '', /SameSite=Strict/i);
		const body = await response.json() as { user: Record<string, unknown> };
		assert.equal('passwordHash' in body.user, false);
		assert.equal('password' in body.user, false);
		return cookie;
	}

	await context.test('unauthenticated requests cannot read customer or admin data', async () => {
		for (const path of ['/cart', '/wishlist', '/orders', '/admin/products', '/admin/products/images', '/admin/products/mutations', '/admin/customers', `/admin/customers/${new mongoose.Types.ObjectId()}`, '/admin/overview']) {
			const response = await fetch(`${api}/api${path}`);
			assert.equal(response.status, 401, `${path} should require authentication`);
		}
		const catalogue = await fetch(`${api}/api/products?priceMax=1000000&minRating=0&inStock=true`);
		assert.equal(catalogue.status, 200);
		assert.ok(Array.isArray((await catalogue.json() as { products: unknown[] }).products));
	});

	await context.test('mutations reject missing and untrusted origins', async () => {
		const noOrigin = await fetch(`${api}/api/cart`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ items: [] }),
		});
		assert.equal(noOrigin.status, 403);
		const foreignOrigin = await fetch(`${api}/api/cart`, {
			method: 'PUT',
			headers: { Origin: 'https://attacker.invalid', 'Content-Type': 'application/json' },
			body: JSON.stringify({ items: [] }),
		});
		assert.equal(foreignOrigin.status, 403);
	});

	const cookieA = await login(userA.email);
	const cookieB = await login(userB.email);
	const cookieAdmin = await login(admin.email);
	await context.test('administrator order status options match the update and filter API', async () => {
		const statuses = ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
		for (const status of statuses) {
			const updated = await fetch(`${api}/api/admin/orders/${order.id}`, {
				method: 'PATCH',
				headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
				body: JSON.stringify({ status }),
			});
			assert.equal(updated.status, 200, `${status} should be accepted`);
			assert.equal((await updated.json() as { order: { status: string } }).order.status, status);

			const filtered = await fetch(`${api}/api/admin/orders?status=${status}`, { headers: { Cookie: cookieAdmin } });
			assert.equal(filtered.status, 200, `${status} should be accepted as a filter`);
		}

		const unsupportedUpdate = await fetch(`${api}/api/admin/orders/${order.id}`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ status: 'Pending' }),
		});
		assert.equal(unsupportedUpdate.status, 400);
		const invalidStatus = await unsupportedUpdate.json() as {
			error: string;
			fields: Array<{ field: string; message: string }>;
		};
		assert.equal(invalidStatus.error, 'Invalid request data.');
		assert.deepEqual(invalidStatus.fields.map((field) => field.field), ['status']);
		assert.ok(invalidStatus.fields[0]?.message);

		const unsupportedFilter = await fetch(`${api}/api/admin/orders?status=Pending`, { headers: { Cookie: cookieAdmin } });
		assert.equal(unsupportedFilter.status, 400);
		assert.equal((await unsupportedFilter.json() as { error: string }).error, 'Invalid request data.');

		const secondaryOrder = await OrderModel.create({
			userId: userB._id,
			number: `BD-BULK-${randomBytes(4).toString('hex').toUpperCase()}`,
			idempotencyKey: randomUUID(),
			items: [{ productId: 'shift-gum-blue', name: 'Bulk status test item', price: 499, quantity: 1 }],
			subtotal: 499,
			shipping: 99,
			tax: 25,
			total: 623,
			status: 'Confirmed',
			paymentStatus: 'Unpaid',
			customer: { name: userB.name, email: userB.email, phone: '+911234567891' },
			address: { street: '2 Bulk Test Road', city: 'Test City', region: 'Test State', postalCode: '000002' },
		});
		const bulkUpdate = await fetch(`${api}/api/admin/orders/bulk-status`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ orderIds: [String(order.id), String(secondaryOrder.id)], status: 'Processing' }),
		});
		assert.equal(bulkUpdate.status, 200);
		const bulkResult = await bulkUpdate.json() as { orders: Array<{ id: string; status: string }> };
		assert.deepEqual(new Map(bulkResult.orders.map((updated) => [updated.id, updated.status])), new Map([
			[String(order.id), 'Processing'],
			[String(secondaryOrder.id), 'Processing'],
		]));

		const duplicateBulkIds = await fetch(`${api}/api/admin/orders/bulk-status`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ orderIds: [String(order.id), String(order.id)], status: 'Shipped' }),
		});
		assert.equal(duplicateBulkIds.status, 400);

		const missingBulkOrder = await fetch(`${api}/api/admin/orders/bulk-status`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ orderIds: [String(order.id), 'a'.repeat(24)], status: 'Shipped' }),
		});
		assert.equal(missingBulkOrder.status, 404);
		const unchangedOrder = await OrderModel.findById(order.id).lean();
		assert.equal(unchangedOrder?.status, 'Processing');
	});

	await context.test('administrator order list validates filters and paginates', async () => {
		const validList = await fetch(`${api}/api/admin/orders?page=1&limit=30&from=2020-01-01&to=2099-12-31&search=BD-TEST`, {
			headers: { Cookie: cookieAdmin },
		});
		assert.equal(validList.status, 200, await validList.clone().text());
		const page = await validList.json() as { page: number; limit: number; total: number; totalPages: number; orders: unknown[] };
		assert.equal(page.page, 1);
		assert.equal(page.limit, 30);
		assert.ok(page.total >= 1);
		assert.equal(page.totalPages, Math.ceil(page.total / page.limit));
		assert.ok(page.orders.length <= 30);

		for (const query of [
			'from=2026-02-30',
			'from=2026-12-10&to=2026-12-01',
			'limit=40',
			'page=0',
			'search=order&unexpected=value',
			`search=${'x'.repeat(101)}`,
		]) {
			const invalid = await fetch(`${api}/api/admin/orders?${query}`, { headers: { Cookie: cookieAdmin } });
			assert.equal(invalid.status, 400, `${query} should be rejected`);
		}
	});

	await context.test('customer profile and order history are available only to admins', async () => {
		const customerPath = `/api/admin/customers/${userA.id}`;
		const denied = await fetch(`${api}${customerPath}`, { headers: { Cookie: cookieA } });
		assert.equal(denied.status, 403);

		const response = await fetch(`${api}${customerPath}`, { headers: { Cookie: cookieAdmin } });
		assert.equal(response.status, 200);
		const body = await response.json() as {
			customer: { id: string; name: string; email: string; phone: string; emailVerified: boolean };
			orders: Array<{ id: string; address: { street: string }; items: Array<{ name: string }> }>;
			totalOrders: number;
			[key: string]: unknown;
		};
		assert.equal(body.customer.id, String(userA.id));
		assert.equal(body.customer.email, userA.email);
		assert.equal(body.customer.phone, '+911234567890');
		assert.equal(body.customer.emailVerified, true);
		assert.equal(body.totalOrders, 1);
		assert.equal(body.orders[0]?.id, String(order.id));
		assert.equal(body.orders[0]?.address.street, '1 Private Test Road');
		assert.equal(body.orders[0]?.items[0]?.name, 'Private order item');
		assert.equal('passwordHash' in body.customer, false);

		const notFound = await fetch(`${api}/api/admin/customers/not-an-id`, { headers: { Cookie: cookieAdmin } });
		assert.equal(notFound.status, 404);
	});

	await context.test('customers can manage only their own saved addresses', async () => {
		const addressInput = {
			label: 'Home',
			name: 'Security Test One',
			phone: '+911234567890',
			street: '1 Private Test Road',
			city: 'Test City',
			region: 'Test State',
			postalCode: '000001',
		};
		const created = await fetch(`${api}/api/addresses`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify(addressInput),
		});
		assert.equal(created.status, 201);
		const { address } = await created.json() as { address: { id: string; label: string; isPrimary: boolean } };
		assert.equal(address.label, 'Home');
		assert.equal(address.isPrimary, true);

		const ownAddresses = await fetch(`${api}/api/addresses`, { headers: { Cookie: cookieA } });
		assert.equal(ownAddresses.status, 200);
		assert.ok((await ownAddresses.json() as { addresses: Array<{ id: string }> }).addresses.some((item) => item.id === address.id));
		const otherAddresses = await fetch(`${api}/api/addresses`, { headers: { Cookie: cookieB } });
		assert.equal(otherAddresses.status, 200);
		assert.equal((await otherAddresses.json() as { addresses: Array<{ id: string }> }).addresses.length, 0);

		const stolenEdit = await fetch(`${api}/api/addresses/${address.id}`, {
			method: 'PUT',
			headers: { Origin: origin, Cookie: cookieB, 'Content-Type': 'application/json' },
			body: JSON.stringify({ ...addressInput, label: 'Work' }),
		});
		assert.equal(stolenEdit.status, 404);
		const stolenDelete = await fetch(`${api}/api/addresses/${address.id}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieB },
		});
		assert.equal(stolenDelete.status, 404);

		const updated = await fetch(`${api}/api/addresses/${address.id}`, {
			method: 'PUT',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ ...addressInput, label: 'Work' }),
		});
		assert.equal(updated.status, 200);
		assert.equal((await updated.json() as { address: { label: string } }).address.label, 'Work');

		const secondAddressResponse = await fetch(`${api}/api/addresses`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ ...addressInput, label: 'Other', street: '2 Private Test Road' }),
		});
		assert.equal(secondAddressResponse.status, 201);
		const secondAddress = (await secondAddressResponse.json() as { address: { id: string; isPrimary: boolean } }).address;
		assert.equal(secondAddress.isPrimary, false);

		const setPrimary = await fetch(`${api}/api/addresses/${secondAddress.id}`, {
			method: 'PUT',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ ...addressInput, label: 'Other', street: '2 Private Test Road', isPrimary: true }),
		});
		assert.equal(setPrimary.status, 200);
		assert.equal((await setPrimary.json() as { address: { isPrimary: boolean } }).address.isPrimary, true);
		const primaryAfterSwitch = await fetch(`${api}/api/addresses`, { headers: { Cookie: cookieA } });
		const savedAddresses = (await primaryAfterSwitch.json() as { addresses: Array<{ id: string; isPrimary: boolean }> }).addresses;
		assert.deepEqual(savedAddresses.filter((item) => item.isPrimary).map((item) => item.id), [secondAddress.id]);

		const removePrimary = await fetch(`${api}/api/addresses/${secondAddress.id}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieA },
		});
		assert.equal(removePrimary.status, 204);
		const primaryAfterDelete = await fetch(`${api}/api/addresses`, { headers: { Cookie: cookieA } });
		const remainingAddresses = (await primaryAfterDelete.json() as { addresses: Array<{ id: string; isPrimary: boolean }> }).addresses;
		assert.deepEqual(remainingAddresses.filter((item) => item.isPrimary).map((item) => item.id), [address.id]);

		const removed = await fetch(`${api}/api/addresses/${address.id}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieA },
		});
		assert.equal(removed.status, 204);
	});

	await context.test('profile updates cannot bypass email verification', async () => {
		const profileUpdate = await fetch(`${api}/api/auth/profile`, {
			method: 'PUT',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Updated Security Name', phone: '+911111111111' }),
		});
		assert.equal(profileUpdate.status, 200);
		const updatedUser = await UserModel.findById(userA._id).select('name email phone').lean();
		assert.equal(updatedUser?.name, 'Updated Security Name');
		assert.equal(updatedUser?.phone, '+911111111111');
		assert.equal(updatedUser?.email, userA.email);

		const unverifiedEmailUpdate = await fetch(`${api}/api/auth/profile`, {
			method: 'PUT',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Updated Security Name', phone: '+911111111111', email: `new-${randomUUID()}@example.test` }),
		});
		assert.equal(unverifiedEmailUpdate.status, 400);
		const unchangedUser = await UserModel.findById(userA._id).select('email').lean();
		assert.equal(unchangedUser?.email, userA.email);

		const invalidCode = await fetch(`${api}/api/auth/verify-email-change`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ email: `new-${randomUUID()}@example.test`, code: '000000' }),
		});
		assert.equal(invalidCode.status, 400);
		const stillUnchanged = await UserModel.findById(userA._id).select('email').lean();
		assert.equal(stillUnchanged?.email, userA.email);

		const restoreProfile = await fetch(`${api}/api/auth/profile`, {
			method: 'PUT',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Security Test One', phone: '+911234567890' }),
		});
		assert.equal(restoreProfile.status, 200);
	});

	const fixtureProduct = await ProductModel.findOne({
		active: true,
		stock: mongoose.trusted({ $gt: 0 }),
	}).select('_id stock').lean();
	assert.ok(fixtureProduct, 'seeded catalogue product should exist');
	fixtureProductId = String(fixtureProduct._id);
	await CartModel.create({ userId: userA._id, items: [{ productId: fixtureProduct._id, quantity: 1 }] });

	await context.test('customer cart mutations accept only real catalogue products', async () => {
		const cartResponse = await fetch(`${api}/api/cart`, { headers: { Cookie: cookieA } });
		assert.equal(cartResponse.status, 200);
		const cartBody = await cartResponse.json() as { items: Array<{ productId: string; quantity: number }> };
		assert.deepEqual(cartBody.items, [{ productId: fixtureProduct._id, quantity: 1 }]);

		const invalidProduct = await fetch(`${api}/api/cart`, {
			method: 'PUT',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ items: [{ productId: 'not-a-real-product', quantity: 1 }] }),
		});
		assert.equal(invalidProduct.status, 400);
	});

	await context.test('checkout prices on the server and honors idempotency', async () => {
		const idempotencyKey = randomUUID();
		const payload = {
			phone: '+911234567890',
			payment: 'cod',
			address: { street: '1 Private Test Road', city: 'Test City', region: 'Test State', postalCode: '000001' },
		};
		const checkout = await fetch(`${api}/api/orders`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
			body: JSON.stringify(payload),
		});
		if (checkout.status === 201) checkoutSucceeded = true;
		assert.equal(checkout.status, 201);
		const { order: created } = await checkout.json() as { order: { id: string; subtotal: number; shipping: number; tax: number; total: number } };
		assert.equal(created.total, created.subtotal + created.shipping + created.tax);

		const duplicate = await fetch(`${api}/api/orders`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
			body: JSON.stringify(payload),
		});
		assert.equal(duplicate.status, 200);
		assert.equal((await duplicate.json() as { order: { id: string } }).order.id, created.id);
		const updatedProduct = await ProductModel.findById(fixtureProductId).select('stock').lean();
		assert.equal(updatedProduct?.stock, fixtureProduct.stock - 1);
		const inventoryHistoryResponse = await fetch(`${api}/api/admin/products/mutations`, {
			headers: { Cookie: cookieAdmin },
		});
		assert.equal(inventoryHistoryResponse.status, 200);
		const inventoryHistory = await inventoryHistoryResponse.json() as {
			mutations: Array<{
				productId: string;
				action: string;
				actor: { name: string };
				before: { stock: number } | null;
				after: { stock: number } | null;
			}>;
		};
		const stockSale = inventoryHistory.mutations.find((mutation) =>
			mutation.productId === fixtureProductId && mutation.action === 'product.sale',
		);
		assert.ok(stockSale);
		assert.equal(stockSale.actor.name, userA.name);
		assert.equal(stockSale.before?.stock, fixtureProduct.stock);
		assert.equal(stockSale.after?.stock, fixtureProduct.stock - 1);
	});

	await context.test('customers can read their own order, never another account order', async () => {
		const own = await fetch(`${api}/api/orders/${order.id}`, { headers: { Cookie: cookieA } });
		assert.equal(own.status, 200);
		const ownBody = await own.json() as { order: { customer: { email: string }; address: { street: string } } };
		assert.equal(ownBody.order.customer.email, userA.email);
		assert.equal(ownBody.order.address.street, '1 Private Test Road');

		const foreign = await fetch(`${api}/api/orders/${order.id}`, { headers: { Cookie: cookieB } });
		assert.equal(foreign.status, 404);
		const foreignBody = await foreign.json() as Record<string, unknown>;
		assert.deepEqual(foreignBody, { error: 'Order not found.' });
	});

	await context.test('customer sessions cannot perform administrator actions', async () => {
		const response = await fetch(`${api}/api/admin/products`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Unauthorized product' }),
		});
		assert.equal(response.status, 403);
		const mutationHistory = await fetch(`${api}/api/admin/products/mutations`, { headers: { Cookie: cookieA } });
		assert.equal(mutationHistory.status, 403);
		const imageLibrary = await fetch(`${api}/api/admin/products/images`, { headers: { Cookie: cookieA } });
		assert.equal(imageLibrary.status, 403);
		const collectionLibrary = await fetch(`${api}/api/admin/collections`, { headers: { Cookie: cookieA } });
		assert.equal(collectionLibrary.status, 403);
		const imageDelete = await fetch(`${api}/api/admin/products/images/${'a'.repeat(24)}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieA },
		});
		assert.equal(imageDelete.status, 403);
	});

	await context.test('admins can upload images that are stored on disk with MongoDB metadata', async () => {
		const invalidFormData = new FormData();
		invalidFormData.append('image', new Blob(['not an image'], { type: 'image/png' }), 'invalid.png');
		const invalidUpload = await fetch(`${api}/api/admin/products/images`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieAdmin },
			body: invalidFormData,
		});
		assert.equal(invalidUpload.status, 400);

		const imageBytes = await readFile(new URL('../../public/assets/neon-tin-duo.png', import.meta.url));
		const formData = new FormData();
		formData.append('image', new Blob([imageBytes], { type: 'image/png' }), 'inventory-test.png');
		const upload = await fetch(`${api}/api/admin/products/images`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieAdmin },
			body: formData,
		});
		assert.equal(upload.status, 201);
		const { image } = await upload.json() as { image: { id: string; url: string; originalName: string } };
		uploadedImageIds.push(image.id);
		uploadedImageUrl = image.url;
		assert.equal(image.originalName, 'inventory-test.png');

		const libraryResponse = await fetch(`${api}/api/admin/products/images`, {
			headers: { Cookie: cookieAdmin },
		});
		assert.equal(libraryResponse.status, 200);
		const library = await libraryResponse.json() as { images: Array<{ id: string; url: string; productCount: number }> };
		assert.ok(library.images.some((entry) => entry.id === image.id && entry.url === image.url));
		assert.equal(library.images.find((entry) => entry.id === image.id)?.productCount, 0);

		const storedImage = await fetch(`${api}${image.url}`);
		assert.equal(storedImage.status, 200);
		assert.equal(storedImage.headers.get('content-type'), 'image/png');
		assert.deepEqual(Buffer.from(await storedImage.arrayBuffer()), imageBytes);
	});

	await context.test('admin collections persist and control product assignment', async () => {
		const publicCollectionsResponse = await fetch(`${api}/api/collections`);
		assert.equal(publicCollectionsResponse.status, 200);
		const publicCollections = await publicCollectionsResponse.json() as { collections: Array<{ name: string }> };
		assert.ok(publicCollections.collections.some((collection) => collection.name === 'Fuel'));

		const name = `Test Collection ${suffix.slice(0, 8)}`;
		const create = await fetch(`${api}/api/admin/collections`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name }),
		});
		assert.equal(create.status, 201);
		const { collection } = await create.json() as { collection: { id: string; name: string } };
		adminCollectionIds.push(collection.id);
		assert.equal(collection.name, name);

		const duplicate = await fetch(`${api}/api/admin/collections`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: name.toLowerCase() }),
		});
		assert.equal(duplicate.status, 409);

		const productResponse = await fetch(`${api}/api/admin/products`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				name: `Collection Test Product ${suffix.slice(0, 8)}`,
				category: collection.name,
				description: 'Product assigned to a persisted collection.',
				price: 999,
				image: '/assets/neon-tin-duo.png',
				stock: 4,
				sku: `COL-${suffix.slice(0, 8)}`,
			}),
		});
		assert.equal(productResponse.status, 201);
		const { product } = await productResponse.json() as { product: { id: string } };
		adminProductIds.push(product.id);

		const collectionsResponse = await fetch(`${api}/api/admin/collections`, { headers: { Cookie: cookieAdmin } });
		assert.equal(collectionsResponse.status, 200);
		const collections = await collectionsResponse.json() as { collections: Array<{ id: string; productCount: number }> };
		assert.equal(collections.collections.find((item) => item.id === collection.id)?.productCount, 1);

		const blockedDelete = await fetch(`${api}/api/admin/collections/${collection.id}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieAdmin },
		});
		assert.equal(blockedDelete.status, 409);
		assert.equal((await blockedDelete.json() as { productCount: number }).productCount, 1);

		const moveProduct = await fetch(`${api}/api/admin/products/${product.id}`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ category: 'Fuel' }),
		});
		assert.equal(moveProduct.status, 200);
		const deleteCollection = await fetch(`${api}/api/admin/collections/${collection.id}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieAdmin },
		});
		assert.equal(deleteCollection.status, 204);
	});

	await context.test('administrator product mutations are recorded with before and after values', async () => {
		assert.ok(uploadedImageUrl);
		const created = await fetch(`${api}/api/admin/products`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				name: `Inventory Test ${suffix}`,
				category: 'Fuel',
				description: 'Product created by inventory audit test.',
				price: 900,
				image: uploadedImageUrl,
				images: ['/assets/neon-tin-duo.png', uploadedImageUrl],
				stock: 7,
				sku: `AUD-${suffix.slice(0, 8)}`,
			}),
		});
		assert.equal(created.status, 201);
		const { product: createdProduct } = await created.json() as { product: { id: string; image: string; images: string[] } };
		adminProductIds.push(createdProduct.id);
		assert.deepEqual(createdProduct.images, ['/assets/neon-tin-duo.png', uploadedImageUrl]);
		assert.equal(createdProduct.image, createdProduct.images[0]);

		const duplicateImages = await fetch(`${api}/api/admin/products/${createdProduct.id}`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ images: [uploadedImageUrl, uploadedImageUrl] }),
		});
		assert.equal(duplicateImages.status, 400);

		const imageLibraryResponse = await fetch(`${api}/api/admin/products/images`, { headers: { Cookie: cookieAdmin } });
		assert.equal(imageLibraryResponse.status, 200);
		const imageLibrary = await imageLibraryResponse.json() as { images: Array<{ id: string; productCount: number }> };
		assert.equal(imageLibrary.images.find((image) => image.id === uploadedImageIds[0])?.productCount, 1);
		const protectedDelete = await fetch(`${api}/api/admin/products/images/${uploadedImageIds[0]}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieAdmin },
		});
		assert.equal(protectedDelete.status, 409);
		assert.equal((await protectedDelete.json() as { productCount: number }).productCount, 1);

		const updated = await fetch(`${api}/api/admin/products/${createdProduct.id}`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				price: 1200,
				stock: 3,
				images: ['/assets/neon-product-display.png', uploadedImageUrl, '/assets/neon-tin-duo.png'],
			}),
		});
		assert.equal(updated.status, 200);
		const { product: updatedProduct } = await updated.json() as { product: { image: string; images: string[] } };
		assert.deepEqual(updatedProduct.images, ['/assets/neon-product-display.png', uploadedImageUrl, '/assets/neon-tin-duo.png']);
		assert.equal(updatedProduct.image, updatedProduct.images[0]);

		const archived = await fetch(`${api}/api/admin/products/${createdProduct.id}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieAdmin },
		});
		assert.equal(archived.status, 204);

		const historyResponse = await fetch(`${api}/api/admin/products/mutations`, {
			headers: { Cookie: cookieAdmin },
		});
		assert.equal(historyResponse.status, 200);
		const history = await historyResponse.json() as {
			mutations: Array<{
				productId: string;
				action: string;
				actor: { name: string };
				before: { price: number; stock: number; active: boolean } | null;
				after: { price: number; stock: number; active: boolean } | null;
			}>;
		};
		const changes = history.mutations.filter((mutation) => mutation.productId === createdProduct.id);
		assert.deepEqual(changes.map((mutation) => mutation.action), ['product.archive', 'product.update', 'product.create']);
		assert.equal(changes[0].before?.active, true);
		assert.equal(changes[0].after?.active, false);
		assert.equal(changes[1].before?.price, 900);
		assert.equal(changes[1].before?.stock, 7);
		assert.equal(changes[1].after?.price, 1200);
		assert.equal(changes[1].after?.stock, 3);
		assert.equal(changes[2].before, null);
		assert.equal(changes[2].after?.stock, 7);
		assert.ok(changes.every((mutation) => mutation.actor.name === admin.name));

		const replaceProductImage = await fetch(`${api}/api/admin/products/${createdProduct.id}`, {
			method: 'PATCH',
			headers: { Origin: origin, Cookie: cookieAdmin, 'Content-Type': 'application/json' },
			body: JSON.stringify({ image: '/assets/neon-tin-duo.png' }),
		});
		assert.equal(replaceProductImage.status, 200);
		assert.deepEqual((await replaceProductImage.json() as { product: { images: string[] } }).product.images, ['/assets/neon-tin-duo.png']);
		const imageDelete = await fetch(`${api}/api/admin/products/images/${uploadedImageIds[0]}`, {
			method: 'DELETE',
			headers: { Origin: origin, Cookie: cookieAdmin },
		});
		assert.equal(imageDelete.status, 204);
		const missingImage = await fetch(`${api}${uploadedImageUrl}`);
		assert.equal(missingImage.status, 404);
	});

	await context.test('email changes are applied only after a valid owner-bound OTP', async () => {
		const email = `verified-change-${suffix}@example.test`;
		await VerificationModel.create({
			email,
			purpose: 'email-change',
			userId: userA._id,
			codeHash: hashOtp(email, 'email-change', '123456'),
			attempts: 0,
			expiresAt: new Date(Date.now() + 5 * 60 * 1000),
		});
		const verified = await fetch(`${api}/api/auth/verify-email-change`, {
			method: 'POST',
			headers: { Origin: origin, Cookie: cookieA, 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, code: '123456' }),
		});
		assert.equal(verified.status, 200);
		assert.equal((await verified.json() as { user: { email: string } }).user.email, email);
		assert.equal((await UserModel.findById(userA._id).select('email').lean())?.email, email);
	});

	await context.test('session records support password-reset revocation by account', async () => {
		const sessions = mongoose.connection.collection<{ _id: string; session: { userId: string } }>('sessions');
		const session = await sessions.findOne({ _id: sessionIds[0] });
		assert.equal(session?.session.userId, String(userA._id));

		const revoked = await sessions.deleteMany({ 'session.userId': String(userA._id) });
		assert.equal(revoked.deletedCount, 1);
		const current = await fetch(`${api}/api/auth/me`, { headers: { Cookie: cookieA } });
		assert.deepEqual(await current.json(), { user: null });
	});
});
