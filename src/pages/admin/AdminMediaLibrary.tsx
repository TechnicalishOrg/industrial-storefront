import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../components/Icons';
import AdminMediaUploadModal from '../../components/AdminMediaUploadModal';
import { useStore } from '../../store/StoreContext';
import { AdminPageHeading } from './AdminShared';
import { catalogImageUploadDate, imageOptions } from './config';

type CatalogImage = { url: string; label: string; mimeType: string; size: number | null; products: string[] };

type MediaImage = {
	id: string;
	url: string;
	name: string;
	type: 'catalog' | 'uploaded';
	mimeType: string;
	sizeKB: number | null;
	createdAt: string | undefined;
	productCount: number;
	deletable: boolean;
};

function catalogImageMimeType(url: string) {
	const extension = url.split('.').pop()?.toLowerCase();
	const mimeTypes: Record<string, string> = {
		gif: 'image/gif',
		jpeg: 'image/jpeg',
		jpg: 'image/jpeg',
		png: 'image/png',
		webp: 'image/webp',
	};
	return mimeTypes[extension ?? ''] ?? 'image/unknown';
}

function formatImageUploadDate(createdAt: string | undefined) {
	if (!createdAt) return 'UPLOAD DATE UNAVAILABLE';
	const date = new Date(createdAt);
	return Number.isNaN(date.getTime())
		? 'UPLOAD DATE UNAVAILABLE'
		: `UPLOADED · ${date.toLocaleDateString('en-IN', { dateStyle: 'medium' })}`;
}

