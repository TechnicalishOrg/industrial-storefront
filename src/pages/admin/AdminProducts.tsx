import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../components/Icons';
import AdminMediaUploadModal from '../../components/AdminMediaUploadModal';
import AdminProductImagePicker from '../../components/AdminProductImagePicker';
import { formatPrice } from '../../data/products';
import type { Product, ProductCategory } from '../../data/products';
import { useStore } from '../../store/StoreContext';
import { AdminPageHeading } from './AdminShared';
import { imageOptions } from './config';

export function AdminProducts() {
	const { products, collections, productImages, refreshProductImages, addProduct, updateProduct, deleteProduct, notify } = useStore();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
	const [editing, setEditing] = useState<Product | null>(null);
	const [query, setQuery] = useState('');
	const [selectedImages, setSelectedImages] = useState<string[]>([imageOptions[0].value]);
	const imageChoices = useMemo(() => {
		const choices = new Map<string, { url: string; label: string }>();
		imageOptions.forEach((option) => choices.set(option.value, { url: option.value, label: option.label }));
		productImages.forEach((image) => choices.set(image.url, { url: image.url, label: image.originalName }));
		selectedImages.forEach((url) => {
			if (!choices.has(url)) choices.set(url, { url, label: url.split('/').pop() || 'Product image' });
		});
		return [...choices.values()];
	}, [productImages, selectedImages]);
	const filtered = products.filter((product) => `${product.name} ${product.sku}`.toLowerCase().includes(query.toLowerCase()));
	useEffect(() => {
		void refreshProductImages().catch((error) => notify(error instanceof Error ? error.message : 'The image library could not be loaded.'));
	}, [refreshProductImages, notify]);
	function openCreate() { setEditing(null); setSelectedImages([imageOptions[0].value]); setDialogOpen(true); }
	function openEdit(product: Product) { setEditing(product); setSelectedImages(product.images?.length ? product.images : [product.image]); setDialogOpen(true); }
	function addProductImage(url: string) {
		if (selectedImages.includes(url)) return;
		if (selectedImages.length >= 10) {
			notify('A product can have up to 10 images.');
			return;
		}
		setSelectedImages((current) => [...current, url]);
	}
	function moveProductImage(url: string, direction: -1 | 1) {
		setSelectedImages((current) => {
			const index = current.indexOf(url);
			const nextIndex = index + direction;
			if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
			const reordered = [...current];
			[reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
			return reordered;
		});
	}
	async function saveProduct(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const name = String(data.get('name'));
		const current = editing;
		const product: Product = {
			id: current?.id ?? `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
			name,
			category: String(data.get('category')) as ProductCategory,
			description: String(data.get('description')),
			price: Number(data.get('price')),
			image: selectedImages[0],
			images: selectedImages,
			rating: current?.rating ?? 5,
			reviews: current?.reviews ?? 0,
			stock: Number(data.get('stock')),
			sku: String(data.get('sku')).toUpperCase(),
			featured: current?.featured ?? false,
			badge: String(data.get('badge')) || undefined,
		};
		try {
			if (current) await updateProduct(product);
			else await addProduct(product);
			setDialogOpen(false);
			notify(current ? 'Product details updated.' : 'Product added to the kit.');
		} catch (error) {
			notify(error instanceof Error ? error.message : 'Product could not be saved.');
		}
	}
	return <>
		<AdminPageHeading
			eyebrow={`THE LINEUP / ${products.length} PRODUCTS`}
			title="The product bench."
			action={<button className="admin-primary-button" type="button" onClick={openCreate}><Icon name="plus" size={16} /> ADD PRODUCT</button>}
		/>
		<section className="admin-panel admin-list-panel">
			<div className="admin-list-toolbar">
				<label className="admin-search"><Icon name="search" size={17} /><input placeholder="Find a product or SKU" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
				<span>{filtered.length} PRODUCTS</span>
			</div>
			<div className="admin-table-scroll">
				<table className="admin-table">
					<thead><tr><th>PRODUCT</th><th>SKU</th><th>COLLECTION</th><th>PRICE</th><th>STOCK</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
					<tbody>{filtered.map((product) => <tr key={product.id}>
						<td><div className="admin-product-cell"><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.description}</small></span></div></td>
						<td>{product.sku}</td><td>{product.category}</td><td><strong>{formatPrice(product.price)}</strong></td><td>{product.stock}</td>
						<td><span className={`order-status-pill ${product.active === false ? 'cancelled' : product.stock ? 'delivered' : 'cancelled'}`}>{product.active === false ? 'ARCHIVED' : product.stock ? 'ACTIVE' : 'OUT OF STOCK'}</span></td>
						<td><div className="admin-row-actions">
							<button type="button" title={`Edit ${product.name}`} onClick={() => openEdit(product)}><Icon name="eye" size={16} /></button>
							{product.active !== false && <button type="button" title={`Archive ${product.name}`} onClick={async () => { try { await deleteProduct(product.id); notify('Product archived.'); } catch (error) { notify(error instanceof Error ? error.message : 'Product could not be archived.'); } }}><Icon name="trash" size={16} /></button>}
						</div></td>
					</tr>)}</tbody>
				</table>
				{filtered.length === 0 && <p className="admin-empty">No products match that search.</p>}
			</div>
		</section>
		{dialogOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
			<form className="admin-product-modal" onSubmit={saveProduct}>
				<div className="admin-modal-heading">
					<div><span>{editing ? 'PRODUCT / EDIT' : 'PRODUCT / NEW OBJECT'}</span><h2>{editing ? 'Edit the details.' : 'Add to the lineup.'}</h2></div>
					<button type="button" aria-label="Close dialog" onClick={() => setDialogOpen(false)}><Icon name="close" size={19} /></button>
				</div>
				<label>PRODUCT NAME<input name="name" defaultValue={editing?.name} required /></label>
				<div className="admin-modal-grid">
					<label>SKU<input name="sku" defaultValue={editing?.sku ?? 'BD-NEW-001'} required /></label>
					<label>COLLECTION<select name="category" defaultValue={editing?.category ?? collections.find((collection) => collection.name === 'Fuel')?.name ?? collections[0]?.name ?? ''}>{collections.map((collection) => <option key={collection.id} value={collection.name}>{collection.name}</option>)}</select></label>
					<label>PRICE (₹)<input name="price" type="number" min="1" defaultValue={editing?.price ?? 499} required /></label>
					<label>STOCK<input name="stock" type="number" min="0" defaultValue={editing?.stock ?? 12} required /></label>
				</div>
				<label>SHORT DESCRIPTION<textarea name="description" rows={3} defaultValue={editing?.description} required /></label>
				<AdminProductImagePicker
					selectedImages={selectedImages}
					choices={imageChoices}
					onAdd={addProductImage}
					onRemove={(url) => setSelectedImages((current) => current.filter((image) => image !== url))}
					onMove={moveProductImage}
					onUpload={() => setUploadDialogOpen(true)}
				/>
				<label>BADGE<input name="badge" defaultValue={editing?.badge ?? ''} placeholder="e.g. NEW" /></label>
				<div className="admin-modal-actions">
					<button className="button button-outline" type="button" onClick={() => setDialogOpen(false)}>CANCEL</button>
					<button className="button button-dark" type="submit">{editing ? 'SAVE CHANGES' : 'ADD PRODUCT'} <Icon name="arrow" size={16} /></button>
				</div>
			</form>
		</div>}
		{uploadDialogOpen && <AdminMediaUploadModal onClose={() => setUploadDialogOpen(false)} onUploaded={(image) => { addProductImage(image.url); notify('Image added to the product gallery.'); }} />}
	</>;
}
