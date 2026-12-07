import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AddressModel, AuditModel, CartModel, OrderModel, ProductModel, UserModel, WishlistModel } from '../models.ts';
import { currentUser, requireAdmin, requireUser } from '../middleware.ts';
import { serializeAddress, serializeOrder } from '../serializers.ts';

const router = Router();
router.use(requireUser);

const addressSchema = z.object({
	label: z.string().trim().min(1).max(40),
	name: z.string().trim().min(2).max(100),
	phone: z.string().trim().regex(/^[+0-9 ()-]{7,24}$/),
	street: z.string().trim().min(4).max(200),
	city: z.string().trim().min(2).max(100),
	region: z.string().trim().min(2).max(100),
	postalCode: z.string().trim().min(3).max(16).regex(/^[A-Za-z0-9 -]+$/),
	isPrimary: z.boolean().optional(),
}).strict();

async function promotePrimaryAddress(userId: string, addressId: string) {
	const selected = await AddressModel.findOne({ _id: addressId, userId }).select('_id');
	if (!selected) return null;
	await AddressModel.updateMany({ userId }, { $set: { isPrimary: false } });
	return AddressModel.findOneAndUpdate(
		{ _id: addressId, userId },
		{ $set: { isPrimary: true } },
		{ returnDocument: 'after', runValidators: true },
	);
}

router.get('/addresses', async (request, response) => {
	const userId = currentUser(request).id;
	let addresses = await AddressModel.find({ userId }).sort({ updatedAt: -1 }).lean();
	if (addresses.length && !addresses.some((address) => address.isPrimary)) {
		await promotePrimaryAddress(userId, String(addresses[0]._id));
		addresses = await AddressModel.find({ userId }).sort({ updatedAt: -1 }).lean();
	}
	response.json({ addresses: addresses.map(serializeAddress) });
});

router.post('/addresses', async (request, response) => {
	const input = addressSchema.parse(request.body);
	const userId = currentUser(request).id;
	const count = await AddressModel.countDocuments({ userId });
	if (count >= 20) {
		response.status(409).json({ error: 'You can save up to 20 addresses.' });
		return;
	}
	const address = await AddressModel.create({ ...input, isPrimary: false, userId });
	const savedAddress = input.isPrimary || count === 0
		? await promotePrimaryAddress(userId, String(address._id))
		: address;
	if (!savedAddress) {
		throw new Error('The saved address could not be made primary.');
	}
	response.status(201).json({ address: serializeAddress(savedAddress) });
});

router.put('/addresses/:addressId', async (request, response) => {
	if (!mongoose.isValidObjectId(request.params.addressId)) {
		response.status(404).json({ error: 'Address not found.' });
		return;
	}
	const input = addressSchema.parse(request.body);
	const address = await AddressModel.findOneAndUpdate(
		{ _id: request.params.addressId, userId: currentUser(request).id },
		{ $set: input },
		{ returnDocument: 'after', runValidators: true },
	);
	if (!address) {
		response.status(404).json({ error: 'Address not found.' });
		return;
	}
	const savedAddress = input.isPrimary
		? await promotePrimaryAddress(currentUser(request).id, request.params.addressId)
		: address;
	if (!savedAddress) {
		response.status(404).json({ error: 'Address not found.' });
		return;
	}
	response.json({ address: serializeAddress(savedAddress) });
});

router.delete('/addresses/:addressId', async (request, response) => {
	if (!mongoose.isValidObjectId(request.params.addressId)) {
		response.status(404).json({ error: 'Address not found.' });
		return;
	}
	const address = await AddressModel.findOneAndDelete({
		_id: request.params.addressId,
		userId: currentUser(request).id,
	});
	if (!address) {
		response.status(404).json({ error: 'Address not found.' });
		return;
	}
	if (address.isPrimary) {
		const replacement = await AddressModel.findOne({ userId: currentUser(request).id }).sort({ updatedAt: -1 }).select('_id');
		if (replacement) await promotePrimaryAddress(currentUser(request).id, String(replacement._id));
	}
	response.status(204).end();
});

