import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import { config } from '../config.ts';
import { connectDatabase } from '../db.ts';
import { CartModel, OrderModel, ProductModel, UserModel } from '../models.ts';
import { hashPassword } from '../security.ts';

const api = process.env.TEST_API_URL ?? `http://${config.host}:${config.port}`;
const origin = [...config.origins][0];
const password = `${randomBytes(20).toString('base64url')}!`;
const sessionIds: string[] = [];
let checkoutSucceeded = false;
let fixtureProductId: string | null = null;

test('private data is scoped to the signed-in customer and admin role', async (context) => {
	await connectDatabase();
	await Promise.all([OrderModel.init(), UserModel.init()]);

	const suffix = randomUUID();
	const userA = await UserModel.create({
		name: 'Security Test One',
		email: `security-one-${suffix}@example.test`,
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
			await Promise.all([
				mongoose.connection.collection('orders').deleteMany({ userId: { $in: [userA._id, userB._id] } }),
				mongoose.connection.collection('users').deleteMany({ _id: { $in: [userA._id, userB._id] } }),
				mongoose.connection.collection<{ _id: string }>('sessions').deleteMany({ _id: { $in: sessionIds } }),
				mongoose.connection.collection('carts').deleteMany({ userId: { $in: [userA._id, userB._id] } }),
				mongoose.connection.collection('audits').deleteMany({ actorId: { $in: [userA._id, userB._id] } }),
			]);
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
		for (const path of ['/cart', '/wishlist', '/orders', '/admin/products', '/admin/customers', '/admin/overview']) {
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
