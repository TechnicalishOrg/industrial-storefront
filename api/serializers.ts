import type { Product } from '../src/data/products.ts';

type UserRecord = {
	_id: unknown;
	name: string;
	email: string;
	phone?: string;
	role: 'customer' | 'admin';
};

type ProductRecord = Product & {
	_id: unknown;
	active: boolean;
};

type OrderRecord = {
	_id: unknown;
	number: string;
	createdAt: Date;
	items: Array<{ productId: string; name: string; price: number; quantity: number }>;
	subtotal: number;
	shipping: number;
	tax: number;
	total: number;
	status: string;
	paymentStatus: string;
	customer: { name: string; email: string; phone: string };
	address: { street: string; city: string; region: string; postalCode: string };
};

export type SafeUser = {
	id: string;
	name: string;
	email: string;
	phone: string;
	role: 'customer' | 'admin';
};

type AddressRecord = {
	_id: unknown;
	label: string;
	name: string;
	phone: string;
	street: string;
	city: string;
	region: string;
	postalCode: string;
	isPrimary?: boolean;
};

export function serializeUser(user: UserRecord): SafeUser {
	return {
		id: String(user._id),
		name: user.name,
		email: user.email,
		phone: user.phone ?? '',
		role: user.role,
	};
}

export function serializeAddress(address: AddressRecord) {
	return {
		id: String(address._id),
		label: address.label,
		name: address.name,
		phone: address.phone,
		street: address.street,
		city: address.city,
		region: address.region,
		postalCode: address.postalCode,
		isPrimary: address.isPrimary ?? false,
	};
}

export function serializeProduct(product: ProductRecord): Product & { active?: boolean } {
	return {
		id: String(product._id),
		name: product.name,
		category: product.category,
		description: product.description,
		price: product.price,
		compareAt: product.compareAt,
		image: product.image,
		images: product.images?.length ? product.images : [product.image],
		badge: product.badge,
		rating: product.rating,
		reviews: product.reviews,
		stock: product.stock,
		sku: product.sku,
		featured: product.featured,
		newArrival: product.newArrival,
		active: product.active,
	};
}

export function serializeOrder(order: OrderRecord) {
	return {
		id: String(order._id),
		number: order.number,
		createdAt: order.createdAt,
		items: order.items.map((item) => ({
			productId: item.productId,
			name: item.name,
			price: item.price,
			quantity: item.quantity,
		})),
		subtotal: order.subtotal,
		shipping: order.shipping,
		tax: order.tax,
		total: order.total,
		status: order.status,
		paymentStatus: order.paymentStatus,
		customer: {
			name: order.customer.name,
			email: order.customer.email,
			phone: order.customer.phone,
		},
		address: {
			street: order.address.street,
			city: order.address.city,
			region: order.address.region,
			postalCode: order.address.postalCode,
		},
	};
}