const cartSchema = z.object({
	items: z.array(z.object({
		productId: z.string().min(1).max(100),
		quantity: z.number().int().min(1).max(99),
	}).strict()).max(50),
}).strict();

router.get('/cart', async (request, response) => {
	const cart = await CartModel.findOne({ userId: currentUser(request).id }).lean();
	response.json({
		items: (cart?.items ?? []).map((item: { productId: string; quantity: number }) => ({
			productId: item.productId,
			quantity: item.quantity,
		})),
	});
});

router.put('/cart', async (request, response) => {
	const { items } = cartSchema.parse(request.body);
	const merged = new Map<string, number>();
	for (const item of items) merged.set(item.productId, Math.max(merged.get(item.productId) ?? 0, item.quantity));
	const normalized = [...merged].map(([productId, quantity]) => ({ productId, quantity }));
	if (normalized.length) {
		const validProducts = await ProductModel.find({
			_id: mongoose.trusted({ $in: normalized.map((item) => item.productId) }),
			active: true,
		}).select('_id stock').lean();
		const stockById = new Map(validProducts.map((product) => [String(product._id), product.stock]));
		for (const item of normalized) {
			const available = stockById.get(item.productId);
			if (available === undefined) {
				response.status(400).json({ error: 'The cart contains an unavailable product.' });
				return;
			}
			if (item.quantity > available) {
				response.status(409).json({ error: 'The cart quantity exceeds available stock.' });
				return;
			}
		}
	}
	await CartModel.findOneAndUpdate(
		{ userId: currentUser(request).id },
		{ $set: { items: normalized } },
		{ upsert: true, runValidators: true },
	);
	response.json({ items: normalized });
});

router.get('/wishlist', async (request, response) => {
	const wishlist = await WishlistModel.findOne({ userId: currentUser(request).id }).lean();
	response.json({ productIds: wishlist?.productIds ?? [] });
});

const wishlistSchema = z.object({
	productIds: z.array(z.string().min(1).max(100)).max(100),
}).strict();
router.put('/wishlist', async (request, response) => {
	const { productIds } = wishlistSchema.parse(request.body);
	const uniqueIds = [...new Set(productIds)];
	const valid = uniqueIds.length
		? await ProductModel.find({ _id: mongoose.trusted({ $in: uniqueIds }), active: true }).select('_id').lean()
		: [];
	const validIds = valid.map((product) => String(product._id));
	await WishlistModel.findOneAndUpdate(
		{ userId: currentUser(request).id },
		{ $set: { productIds: validIds } },
		{ upsert: true, runValidators: true },
	);
	response.json({ productIds: validIds });
});

router.get('/orders', async (request, response) => {
	const page = Math.max(1, Math.min(Number(request.query.page) || 1, 1000));
	const limit = Math.max(1, Math.min(Number(request.query.limit) || 20, 50));
	const [orders, total] = await Promise.all([
		OrderModel.find({ userId: currentUser(request).id })
			.sort({ createdAt: -1 })
			.skip((page - 1) * limit)
			.limit(limit),
		OrderModel.countDocuments({ userId: currentUser(request).id }),
	]);
	response.json({ orders: orders.map((order) => serializeOrder(order)), page, limit, total });
});

router.get('/orders/:orderId', async (request, response) => {
	const filter = mongoose.isValidObjectId(request.params.orderId)
		? { _id: request.params.orderId, userId: currentUser(request).id }
		: { number: request.params.orderId, userId: currentUser(request).id };
	const order = await OrderModel.findOne(filter);
	if (!order) {
		response.status(404).json({ error: 'Order not found.' });
		return;
	}
	response.json({ order: serializeOrder(order) });
});

const checkoutSchema = z.object({
	phone: z.string().trim().regex(/^[+0-9 ()-]{7,24}$/),
	payment: z.enum(['demo', 'cod']),
	address: z.object({
		street: z.string().trim().min(4).max(200),
		city: z.string().trim().min(2).max(100),
		region: z.string().trim().min(2).max(100),
		postalCode: z.string().trim().min(3).max(16).regex(/^[A-Za-z0-9 -]+$/),
	}).strict(),
}).strict();

