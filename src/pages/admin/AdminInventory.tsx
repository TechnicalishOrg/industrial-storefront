import { Icon } from '../../components/Icons';
import { formatPrice } from '../../data/products';
import type { InventoryMutation } from '../../store/StoreContext';
import { useStore } from '../../store/StoreContext';
import { AdminPageHeading } from './AdminShared';

function describeInventoryMutation(mutation: InventoryMutation) {
	const { before, after } = mutation;
	if (!after) return 'No change details recorded.';
	if (!before) return `Created · ${formatPrice(after.price)} · ${after.stock} units · SKU ${after.sku}`;

	const changes: string[] = [];
	if (before.price !== after.price) changes.push(`Price ${formatPrice(before.price)} → ${formatPrice(after.price)}`);
	if (before.stock !== after.stock) changes.push(`Stock ${before.stock} → ${after.stock}`);
	if (before.name !== after.name) changes.push(`Name “${before.name}” → “${after.name}”`);
	if (before.sku !== after.sku) changes.push(`SKU ${before.sku} → ${after.sku}`);
	if (before.active !== after.active) changes.push(after.active ? 'Reactivated' : 'Archived');
	return changes.length ? changes.join(' · ') : 'Product details updated.';
}

export function AdminInventory() {
	const { inventoryMutations } = useStore();
	return <><AdminPageHeading eyebrow="INVENTORY / CHANGE HISTORY" title="Every change, accounted for." /><section className="admin-panel admin-list-panel"><div className="admin-panel-heading"><div><span>{inventoryMutations.length} RECENT MUTATIONS</span><h2>Product activity</h2></div><span className="admin-data-notice">LATEST 100</span></div><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>WHEN</th><th>PRODUCT</th><th>ACTION</th><th>CHANGE</th><th>CHANGED BY</th></tr></thead><tbody>{inventoryMutations.map((mutation) => <tr key={mutation.id}><td>{new Date(mutation.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td><td><strong>{mutation.productName}</strong><small>{mutation.productId}</small></td><td>{mutation.action.replace('product.', '').toUpperCase()}</td><td>{describeInventoryMutation(mutation)}</td><td><span>{mutation.actor.name}</span>{mutation.actor.email && <small>{mutation.actor.email}</small>}</td></tr>)}</tbody></table>{inventoryMutations.length === 0 && <p className="admin-empty">New product additions, edits, and archives will be recorded here.</p>}</div></section><p className="admin-demo-notice"><Icon name="box" size={16} /> Product deletion archives the listing so prior orders and inventory history remain intact.</p></>;
}
