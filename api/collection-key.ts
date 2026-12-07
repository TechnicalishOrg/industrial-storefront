export const defaultCollectionNames = ['Fuel', 'Carry', 'Bundles'] as const;

export function collectionKey(name: string) {
	return name.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}