router.post('/orders', async (request, response) => {
	const input = checkoutSchema.parse(request.body);
	const idempotencyKey = request.get('idempotency-key');
	if (!idempotencyKey || !/^[0-9a-f-]{36}$/i.test(idempotencyKey)) {
		response.status(400).json({ error: 'A valid idempotency key is required.' });
		return;
	}
	const owner = currentUser(request);
	const existing = await OrderModel.findOne({ userId: owner.id, idempotencyKey });
	if (existing) {
		response.json({ order: serializeOrder(existing) });
		return;
	}
	const user = await UserModel.findById(owner.id).select('name email phone');
	const cart = await CartModel.findOne({ userId: owner.id }).lean();
	if (!user || !cart?.items.length) {
		response.status(400).json({ error: 'Your cart is empty.' });
		return;
	}

	const stockChanges: Array<{
		productId: string;
		quantity: number;
		productName: string;
		before: { name: string; sku: string; price: number; stock: number; active: boolean };
		after: { name: string; sku: string; price: number; stock: number; active: boolean };
	}> = [];
	let savedOrder: InstanceType<typeof OrderModel> | null = null;
	try {
		const orderItems = [];
		let subtotal = 0;
		for (const item of cart.items) {
			const product = await ProductModel.findOneAndUpdate(
				{ _id: item.productId, active: true, stock: mongoose.trusted({ $gte: item.quantity }) },
				{ $inc: { stock: -item.quantity } },
				{ returnDocument: 'after' },
			);
			if (!product) throw new Error('INSUFFICIENT_STOCK');
			const before = {
				name: product.name,
				sku: product.sku,
				price: product.price,
				stock: product.stock + item.quantity,
				active: product.active,
			};
			const after = { ...before, stock: product.stock };
			stockChanges.push({
				productId: item.productId,
				quantity: item.quantity,
				productName: product.name,
				before,
				after,
			});
			subtotal += product.price * item.quantity;
			orderItems.push({
				productId: String(product._id),
				name: product.name,
				price: product.price,
				quantity: item.quantity,
			});
		}

		const shipping = subtotal >= 2999 ? 0 : 99;
		const tax = Math.round(subtotal * 0.05);
		savedOrder = await OrderModel.create({
			userId: owner.id,
			number: `BD-${new Date().getFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`,
			idempotencyKey,
			items: orderItems,
			subtotal,
			shipping,
			tax,
			total: subtotal + shipping + tax,
			status: 'Confirmed',
			paymentStatus: input.payment === 'cod' ? 'Cash on delivery' : 'Unpaid',
			customer: { name: user.name, email: user.email, phone: input.phone },
			address: input.address,
		});
		await CartModel.findOneAndUpdate({ userId: owner.id }, { $set: { items: [] } });
		await UserModel.updateOne({ _id: owner.id }, { $set: { phone: input.phone } });
		await AuditModel.create({ actorId: owner.id, action: 'order.create', entityId: String(savedOrder._id) });
		await AuditModel.create(stockChanges.map((change) => ({
			actorId: owner.id,
			action: 'product.sale',
			entityId: change.productId,
			details: {
				productName: change.productName,
				before: change.before,
				after: change.after,
			},
		})));
		response.status(201).json({ order: serializeOrder(savedOrder) });
	} catch (error) {
		if (!savedOrder) {
			await Promise.all(stockChanges.map(({ productId, quantity }) =>
				ProductModel.updateOne({ _id: productId }, { $inc: { stock: quantity } }),
			));
		}
		if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
			response.status(409).json({ error: 'One or more items no longer have enough stock.' });
			return;
		}
		throw error;
	}
});

