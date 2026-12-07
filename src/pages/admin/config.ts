export type AdminSection = 'dashboard' | 'products' | 'media' | 'orders' | 'users' | 'categories' | 'invoices' | 'inventory';

export const imageOptions = [
	{ label: 'Shift gum tins', value: '/assets/neon-tin-duo.png', mimeType: 'image/png', size: 1_753_175 },
	{ label: 'Canister in motion', value: '/assets/canister-motion.png', mimeType: 'image/png', size: 1_875_306 },
	{ label: 'Field flask', value: '/assets/neon-flask-duo.png', mimeType: 'image/png', size: 1_721_639 },
	{ label: 'Product display', value: '/assets/neon-product-display.png', mimeType: 'image/png', size: 2_012_356 },
	{ label: 'Golden hour twin pack', value: '/assets/golden-hour-tins.png', mimeType: 'image/png', size: 2_594_641 },
];

export const catalogImageUploadDate = '1 Dec 2026';
export const orderStatuses = ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

export const navItems: Array<{ id: AdminSection; label: string; icon: 'chart' | 'box' | 'truck' | 'users' | 'tag' | 'download' | 'grid' }> = [
	{ id: 'dashboard', label: 'Overview', icon: 'chart' },
	{ id: 'products', label: 'Products', icon: 'box' },
	{ id: 'media', label: 'Media library', icon: 'grid' },
	{ id: 'inventory', label: 'Inventory log', icon: 'box' },
	{ id: 'orders', label: 'Orders', icon: 'truck' },
	{ id: 'users', label: 'Customers', icon: 'users' },
	{ id: 'categories', label: 'Collections', icon: 'tag' },
	{ id: 'invoices', label: 'Invoices', icon: 'download' },
];
