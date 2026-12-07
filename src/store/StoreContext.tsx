import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Product } from '../data/products';
import { ApiError, apiRequest } from '../lib/api';

export type User = {
	id: string;
	name: string;
	email: string;
	phone: string;
	role: 'customer' | 'admin';
};

export type CartLine = {
	productId: string;
	quantity: number;
};

export type Order = {
	id: string;
	number: string;
	createdAt: string;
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

export type Address = {
	id: string;
	label: string;
	name: string;
	phone: string;
	street: string;
	city: string;
	region: string;
	postalCode: string;
	isPrimary: boolean;
};

export type AddressInput = Omit<Address, 'id'>;

export type Customer = {
	id: string;
	name: string;
	email: string;
	phone: string;
	emailVerified: boolean;
	joined: string;
	orders: number;
};

export type CustomerDetails = {
	customer: Omit<Customer, 'orders'>;
	orders: Order[];
	page: number;
	limit: number;
	totalOrders: number;
};

export type AdminOrderFilters = {
	page: number;
	limit: 30 | 50 | 100;
	search?: string;
	status?: string;
	from?: string;
	to?: string;
};

export type AdminOrderPage = {
	orders: Order[];
	page: number;
	limit: number;
	total: number;
	totalPages: number;
};

export type StoreCollection = {
	id: string;
	name: string;
	productCount: number;
};

export type InventoryMutation = {
	id: string;
	action: 'product.create' | 'product.update' | 'product.archive' | 'product.sale';
	productId: string;
	productName: string;
	createdAt: string;
	actor: { name: string; email: string };
	before: { name: string; sku: string; price: number; stock: number; active: boolean } | null;
	after: { name: string; sku: string; price: number; stock: number; active: boolean } | null;
};

export type ProductImage = {
	id: string;
	url: string;
	originalName: string;
	mimeType: string;
	size: number;
	createdAt: string;
	productCount: number;
};

type CheckoutDetails = {
	phone: string;
	payment: 'demo' | 'cod';
	address: Order['address'];
};

type StoreContextValue = {
	products: Product[];
	cart: CartLine[];
	wishlist: string[];
	user: User | null;
	orders: Order[];
	addresses: Address[];
	customers: Customer[];
	collections: StoreCollection[];
	inventoryMutations: InventoryMutation[];
	productImages: ProductImage[];
	adminOverview: {
		products: number;
		customers: number;
		orders: number;
		revenue: number;
		statuses: Record<string, number>;
		revenueSeries: { period: string; label: string; revenue: number; orders: number }[];
	} | null;
	toast: string;
	apiError: string;
	loading: boolean;
	addToCart: (productId: string, quantity?: number) => Promise<boolean>;
	setQuantity: (productId: string, quantity: number) => Promise<void>;
	removeFromCart: (productId: string) => Promise<void>;
	clearCart: () => Promise<void>;
	toggleWishlist: (productId: string) => Promise<void>;
	login: (email: string, password: string, isAdmin?: boolean) => Promise<User>;
	requestRegistrationCode: (details: { name: string; email: string; phone: string; password: string }) => Promise<void>;
	resendRegistrationCode: (email: string) => Promise<void>;
	verifyRegistrationCode: (email: string, code: string) => Promise<User>;
	requestPasswordReset: (email: string) => Promise<void>;
	resetPassword: (email: string, code: string, password: string) => Promise<void>;
	updateProfile: (details: { name: string; phone: string }) => Promise<User>;
	requestEmailChange: (email: string) => Promise<void>;
	verifyEmailChange: (email: string, code: string) => Promise<User>;
	refreshAddresses: () => Promise<Address[]>;
	createAddress: (address: AddressInput) => Promise<Address>;
	updateAddress: (addressId: string, address: AddressInput) => Promise<Address>;
	setPrimaryAddress: (addressId: string) => Promise<Address>;
	deleteAddress: (addressId: string) => Promise<void>;
	signOut: () => Promise<void>;
	placeOrder: (details: CheckoutDetails, idempotencyKey: string) => Promise<Order>;
	notify: (message: string) => void;
	refreshProducts: () => Promise<void>;
	refreshOrders: () => Promise<void>;
	getAdminOrders: (filters: AdminOrderFilters) => Promise<AdminOrderPage>;
	refreshCustomers: () => Promise<void>;
	getCustomerDetails: (customerId: string, page?: number) => Promise<CustomerDetails>;
	refreshCollections: () => Promise<void>;
	createCollection: (name: string) => Promise<void>;
	deleteCollection: (collectionId: string) => Promise<void>;
	refreshInventoryMutations: () => Promise<void>;
	refreshProductImages: () => Promise<void>;
	uploadProductImage: (file: File, displayName?: string) => Promise<ProductImage>;
	deleteProductImage: (imageId: string) => Promise<void>;
	updateOrderStatus: (orderId: string, status: string) => Promise<void>;
	updateOrderStatuses: (orderIds: string[], status: string) => Promise<void>;
	addProduct: (product: Product) => Promise<void>;
	updateProduct: (product: Product) => Promise<void>;
	deleteProduct: (productId: string) => Promise<void>;
};

const StoreContext = createContext<StoreContextValue | null>(null);

function readGuestState<T>(key: string, fallback: T, isValid: (value: unknown) => value is T): T {
	try {
		const raw = window.localStorage.getItem(key);
		if (!raw) return fallback;
		const value: unknown = JSON.parse(raw);
		return isValid(value) ? value : fallback;
	} catch {
		return fallback;
	}
}

function isCart(value: unknown): value is CartLine[] {
	return Array.isArray(value) && value.every((line) =>
		typeof line?.productId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 99,
	);
}

function isWishlist(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((id) => typeof id === 'string');
}

function explain(error: unknown) {
	return error instanceof ApiError ? error.message : 'The secure service is unavailable. Please try again.';
}

export function StoreProvider({ children }: { children: ReactNode }) {
	const [products, setProducts] = useState<Product[]>([]);
	const [cart, setCart] = useState<CartLine[]>(() => readGuestState('bulldozed-guest-cart', [], isCart));
	const [wishlist, setWishlist] = useState<string[]>(() => readGuestState('bulldozed-guest-wishlist', [], isWishlist));
	const initialGuestCart = useRef(cart);
	const initialGuestWishlist = useRef(wishlist);
	const [user, setUser] = useState<User | null>(null);
	const [orders, setOrders] = useState<Order[]>([]);
	const [addresses, setAddresses] = useState<Address[]>([]);
	const [customers, setCustomers] = useState<Customer[]>([]);
	const [collections, setCollections] = useState<StoreCollection[]>([]);
	const [inventoryMutations, setInventoryMutations] = useState<InventoryMutation[]>([]);
	const [productImages, setProductImages] = useState<ProductImage[]>([]);
	const [adminOverview, setAdminOverview] = useState<StoreContextValue['adminOverview']>(null);
	const [toast, setToast] = useState('');
	const [apiError, setApiError] = useState('');
	const [loading, setLoading] = useState(true);

	const notify = useCallback((message: string) => setToast(message), []);

	const refreshProducts = useCallback(async () => {
		const path = user?.role === 'admin' ? '/admin/products' : '/products?limit=60';
		const result = await apiRequest<{ products: Product[] }>(path);
		setProducts(result.products);
	}, [user]);

	const refreshOrders = useCallback(async () => {
		if (!user) {
			setOrders([]);
			return;
		}
		const path = user.role === 'admin' ? '/admin/orders?limit=100' : '/orders?limit=100';
		const result = await apiRequest<{ orders: Order[] }>(path);
		setOrders(result.orders);
	}, [user]);

	const getAdminOrders = useCallback(async (filters: AdminOrderFilters) => {
		const params = new URLSearchParams({
			page: String(filters.page),
			limit: String(filters.limit),
		});
		if (filters.search) params.set('search', filters.search);
		if (filters.status) params.set('status', filters.status);
		if (filters.from) params.set('from', filters.from);
		if (filters.to) params.set('to', filters.to);
		return apiRequest<AdminOrderPage>(`/admin/orders?${params.toString()}`);
	}, []);

	const refreshCustomers = useCallback(async () => {
		if (user?.role !== 'admin') {
			setCustomers([]);
			return;
		}
		const result = await apiRequest<{ customers: Customer[] }>('/admin/customers?limit=100');
		setCustomers(result.customers);
	}, [user]);

	const getCustomerDetails = useCallback(async (customerId: string, page = 1) => (
		apiRequest<CustomerDetails>(`/admin/customers/${encodeURIComponent(customerId)}?page=${page}&limit=50`)
	), []);

	const refreshCollections = useCallback(async () => {
		const result = await apiRequest<{ collections: StoreCollection[] }>('/collections');
		setCollections(result.collections);
	}, []);

	const createCollection = useCallback(async (name: string) => {
		const result = await apiRequest<{ collection: StoreCollection }>('/admin/collections', {
			method: 'POST',
			body: { name },
		});
		setCollections((current) => [...current, result.collection].sort((a, b) => a.name.localeCompare(b.name)));
	}, []);

	const deleteCollection = useCallback(async (collectionId: string) => {
		await apiRequest(`/admin/collections/${encodeURIComponent(collectionId)}`, { method: 'DELETE' });
		setCollections((current) => current.filter((collection) => collection.id !== collectionId));
	}, []);

	const refreshInventoryMutations = useCallback(async () => {
		if (user?.role !== 'admin') {
			setInventoryMutations([]);
			return;
		}
		const result = await apiRequest<{ mutations: InventoryMutation[] }>('/admin/products/mutations');
		setInventoryMutations(result.mutations);
	}, [user]);

	const refreshProductImages = useCallback(async () => {
		if (user?.role !== 'admin') {
			setProductImages([]);
			return;
		}
		const result = await apiRequest<{ images: ProductImage[] }>('/admin/products/images');
		setProductImages(result.images);
	}, [user]);

	const loadAuthenticatedData = useCallback(async (nextUser: User, guestCart: CartLine[], guestWishlist: string[]) => {
		const [cartResult, wishlistResult, ordersResult] = await Promise.all([
			apiRequest<{ items: CartLine[] }>('/cart'),
			apiRequest<{ productIds: string[] }>('/wishlist'),
			apiRequest<{ orders: Order[] }>(nextUser.role === 'admin' ? '/admin/orders?limit=100' : '/orders?limit=100'),
		]);

		let nextCart = cartResult.items;
		let nextWishlist = wishlistResult.productIds;
		if (guestCart.length) {
			const merged = new Map(nextCart.map((item) => [item.productId, item.quantity]));
			for (const item of guestCart) merged.set(item.productId, Math.min(99, (merged.get(item.productId) ?? 0) + item.quantity));
			try {
				const result = await apiRequest<{ items: CartLine[] }>('/cart', {
					method: 'PUT',
					body: { items: [...merged].map(([productId, quantity]) => ({ productId, quantity })) },
				});
				nextCart = result.items;
			} catch {
				notify('Some saved cart items could not be added because they are unavailable.');
			}
		}
		if (guestWishlist.length) {
			try {
				const result = await apiRequest<{ productIds: string[] }>('/wishlist', {
					method: 'PUT',
					body: { productIds: [...new Set([...nextWishlist, ...guestWishlist])] },
				});
				nextWishlist = result.productIds;
			} catch {
				notify('Some saved items could not be added to your account.');
			}
		}

		setUser(nextUser);
		setCart(nextCart);
		setWishlist(nextWishlist);
		setOrders(ordersResult.orders);
		if (nextUser.role === 'admin') {
			const [overview, customerResult, mutationResult, imageResult] = await Promise.all([
				apiRequest<NonNullable<StoreContextValue['adminOverview']>>('/admin/overview'),
				apiRequest<{ customers: Customer[] }>('/admin/customers?limit=100'),
				apiRequest<{ mutations: InventoryMutation[] }>('/admin/products/mutations'),
				apiRequest<{ images: ProductImage[] }>('/admin/products/images'),
			]);
			setAdminOverview(overview);
			setCustomers(customerResult.customers);
			setInventoryMutations(mutationResult.mutations);
			setProductImages(imageResult.images);
		} else {
			setAdminOverview(null);
			setCustomers([]);
			setInventoryMutations([]);
			setProductImages([]);
		}
	}, [notify]);

	useEffect(() => {
		const legacyKeys = ['bulldozed-user', 'bulldozed-orders', 'bulldozed-products', 'bulldozed-cart', 'bulldozed-wishlist'];
		for (const key of legacyKeys) window.localStorage.removeItem(key);
		let active = true;
		void (async () => {
			try {
				const [catalog, collectionResult, session] = await Promise.all([
					apiRequest<{ products: Product[] }>('/products?limit=60'),
					apiRequest<{ collections: StoreCollection[] }>('/collections'),
					apiRequest<{ user: User | null }>('/auth/me'),
				]);
				if (!active) return;
				setProducts(catalog.products);
				setCollections(collectionResult.collections);
				if (session.user) {
					await loadAuthenticatedData(session.user, initialGuestCart.current, initialGuestWishlist.current);
				}
				if (active) setApiError('');
			} catch {
				if (active) setApiError('Could not connect to the secure store API. Start MongoDB and the API server, then reload.');
			} finally {
				if (active) setLoading(false);
			}
		})();
		return () => { active = false; };
	}, [loadAuthenticatedData]);

	useEffect(() => {
		function expireSession() {
			setUser(null);
			setCart(readGuestState('bulldozed-guest-cart', [], isCart));
			setWishlist(readGuestState('bulldozed-guest-wishlist', [], isWishlist));
			setOrders([]);
			setAddresses([]);
			setCustomers([]);
			setInventoryMutations([]);
			setProductImages([]);
			setAdminOverview(null);
			notify('Your session expired. Sign in again to see account details.');
		}
		window.addEventListener('bulldozed:session-expired', expireSession);
		return () => window.removeEventListener('bulldozed:session-expired', expireSession);
	}, [notify]);

	useEffect(() => {
		if (!user) return;
		let active = true;
		const checkSession = async () => {
			try {
				const result = await apiRequest<{ user: User | null }>('/auth/me');
				if (active && (!result.user || result.user.id !== user.id)) {
					window.dispatchEvent(new Event('bulldozed:session-expired'));
				}
			} catch {
				setApiError('Could not verify your session. Some account actions may be unavailable.');
			}
		};
		window.addEventListener('focus', checkSession);
		const interval = window.setInterval(checkSession, 60_000);
		return () => {
			active = false;
			window.removeEventListener('focus', checkSession);
			window.clearInterval(interval);
		};
	}, [user]);

	useEffect(() => {
		if (!user) {
			window.localStorage.setItem('bulldozed-guest-cart', JSON.stringify(cart));
			window.localStorage.setItem('bulldozed-guest-wishlist', JSON.stringify(wishlist));
		}
	}, [cart, wishlist, user]);

	useEffect(() => {
		if (!toast) return;
		const timeout = window.setTimeout(() => setToast(''), 2800);
		return () => window.clearTimeout(timeout);
	}, [toast]);

	const addToCart = useCallback(async (productId: string, quantity = 1) => {
		const product = products.find((item) => item.id === productId);
		if (!product || product.stock < 1) {
			notify('That item is not available right now.');
			return false;
		}
		const current = cart.find((item) => item.productId === productId)?.quantity ?? 0;
		const nextQuantity = Math.min(product.stock, current + Math.max(1, Math.floor(quantity)));
		const next = cart.filter((item) => item.productId !== productId);
		next.push({ productId, quantity: nextQuantity });
		if (user) {
			try {
				const result = await apiRequest<{ items: CartLine[] }>('/cart', { method: 'PUT', body: { items: next } });
				setCart(result.items);
			} catch (error) {
				notify(explain(error));
				return false;
			}
		} else {
			setCart(next);
		}
		notify('Added to your kit');
		return true;
	}, [products, cart, user, notify]);

	const setQuantity = useCallback(async (productId: string, quantity: number) => {
		const product = products.find((item) => item.id === productId);
		if (!product) return;
		const limited = Math.min(Math.floor(quantity), product.stock);
		const next = limited < 1
			? cart.filter((item) => item.productId !== productId)
			: cart.map((item) => item.productId === productId ? { ...item, quantity: limited } : item);
		if (user) {
			try {
				const result = await apiRequest<{ items: CartLine[] }>('/cart', { method: 'PUT', body: { items: next } });
				setCart(result.items);
			} catch (error) {
				notify(explain(error));
				return;
			}
		} else {
			setCart(next);
		}
	}, [products, cart, user, notify]);

	const removeFromCart = useCallback(async (productId: string) => {
		await setQuantity(productId, 0);
		notify('Item removed');
	}, [setQuantity, notify]);

	const clearCart = useCallback(async () => {
		if (user) {
			try {
				await apiRequest('/cart', { method: 'PUT', body: { items: [] } });
			} catch (error) {
				notify(explain(error));
				return;
			}
		}
		setCart([]);
	}, [user, notify]);

	const toggleWishlist = useCallback(async (productId: string) => {
		const next = wishlist.includes(productId)
			? wishlist.filter((id) => id !== productId)
			: [...wishlist, productId];
		if (user) {
			try {
				const result = await apiRequest<{ productIds: string[] }>('/wishlist', {
					method: 'PUT',
					body: { productIds: next },
				});
				setWishlist(result.productIds);
			} catch (error) {
				notify(explain(error));
				return;
			}
		} else {
			setWishlist(next);
		}
		notify(wishlist.includes(productId) ? 'Removed from saved items' : 'Saved for later');
	}, [wishlist, user, notify]);

	const login = useCallback(async (email: string, password: string, isAdmin = false) => {
		const result = await apiRequest<{ user: User }>(isAdmin ? '/auth/admin/login' : '/auth/login', {
			method: 'POST',
			body: { email, password },
		});
		await loadAuthenticatedData(result.user, cart, wishlist);
		return result.user;
	}, [loadAuthenticatedData, cart, wishlist]);

	const requestRegistrationCode = useCallback(async (details: { name: string; email: string; phone: string; password: string }) => {
		await apiRequest('/auth/register', { method: 'POST', body: details });
	}, []);

	const resendRegistrationCode = useCallback(async (email: string) => {
		await apiRequest('/auth/resend-registration', { method: 'POST', body: { email } });
	}, []);

	const verifyRegistrationCode = useCallback(async (email: string, code: string) => {
		const result = await apiRequest<{ user: User }>('/auth/verify-registration', {
			method: 'POST',
			body: { email, code },
		});
		await loadAuthenticatedData(result.user, cart, wishlist);
		return result.user;
	}, [loadAuthenticatedData, cart, wishlist]);

	const requestPasswordReset = useCallback(async (email: string) => {
		await apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
	}, []);

	const resetPassword = useCallback(async (email: string, code: string, password: string) => {
		await apiRequest('/auth/reset-password', {
			method: 'POST',
			body: { email, code, password },
		});
	}, []);

	const updateProfile = useCallback(async (details: { name: string; phone: string }) => {
		const result = await apiRequest<{ user: User }>('/auth/profile', {
			method: 'PUT',
			body: details,
		});
		setUser(result.user);
		return result.user;
	}, []);

	const requestEmailChange = useCallback(async (email: string) => {
		await apiRequest('/auth/change-email', { method: 'POST', body: { email } });
	}, []);

	const verifyEmailChange = useCallback(async (email: string, code: string) => {
		const result = await apiRequest<{ user: User }>('/auth/verify-email-change', {
			method: 'POST',
			body: { email, code },
		});
		setUser(result.user);
		return result.user;
	}, []);

	const refreshAddresses = useCallback(async () => {
		if (!user) {
			setAddresses([]);
			return [];
		}
		const result = await apiRequest<{ addresses: Address[] }>('/addresses');
		setAddresses(result.addresses);
		return result.addresses;
	}, [user]);

	const createAddress = useCallback(async (address: AddressInput) => {
		const result = await apiRequest<{ address: Address }>('/addresses', {
			method: 'POST',
			body: address,
		});
		setAddresses((current) => [
			result.address,
			...current.filter((item) => item.id !== result.address.id).map((item) => result.address.isPrimary ? { ...item, isPrimary: false } : item),
		]);
		return result.address;
	}, []);

	const updateAddress = useCallback(async (addressId: string, address: AddressInput) => {
		const result = await apiRequest<{ address: Address }>(`/addresses/${encodeURIComponent(addressId)}`, {
			method: 'PUT',
			body: address,
		});
		setAddresses((current) => [
			result.address,
			...current.filter((item) => item.id !== addressId).map((item) => result.address.isPrimary ? { ...item, isPrimary: false } : item),
		]);
		return result.address;
	}, []);

	const setPrimaryAddress = useCallback(async (addressId: string) => {
		const address = addresses.find((item) => item.id === addressId);
		if (!address) throw new Error('Address not found.');
		return updateAddress(addressId, {
			label: address.label,
			name: address.name,
			phone: address.phone,
			street: address.street,
			city: address.city,
			region: address.region,
			postalCode: address.postalCode,
			isPrimary: true,
		});
	}, [addresses, updateAddress]);

	const deleteAddress = useCallback(async (addressId: string) => {
		await apiRequest(`/addresses/${encodeURIComponent(addressId)}`, { method: 'DELETE' });
		setAddresses((current) => current.filter((address) => address.id !== addressId));
		await refreshAddresses();
	}, [refreshAddresses]);

	const signOut = useCallback(async () => {
		await apiRequest('/auth/logout', { method: 'POST' });
		window.localStorage.removeItem('bulldozed-guest-cart');
		window.localStorage.removeItem('bulldozed-guest-wishlist');
		setUser(null);
		setCart([]);
		setWishlist([]);
		setOrders([]);
		setAddresses([]);
		setCustomers([]);
		setInventoryMutations([]);
		setProductImages([]);
		setAdminOverview(null);
	}, [notify]);

	const placeOrder = useCallback(async (details: CheckoutDetails, idempotencyKey: string) => {
		const result = await apiRequest<{ order: Order }>('/orders', {
			method: 'POST',
			headers: { 'Idempotency-Key': idempotencyKey },
			body: details,
		});
		setCart([]);
		setOrders((current) => [result.order, ...current.filter((order) => order.id !== result.order.id)]);
		void refreshProducts().catch(() => setApiError('Product data could not be refreshed.'));
		return result.order;
	}, [refreshProducts]);

	const updateOrderStatus = useCallback(async (orderId: string, status: string) => {
		const result = await apiRequest<{ order: Order }>(`/admin/orders/${encodeURIComponent(orderId)}`, {
			method: 'PATCH',
			body: { status },
		});
		setOrders((current) => current.map((order) => order.id === orderId ? result.order : order));
	}, [notify]);

	const updateOrderStatuses = useCallback(async (orderIds: string[], status: string) => {
		const result = await apiRequest<{ orders: Order[] }>('/admin/orders/bulk-status', {
			method: 'PATCH',
			body: { orderIds, status },
		});
		const updatedOrders = new Map(result.orders.map((order) => [order.id, order]));
		setOrders((current) => current.map((order) => updatedOrders.get(order.id) ?? order));
	}, []);

	const addProduct = useCallback(async (product: Product) => {
		const result = await apiRequest<{ product: Product }>('/admin/products', {
			method: 'POST',
			body: {
					name: product.name,
					category: product.category,
					description: product.description,
					price: product.price,
					compareAt: product.compareAt,
					image: product.image,
					images: product.images ?? [product.image],
					badge: product.badge,
					stock: product.stock,
					sku: product.sku,
					featured: product.featured ?? false,
					newArrival: product.newArrival ?? false,
			},
		});
		setProducts((current) => [result.product, ...current]);
		try {
			await refreshInventoryMutations();
		} catch {
			setApiError('Inventory history could not be refreshed.');
		}
		try {
			await refreshCollections();
		} catch {
			setApiError('Collections could not be refreshed.');
		}
	}, [refreshCollections, refreshInventoryMutations]);

	const updateProduct = useCallback(async (product: Product) => {
		const result = await apiRequest<{ product: Product }>(`/admin/products/${encodeURIComponent(product.id)}`, {
			method: 'PATCH',
			body: {
					name: product.name,
					category: product.category,
					description: product.description,
					price: product.price,
					compareAt: product.compareAt,
					image: product.image,
					images: product.images ?? [product.image],
					badge: product.badge,
					stock: product.stock,
					sku: product.sku,
					featured: product.featured ?? false,
					newArrival: product.newArrival ?? false,
					active: product.active ?? true,
			},
		});
		setProducts((current) => current.map((item) => item.id === product.id ? result.product : item));
		try {
			await refreshInventoryMutations();
		} catch {
			setApiError('Inventory history could not be refreshed.');
		}
		try {
			await refreshCollections();
		} catch {
			setApiError('Collections could not be refreshed.');
		}
	}, [refreshCollections, refreshInventoryMutations]);

	const deleteProduct = useCallback(async (productId: string) => {
		await apiRequest(`/admin/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
		setProducts((current) => current.map((product) => product.id === productId ? { ...product, active: false } : product));
		try {
			await refreshInventoryMutations();
		} catch {
			setApiError('Inventory history could not be refreshed.');
		}
	}, [refreshInventoryMutations]);

	const uploadProductImage = useCallback(async (file: File, displayName?: string) => {
		const body = new FormData();
		body.append('image', file, displayName?.trim() || file.name);
		const result = await apiRequest<{ image: ProductImage }>('/admin/products/images', {
			method: 'POST',
			body,
		});
		setProductImages((current) => [result.image, ...current.filter((image) => image.id !== result.image.id)].slice(0, 100));
		return result.image;
	}, []);

	const deleteProductImage = useCallback(async (imageId: string) => {
		await apiRequest(`/admin/products/images/${encodeURIComponent(imageId)}`, { method: 'DELETE' });
		setProductImages((current) => current.filter((image) => image.id !== imageId));
	}, []);

	const value = useMemo(() => ({
		products, cart, wishlist, user, orders, addresses, customers, collections, inventoryMutations, productImages, adminOverview, toast, apiError, loading,
		addToCart, setQuantity, removeFromCart, clearCart, toggleWishlist, login,
		requestRegistrationCode, resendRegistrationCode, verifyRegistrationCode,
		requestPasswordReset, resetPassword, updateProfile, requestEmailChange, verifyEmailChange,
		refreshAddresses, createAddress, updateAddress, setPrimaryAddress, deleteAddress, signOut, placeOrder, notify,
		refreshProducts, refreshOrders, getAdminOrders, refreshCustomers, getCustomerDetails, refreshCollections, createCollection, deleteCollection, refreshInventoryMutations, refreshProductImages, uploadProductImage, deleteProductImage, updateOrderStatus, updateOrderStatuses,
		addProduct, updateProduct, deleteProduct,
	}), [
		products, cart, wishlist, user, orders, addresses, customers, collections, inventoryMutations, productImages, adminOverview, toast, apiError, loading,
		addToCart, setQuantity, removeFromCart, clearCart, toggleWishlist, login,
		requestRegistrationCode, resendRegistrationCode, verifyRegistrationCode,
		requestPasswordReset, resetPassword, updateProfile, requestEmailChange, verifyEmailChange,
		refreshAddresses, createAddress, updateAddress, setPrimaryAddress, deleteAddress, signOut, placeOrder, notify,
		refreshProducts, refreshOrders, getAdminOrders, refreshCustomers, getCustomerDetails, refreshCollections, createCollection, deleteCollection, refreshInventoryMutations, refreshProductImages, uploadProductImage, deleteProductImage, updateOrderStatus, updateOrderStatuses,
		addProduct, updateProduct, deleteProduct,
	]);

	return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
	const context = useContext(StoreContext);
	if (!context) throw new Error('useStore must be used within StoreProvider');
	return context;
}