router.get('/admin/overview', requireAdmin, async (_request, response) => {
	const now = new Date();
	const seriesStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
	const [productCount, customerCount, orderCount, revenue, statuses, monthlyRevenue] = await Promise.all([
		ProductModel.countDocuments({ active: true }),
		UserModel.countDocuments({ role: 'customer' }),
		OrderModel.countDocuments(),
		OrderModel.aggregate([{ $group: { _id: null, total: { $sum: '$total' } } }]),
		OrderModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
		OrderModel.aggregate([
			{ $match: { createdAt: { $gte: seriesStart } } },
			{
				$group: {
					_id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
					revenue: { $sum: '$total' },
					orders: { $sum: 1 },
				},
			},
		]),
	]);
	const monthlyRevenueByKey = new Map(monthlyRevenue.map((item) => [`${item._id.year}-${item._id.month}`, item]));
	const revenueSeries = Array.from({ length: 6 }, (_, index) => {
		const monthDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1));
		const key = `${monthDate.getUTCFullYear()}-${monthDate.getUTCMonth() + 1}`;
		const entry = monthlyRevenueByKey.get(key);
		return {
			period: monthDate.toISOString().slice(0, 7),
			label: monthDate.toLocaleString('en-IN', { month: 'short', timeZone: 'UTC' }).toUpperCase(),
			revenue: entry?.revenue ?? 0,
			orders: entry?.orders ?? 0,
		};
	});
	response.json({
		products: productCount,
		customers: customerCount,
		orders: orderCount,
		revenue: revenue[0]?.total ?? 0,
		statuses: Object.fromEntries(statuses.map((item) => [item._id, item.count])),
		revenueSeries,
	});
});

const orderListQuerySchema = z.object({
	page: z.coerce.number().int().min(1).max(100_000).default(1),
	limit: z.coerce.number().pipe(z.union([z.literal(30), z.literal(50), z.literal(100)])).default(30),
	search: z.string().trim().max(100).optional(),
	status: z.enum(['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']).optional(),
	from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDateOnly, 'Enter a valid date.').optional(),
	to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDateOnly, 'Enter a valid date.').optional(),
}).strict().superRefine((query, context) => {
	if (query.from && query.to && query.from > query.to) {
		context.addIssue({ code: 'custom', path: ['from'], message: 'Start date must be on or before end date.' });
	}
});

function isValidDateOnly(value: string) {
	const date = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function escapeRegex(value: string) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/admin/orders', requireAdmin, async (request, response) => {
	const { page, limit, search, status, from, to } = orderListQuerySchema.parse(request.query);
	const filters: Record<string, unknown> = {};
	if (status) filters.status = status;
	if (from || to) {
		const createdAt: { $gte?: Date; $lt?: Date } = {};
		if (from) createdAt.$gte = new Date(`${from}T00:00:00.000Z`);
		if (to) {
			const endExclusive = new Date(`${to}T00:00:00.000Z`);
			endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
			createdAt.$lt = endExclusive;
		}
		filters.createdAt = mongoose.trusted(createdAt);
	}
	if (search) {
		const searchPattern = new RegExp(escapeRegex(search), 'i');
		filters.$or = mongoose.trusted([
			{ number: searchPattern },
			{ 'customer.name': searchPattern },
			{ 'customer.email': searchPattern },
		]);
	}
	const [orders, total] = await Promise.all([
		OrderModel.find(filters).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
		OrderModel.countDocuments(filters),
	]);
	response.json({ orders: orders.map((order) => serializeOrder(order)), page, limit, total, totalPages: Math.ceil(total / limit) });
});

router.get('/admin/orders/:orderId', requireAdmin, async (request, response) => {
	const order = await OrderModel.findById(request.params.orderId);
	if (!order) {
		response.status(404).json({ error: 'Order not found.' });
		return;
	}
	response.json({ order: serializeOrder(order) });
});