export function AdminMediaLibrary() {
	const { products, productImages, refreshProductImages, deleteProductImage, notify } = useStore();
	const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
	const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
	const [searchQuery, setSearchQuery] = useState('');
	const [sortOption, setSortOption] = useState<'name-asc' | 'name-desc' | 'date-asc' | 'date-desc' | 'usage-asc' | 'usage-desc' | 'size-asc' | 'size-desc'>('date-desc');

	const catalogImages = useMemo(() => {
		const images = new Map<string, CatalogImage>(imageOptions.map(({ label, value, mimeType, size }) => [
			value, { url: value, label, mimeType, size, products: [] },
		]));
		for (const product of products) {
			for (const url of new Set(product.images?.length ? product.images : [product.image])) {
				if (!url.startsWith('/assets/')) continue;
				const image = images.get(url) ?? {
					url,
					label: product.name,
					mimeType: catalogImageMimeType(url),
					size: null,
					products: [],
				};
				image.products.push(product.name);
				images.set(url, image);
			}
		}
		return [...images.values()];
	}, [products]);

	const allMedia = useMemo(() => {
		const combined: MediaImage[] = [
			...catalogImages.map((image) => ({
				id: image.url,
				url: image.url,
				name: image.label,
				type: 'catalog' as const,
				mimeType: image.mimeType,
				sizeKB: image.size === null ? null : image.size / 1024,
				createdAt: undefined,
				productCount: image.products.length,
				deletable: false,
			})),
			...productImages.map((image) => ({
				id: image.id,
				url: image.url,
				name: image.originalName,
				type: 'uploaded' as const,
				mimeType: image.mimeType,
				sizeKB: image.size / 1024,
				createdAt: image.createdAt,
				productCount: image.productCount,
				deletable: true,
			})),
		];

		const term = searchQuery.trim().toLowerCase();
		let filtered = term
			? combined.filter((image) => image.name.toLowerCase().includes(term) || image.url.toLowerCase().includes(term))
			: combined;

		switch (sortOption) {
			case 'name-asc':
				filtered.sort((a, b) => a.name.localeCompare(b.name));
				break;
			case 'name-desc':
				filtered.sort((a, b) => b.name.localeCompare(a.name));
				break;
			case 'date-asc':
				filtered.sort((a, b) => {
					const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
					const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
					return aDate - bDate;
				});
				break;
			case 'date-desc':
				filtered.sort((a, b) => {
					const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
					const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
					return bDate - aDate;
				});
				break;
			case 'usage-asc':
				filtered.sort((a, b) => a.productCount - b.productCount);
				break;
			case 'usage-desc':
				filtered.sort((a, b) => b.productCount - a.productCount);
				break;
			case 'size-asc':
				filtered.sort((a, b) => {
					const aSize = a.sizeKB ?? 0;
					const bSize = b.sizeKB ?? 0;
					return aSize - bSize;
				});
				break;
			case 'size-desc':
				filtered.sort((a, b) => {
					const aSize = a.sizeKB ?? 0;
					const bSize = b.sizeKB ?? 0;
					return bSize - aSize;
				});
				break;
		}

		return filtered;
	}, [catalogImages, productImages, searchQuery, sortOption]);

	useEffect(() => {
		void refreshProductImages().catch((error) => notify(error instanceof Error ? error.message : 'The media library could not be loaded.'));
	}, [refreshProductImages, notify]);

	async function removeImage(imageId: string, imageName: string) {
		if (!window.confirm(`Delete "${imageName}" from the media library? This cannot be undone.`)) return;
		setDeletingImageId(imageId);
		try {
			await deleteProductImage(imageId);
			notify('Image deleted.');
		} catch (error) {
			notify(error instanceof Error ? error.message : 'The image could not be deleted.');
			void refreshProductImages().catch((refreshError) => notify(refreshError instanceof Error ? refreshError.message : 'The media library could not be refreshed.'));
		} finally {
			setDeletingImageId(null);
		}
	}

	return <>
		<AdminPageHeading eyebrow="STORE ASSETS / UPLOADS" title="Media library." action={<button className="admin-primary-button" type="button" onClick={() => setUploadDialogOpen(true)}><Icon name="upload" size={16} /> UPLOAD IMAGE</button>} />
		<section className="admin-panel admin-media-panel">
			<div className="admin-panel-heading"><div><span>{allMedia.length} AVAILABLE IMAGES</span><h2>All media</h2></div><span className="admin-data-notice">{catalogImages.length} CATALOG · {productImages.length} UPLOADED</span></div>
			<div className="admin-media-toolbar">
				<label className="admin-media-search"><Icon name="search" size={16} /><input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search image name or URL" /></label>
				<select className="admin-select admin-media-sort" value={sortOption} onChange={(event) => setSortOption(event.target.value as any)} aria-label="Sort media by">
					<option value="date-desc">NEWEST FIRST</option>
					<option value="date-asc">OLDEST FIRST</option>
					<option value="name-asc">NAME A→Z</option>
					<option value="name-desc">NAME Z→A</option>
					<option value="usage-desc">MOST USED</option>
					<option value="usage-asc">LEAST USED</option>
					<option value="size-desc">LARGEST FIRST</option>
					<option value="size-asc">SMALLEST FIRST</option>
				</select>
			</div>
			{allMedia.length ? <div className="admin-media-grid">
				{allMedia.map((image) => <article className="admin-media-card" key={image.id}>
					<div className="admin-media-preview"><img src={image.url} alt={image.name} loading="lazy" /></div>
					<div className="admin-media-details"><strong title={image.name}>{image.name}</strong><small>{image.mimeType.replace('image/', '').toUpperCase()} · {image.sizeKB === null ? 'CATALOG ASSET' : `${image.sizeKB.toFixed(0)} KB`}</small><small>{image.type === 'catalog' ? `UPLOADED · ${catalogImageUploadDate}` : formatImageUploadDate(image.createdAt)}</small><small title={image.productCount > 0 ? `Used on ${image.productCount} product${image.productCount === 1 ? '' : 's'}` : 'Not assigned to any product'}>{image.productCount ? `IN USE · ${image.productCount}` : image.type === 'catalog' ? 'BUILT-IN' : 'UNUSED'}</small></div>
					<div className="admin-media-actions"><span className={image.productCount ? 'is-in-use' : ''}>{image.productCount ? `IN USE · ${image.productCount}` : image.type === 'catalog' ? 'BUILT-IN' : 'UNUSED'}</span>{image.deletable && <button type="button" aria-label={`Delete ${image.name}`} title={image.productCount ? 'Change the image on assigned products before deleting' : 'Delete image'} disabled={image.productCount > 0 || deletingImageId === image.id} onClick={() => void removeImage(image.id, image.name)}><Icon name="trash" size={16} /></button>}</div>
				</article>)}
			</div> : <p className="admin-empty">No images match your search. Try a different keyword or clear the filter.</p>}
		</section>
		<p className="admin-demo-notice"><Icon name="grid" size={16} /> Images assigned to products are protected from deletion. Change those products to another image first.</p>
		{uploadDialogOpen && <AdminMediaUploadModal onClose={() => setUploadDialogOpen(false)} onUploaded={() => notify('Image added to the media library.')} />}
	</>;
}
