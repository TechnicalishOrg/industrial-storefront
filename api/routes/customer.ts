import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AuditModel, CartModel, OrderModel, ProductModel, UserModel, WishlistModel } from '../models.ts';
import { currentUser, requireAdmin, requireUser } from '../middleware.ts';
import { serializeOrder } from '../serializers.ts';

const router = Router();
router.use(requireUser);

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
		{ upsert: true, new: true, runValidators: true },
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
		{ upsert: true, new: true, runValidators: true },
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

	const stockChanges: Array<{ productId: string; quantity: number }> = [];
	let savedOrder: InstanceType<typeof OrderModel> | null = null;
	try {
		const orderItems = [];
		let subtotal = 0;
		for (const item of cart.items) {
			const product = await ProductModel.findOneAndUpdate(
				{ _id: item.productId, active: true, stock: mongoose.trusted({ $gte: item.quantity }) },
				{ $inc: { stock: -item.quantity } },
				{ new: true },
			);
			if (!product) throw new Error('INSUFFICIENT_STOCK');
			stockChanges.push({ productId: item.productId, quantity: item.quantity });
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
	const [productCount, customerCount, orderCount, revenue, statuses] = await Promise.all([
		ProductModel.countDocuments({ active: true }),
		UserModel.countDocuments({ role: 'customer' }),
		OrderModel.countDocuments(),
		OrderModel.aggregate([{ $group: { _id: null, total: { $sum: '$total' } } }]),
		OrderModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
	]);
	response.json({
		products: productCount,
		customers: customerCount,
		orders: orderCount,
		revenue: revenue[0]?.total ?? 0,
		statuses: Object.fromEntries(statuses.map((item) => [item._id, item.count])),
	});
});

router.get('/admin/orders', requireAdmin, async (request, response) => {
	const page = Math.max(1, Math.min(Number(request.query.page) || 1, 1000));
	const limit = Math.max(1, Math.min(Number(request.query.limit) || 30, 100));
	const status = request.query.status === undefined
		? undefined
		: z.enum(['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']).parse(request.query.status);
	const query = status ? { status } : {};
	const [orders, total] = await Promise.all([
		OrderModel.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
		OrderModel.countDocuments(query),
	]);
	response.json({ orders: orders.map((order) => serializeOrder(order)), page, limit, total });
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
router.patch('/admin/orders/:orderId', requireAdmin, async (request, response) => {
	const { status } = statusSchema.parse(request.body);
	const order = await OrderModel.findByIdAndUpdate(request.params.orderId, { status }, { new: true, runValidators: true });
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
		UserModel.find({ role: 'customer' }).select('name email phone createdAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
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
			joined: user.createdAt,
			orders: ordersByUser.get(String(user._id)) ?? 0,
		})),
		page,
		limit,
		total,
	});
});

export default router;
