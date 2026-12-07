import { useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../components/Icons';
import { useStore } from '../../store/StoreContext';
import { AdminPageHeading } from './AdminShared';

export function AdminCategories() {
	const { collections, createCollection, deleteCollection, notify } = useStore();
	const [newCategory, setNewCategory] = useState('');
	const [saving, setSaving] = useState(false);
	const [deletingId, setDeletingId] = useState<string | null>(null);
	async function addCategory(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const value = newCategory.trim();
		if (!value) return;
		setSaving(true);
		try {
			await createCollection(value);
			setNewCategory('');
			notify('Collection saved.');
		} catch (error) {
			notify(error instanceof Error ? error.message : 'Collection could not be saved.');
		} finally {
			setSaving(false);
		}
	}
	async function removeCategory(id: string, name: string) {
		setDeletingId(id);
		try {
			await deleteCollection(id);
			notify(`${name} collection deleted.`);
		} catch (error) {
			notify(error instanceof Error ? error.message : 'Collection could not be deleted.');
		} finally {
			setDeletingId(null);
		}
	}
	return <><AdminPageHeading eyebrow="ORGANISE THE KIT" title="Collections." /><div className="admin-categories-layout"><section className="admin-panel admin-list-panel"><div className="admin-panel-heading"><div><span>COLLECTIONS / {collections.length.toString().padStart(2, '0')}</span><h2>Where it all lives</h2></div></div>{collections.map((collection, index) => <div className="admin-category-row" key={collection.id}><span className="admin-category-index">{String(index + 1).padStart(2, '0')}</span><div><strong>{collection.name}</strong><small>{collection.productCount} products in collection</small></div><span className="category-active-badge">ACTIVE</span><button type="button" title={collection.productCount ? 'Move products out of this collection before deleting it' : `Delete ${collection.name}`} aria-label={`Delete ${collection.name}`} disabled={collection.productCount > 0 || deletingId === collection.id} onClick={() => void removeCategory(collection.id, collection.name)}><Icon name="trash" size={16} /></button></div>)}{collections.length === 0 && <p className="admin-empty">No collections yet. Add one to organize products.</p>}<p className="admin-collection-note">Move products to another collection before deleting a collection that contains products.</p></section><form className="admin-panel admin-add-category" onSubmit={addCategory}><span>NEW COLLECTION</span><h2>Give it a home.</h2><p>Create a collection for the lineup. It will be available when adding or editing products.</p><label htmlFor="category-name">COLLECTION NAME</label><input id="category-name" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} maxLength={60} placeholder="e.g. Essentials" required disabled={saving} /><button className="button button-dark" type="submit" disabled={saving}>{saving ? 'SAVING…' : 'ADD COLLECTION'} {!saving && <Icon name="arrow" size={16} />}</button><small>Collections are stored with your catalog and shown to shoppers.</small></form></div></>;
}