const statusSchema = z.object({ status: z.enum(['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']) }).strict();
const bulkStatusSchema = z.object({
	orderIds: z.array(z.string().min(1).max(100)).min(1).max(100)
		.refine((orderIds) => new Set(orderIds).size === orderIds.length, 'Order IDs must be unique.'),
	status: z.enum(['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
}).strict();
router.patch('/admin/orders/bulk-status', requireAdmin, async (request, response) => {
	const { orderIds, status } = bulkStatusSchema.parse(request.body);
	const orderFilter = { _id: mongoose.trusted({ $in: orderIds }) };
	const existingOrders = await OrderModel.find(orderFilter).select('_id').lean();
	if (existingOrders.length !== orderIds.length) {
		response.status(404).json({ error: 'One or more selected orders could not be found.' });
		return;
	}

	await OrderModel.updateMany(orderFilter, { $set: { status } }, { runValidators: true });
	const updatedOrders = await OrderModel.find(orderFilter);
	const ordersById = new Map(updatedOrders.map((order) => [String(order._id), order]));
	const orderedOrders = orderIds.flatMap((orderId) => {
		const order = ordersById.get(orderId);
		return order ? [order] : [];
	});
	if (orderedOrders.length !== orderIds.length) {
		response.status(409).json({ error: 'The selected orders changed while their statuses were being updated. Refresh and try again.' });
		return;
	}
	await AuditModel.create(orderIds.map((orderId) => ({
		actorId: currentUser(request).id,
		action: 'order.status' as const,
		entityId: orderId,
	})));
	response.json({ orders: orderedOrders.map((order) => serializeOrder(order)) });
});

router.patch('/admin/orders/:orderId', requireAdmin, async (request, response) => {
	const { status } = statusSchema.parse(request.body);
	const order = await OrderModel.findByIdAndUpdate(request.params.orderId, { status }, { returnDocument: 'after', runValidators: true });
	if (!order) {
		response.status(404).json({ error: 'Order not found.' });
		return;
	}
	await AuditModel.create({ actorId: currentUser(request).id, action: 'order.status', entityId: String(order._id) });
	response.json({ order: serializeOrder(order) });
});

router.get('/admin/customers', requireAdmin, async (request, response) => {
	const page = Math.max(1, Math.min(Number(request.query.page) || 1, 1000));
	const limit = Math.max(1, Math.min(Number(request.query.limit) || 50, 100));
	const [users, total] = await Promise.all([
		UserModel.find({ role: 'customer' }).select('name email phone emailVerified createdAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
		UserModel.countDocuments({ role: 'customer' }),
	]);
	const userIds = users.map((user) => user._id);
	const counts = await OrderModel.aggregate([
		{ $match: { userId: { $in: userIds } } },
		{ $group: { _id: '$userId', count: { $sum: 1 } } },
	]);
	const ordersByUser = new Map(counts.map((item) => [String(item._id), item.count]));
	response.json({
		customers: users.map((user) => ({
			id: String(user._id),
			name: user.name,
			email: user.email,
			phone: user.phone ?? '',
			emailVerified: user.emailVerified,
			joined: user.createdAt,
			orders: ordersByUser.get(String(user._id)) ?? 0,
		})),
		page,
		limit,
		total,
	});
});

router.get('/admin/customers/:customerId', requireAdmin, async (request, response) => {
	if (!mongoose.isValidObjectId(request.params.customerId)) {
		response.status(404).json({ error: 'Customer not found.' });
		return;
	}
	const customer = await UserModel.findOne({ _id: request.params.customerId, role: 'customer' })
		.select('name email phone emailVerified createdAt')
		.lean();
	if (!customer) {
		response.status(404).json({ error: 'Customer not found.' });
		return;
	}
	const page = Math.max(1, Math.min(Number(request.query.page) || 1, 1000));
	const limit = Math.max(1, Math.min(Number(request.query.limit) || 50, 100));
	const [orders, totalOrders] = await Promise.all([
		OrderModel.find({ userId: customer._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
		OrderModel.countDocuments({ userId: customer._id }),
	]);
	response.json({
		customer: {
			id: String(customer._id),
			name: customer.name,
			email: customer.email,
			phone: customer.phone ?? '',
			emailVerified: customer.emailVerified,
			joined: customer.createdAt,
		},
		orders: orders.map((order) => serializeOrder(order)),
		page,
		limit,
		totalOrders,
	});
});

export default router;
