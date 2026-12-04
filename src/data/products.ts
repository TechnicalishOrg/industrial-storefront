export type ProductCategory = 'Fuel' | 'Carry' | 'Bundles';

export type Product = {
	id: string;
	name: string;
	category: ProductCategory;
	description: string;
	price: number;
	compareAt?: number;
	image: string;
	badge?: string;
	rating: number;
	reviews: number;
	stock: number;
	sku: string;
	featured?: boolean;
	newArrival?: boolean;
	active?: boolean;
};

export const initialProducts: Product[] = [
	{
		id: 'shift-gum-blue',
		name: 'Shift Gum — Blue Raspberry',
		category: 'Fuel',
		description: 'A crisp, pocket-sized hit of flavour for long shifts and longer days.',
		price: 499,
		compareAt: 599,
		image: '/assets/neon-tin-duo.png',
		badge: 'BEST SELLER',
		rating: 4.9,
		reviews: 128,
		stock: 48,
		sku: 'BD-GUM-BLU-50',
		featured: true,
	},
	{
		id: 'shift-gum-citrus',
		name: 'Shift Gum — Citrus Charge',
		category: 'Fuel',
		description: 'Bright citrus flavour, built to keep pace from clock-in to clock-out.',
		price: 499,
		image: '/assets/canister-motion.png',
		rating: 4.8,
		reviews: 86,
		stock: 36,
		sku: 'BD-GUM-CIT-50',
		featured: true,
		newArrival: true,
	},
	{
		id: 'field-flask-blue',
		name: 'Field Flask — Cobalt',
		category: 'Carry',
		description: 'A compact, hard-wearing flask with a carry loop made for the everyday.',
		price: 1299,
		compareAt: 1499,
		image: '/assets/neon-flask-duo.png',
		badge: 'LIMITED RUN',
		rating: 4.9,
		reviews: 57,
		stock: 19,
		sku: 'BD-FLK-COB-01',
		featured: true,
		newArrival: true,
	},
	{
		id: 'shift-kit',
		name: 'The Long Shift Kit',
		category: 'Bundles',
		description: 'Two pocket tins and a field flask. Your next shift, sorted.',
		price: 1999,
		compareAt: 2397,
		image: '/assets/neon-product-display.png',
		badge: 'SAVE 17%',
		rating: 5,
		reviews: 42,
		stock: 12,
		sku: 'BD-KIT-LONG-01',
		featured: true,
	},
	{
		id: 'gum-duo',
		name: 'Shift Gum — Twin Pack',
		category: 'Bundles',
		description: 'A double supply of our pocket-sized original. One for now, one for later.',
		price: 899,
		image: '/assets/golden-hour-tins.png',
		rating: 4.7,
		reviews: 34,
		stock: 29,
		sku: 'BD-GUM-DUO-02',
		newArrival: true,
	},
	{
		id: 'field-flask-duo',
		name: 'Field Flask — Twin Set',
		category: 'Carry',
		description: 'Two colour-popped flasks for the crew, the commute, and everything after.',
		price: 2299,
		image: '/assets/neon-flask-duo.png',
		rating: 4.8,
		reviews: 21,
		stock: 8,
		sku: 'BD-FLK-DUO-02',
	},
	{
		id: 'gum-citrus-case',
		name: 'Citrus Charge — Crew Case',
		category: 'Fuel',
		description: 'Six tins of sharp citrus flavour. Stock the locker, share the good stuff.',
		price: 2499,
		image: '/assets/neon-product-display.png',
		rating: 4.6,
		reviews: 15,
		stock: 0,
		sku: 'BD-GUM-CAS-06',
	},
	{
		id: 'starter-pack',
		name: 'The First Shift Pack',
		category: 'Bundles',
		description: 'A first taste of the Bulldozed lineup, packed and ready to roll.',
		price: 1499,
		image: '/assets/canister-motion.png',
		rating: 4.8,
		reviews: 18,
		stock: 24,
		sku: 'BD-KIT-START-01',
	},
];

export const formatPrice = (value: number) =>
	new Intl.NumberFormat('en-IN', {
		style: 'currency',
		currency: 'INR',
		maximumFractionDigits: 0,
	}).format(value);
