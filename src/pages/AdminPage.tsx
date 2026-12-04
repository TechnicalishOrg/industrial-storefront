import { useMemo, useState } from 'react';
import type { CSSProperties, FormEvent, ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { formatPrice } from '../data/products';
import type { Product, ProductCategory } from '../data/products';
import { useStore } from '../store/StoreContext';
import type { Customer, Order } from '../store/StoreContext';
import { AuthPage, NotFoundPage } from './ShopPages';

const imageOptions = [
	{ label: 'Shift gum tins', value: '/assets/neon-tin-duo.png' },
	{ label: 'Canister in motion', value: '/assets/canister-motion.png' },
	{ label: 'Field flask', value: '/assets/neon-flask-duo.png' },
	{ label: 'Product display', value: '/assets/neon-product-display.png' },
];

type AdminSection = 'dashboard' | 'products' | 'orders' | 'users' | 'categories' | 'invoices';

const navItems: Array<{ id: AdminSection; label: string; icon: 'chart' | 'box' | 'truck' | 'users' | 'tag' | 'download' }> = [
	{ id: 'dashboard', label: 'Overview', icon: 'chart' },
	{ id: 'products', label: 'Products', icon: 'box' },
	{ id: 'orders', label: 'Orders', icon: 'truck' },
	{ id: 'users', label: 'Customers', icon: 'users' },
	{ id: 'categories', label: 'Collections', icon: 'tag' },
	{ id: 'invoices', label: 'Invoices', icon: 'download' },
];

export default function AdminApp() {
	const { user, loading, apiError } = useStore();
	const location = useLocation();
	if (location.pathname === '/admin/login') return <AuthPage mode="admin" />;
	if (loading) return <main className="admin-login-loading" role="status">Checking your administrator session…</main>;
	if (apiError && !user) return <main className="admin-login-loading" role="alert">{apiError}</main>;
	if (user?.role !== 'admin') return <Navigate to="/admin/login" replace />;
	return <AdminDashboard />;
}

function AdminDashboard() {
	const { pathname } = useLocation();
	const section = (pathname.split('/')[2] || 'dashboard') as AdminSection;
	if (!navItems.some((item) => item.id === section)) return <NotFoundPage />;
	return <div className="admin-shell">
		<aside className="admin-sidebar">
			<Link className="admin-brand" to="/admin/dashboard"><span className="brand-mark">B<span>D</span></span><span>BULLDOZED<small>SUPPLY CO. / ADMIN</small></span></Link>
			<div className="admin-side-label">WORKSPACE</div>
			<nav aria-label="Admin navigation">{navItems.map((item) => <Link key={item.id} className={`admin-nav-link ${section === item.id ? 'active' : ''}`} to={`/admin/${item.id}`}><Icon name={item.icon} size={18} /><span>{item.label}</span>{item.id === 'orders' && <span className="admin-nav-count">03</span>}</Link>)}</nav>
			<div className="admin-sidebar-bottom"><span className="admin-online-dot" /><span>DEMO ENVIRONMENT<br /><small>LOCAL DATA ONLY</small></span></div>
		</aside>
		<div className="admin-workspace">
			<header className="admin-topbar"><div className="admin-breadcrumb">BULLDOZED <span>/</span> {section.toUpperCase()}</div><div className="admin-topbar-actions"><span className="admin-avatar">SA</span><span>Store Admin</span><Link to="/" aria-label="Back to store"><Icon name="eye" size={18} /></Link></div></header>
			<main className="admin-content">
				{section === 'dashboard' && <AdminOverview />}
				{section === 'products' && <AdminProducts />}
				{section === 'orders' && <AdminOrders />}
				{section === 'users' && <AdminUsers />}
				{section === 'categories' && <AdminCategories />}
				{section === 'invoices' && <AdminInvoices />}
			</main>
		</div>
	</div>;
}

function AdminPageHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
	return <div className="admin-page-heading"><div><p>{eyebrow}</p><h1>{title}</h1></div>{action}</div>;
}

function AdminOverview() {
	const { products, orders, customers, adminOverview } = useStore();
	const stats = [
		{ label: 'Gross revenue', value: formatPrice(adminOverview?.revenue ?? 0), delta: 'ALL ORDERS', icon: 'chart' as const },
		{ label: 'Orders', value: String(adminOverview?.orders ?? orders.length), delta: 'ALL TIME', icon: 'box' as const },
		{ label: 'Customers', value: String(adminOverview?.customers ?? customers.length), delta: 'VERIFIED ACCOUNTS', icon: 'users' as const },
		{ label: 'Live products', value: String(adminOverview?.products ?? products.filter((product) => product.active !== false).length), delta: 'IN THE KIT', icon: 'tag' as const },
	];
	const bars = [40, 62, 48, 77, 55, 88, 63, 72, 50, 93, 68, 84];
	return <><AdminPageHeading eyebrow="STORE OPERATIONS / LIVE DATA" title="Good morning, team." action={<button className="admin-export-button" type="button" onClick={() => window.print()}><Icon name="download" size={15} /> EXPORT OVERVIEW</button>} /><div className="admin-stats-grid">{stats.map((stat) => <article className="admin-stat-card" key={stat.label}><div className="admin-stat-top"><span>{stat.label}</span><Icon name={stat.icon} size={17} /></div><strong>{stat.value}</strong><span className="admin-stat-delta">{stat.delta}</span></article>)}</div><div className="admin-dashboard-grid"><section className="admin-panel admin-revenue-panel"><div className="admin-panel-heading"><div><span>THE BIG PICTURE</span><h2>Revenue overview</h2></div><span className="admin-data-notice">ALL TIME</span></div><div className="revenue-chart"><div className="chart-y-labels"><span>₹40k</span><span>₹30k</span><span>₹20k</span><span>₹10k</span><span>₹0</span></div><div className="chart-bars">{bars.map((height, index) => <div className={`chart-bar ${index === 9 ? 'highlight' : ''}`} style={{ '--bar-height': `${height}%` } as CSSProperties} key={`${height}-${index}`}><span /></div>)}</div></div><div className="chart-x-labels"><span>01 NOV</span><span>08 NOV</span><span>15 NOV</span><span>22 NOV</span><span>30 NOV</span></div></section><section className="admin-panel admin-channel-panel"><div className="admin-panel-heading"><div><span>THE BREAKDOWN</span><h2>Orders by status</h2></div><Icon name="grid" size={18} /></div><div className="status-breakdown"><div><span className="status-chip status-chip--delivered">DELIVERED</span><div className="status-track"><span style={{ width: `${adminOverview?.statuses.Delivered ? Math.round((adminOverview.statuses.Delivered / Math.max(adminOverview.orders, 1)) * 100) : 0}%` }} /></div><strong>{adminOverview?.statuses.Delivered ?? 0}</strong></div><div><span className="status-chip status-chip--processing">PROCESSING</span><div className="status-track"><span style={{ width: `${adminOverview?.statuses.Processing ? Math.round((adminOverview.statuses.Processing / Math.max(adminOverview.orders, 1)) * 100) : 0}%` }} /></div><strong>{adminOverview?.statuses.Processing ?? 0}</strong></div><div><span className="status-chip status-chip--pending">CONFIRMED</span><div className="status-track"><span style={{ width: `${adminOverview?.statuses.Confirmed ? Math.round((adminOverview.statuses.Confirmed / Math.max(adminOverview.orders, 1)) * 100) : 0}%` }} /></div><strong>{adminOverview?.statuses.Confirmed ?? 0}</strong></div></div><div className="admin-panel-foot"><span>{adminOverview?.orders ?? 0} TOTAL ORDERS</span><Link to="/admin/orders">VIEW ORDERS ↗</Link></div></section></div><section className="admin-panel admin-table-panel"><div className="admin-panel-heading"><div><span>THE LATEST</span><h2>Recent orders</h2></div><Link to="/admin/orders" className="admin-view-all">VIEW ALL <Icon name="arrow" size={15} /></Link></div>{orders.length ? <OrderTable orders={orders.slice(0, 5)} compact /> : <p className="admin-empty">New orders will appear here after checkout.</p>}</section><div className="admin-dashboard-bottom"><section className="admin-panel admin-low-stock"><div className="admin-panel-heading"><div><span>KEEP AN EYE ON</span><h2>Stock watch</h2></div><Icon name="box" size={18} /></div>{products.filter((product) => product.stock < 20 && product.active !== false).slice(0, 4).map((product) => <div className="stock-row" key={product.id}><img src={product.image} alt="" /><span>{product.name}</span><strong className={product.stock === 0 ? 'stock-zero' : ''}>{product.stock === 0 ? 'OUT' : `${product.stock} LEFT`}</strong></div>)}</section><section className="admin-promo-card"><span>THE BULLDOZED STANDARD</span><strong>Good gear<br />keeps moving.</strong><p>Product, orders, and the details in between. All here, in one place.</p><Link to="/admin/products">MANAGE THE KIT ↗</Link></section></div></>;
}

function OrderTable({ orders, compact = false }: { orders: Order[]; compact?: boolean }) {
	return <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>TOTAL</th><th>STATUS</th>{!compact && <th>PAYMENT</th>}</tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><strong>{order.number}</strong></td><td><span>{order.customer.name}</span><small>{order.customer.email}</small></td><td>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td><strong>{formatPrice(order.total)}</strong></td><td><span className={`order-status-pill ${order.status.toLowerCase()}`}>{order.status}</span></td>{!compact && <td><span className="payment-status-pill">{order.paymentStatus}</span></td>}</tr>)}</tbody></table></div>;
}

function AdminProducts() {
	const { products, addProduct, updateProduct, deleteProduct, notify } = useStore();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<Product | null>(null);
	const [query, setQuery] = useState('');
	const filtered = products.filter((product) => `${product.name} ${product.sku}`.toLowerCase().includes(query.toLowerCase()));
	function openCreate() { setEditing(null); setDialogOpen(true); }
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
			image: String(data.get('image')),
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
	return <><AdminPageHeading eyebrow={`THE LINEUP / ${products.length} PRODUCTS`} title="The product bench." action={<button className="admin-primary-button" type="button" onClick={openCreate}><Icon name="plus" size={16} /> ADD PRODUCT</button>} /><section className="admin-panel admin-list-panel"><div className="admin-list-toolbar"><label className="admin-search"><Icon name="search" size={17} /><input placeholder="Find a product or SKU" value={query} onChange={(event) => setQuery(event.target.value)} /></label><span>{filtered.length} PRODUCTS</span></div><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>PRODUCT</th><th>SKU</th><th>COLLECTION</th><th>PRICE</th><th>STOCK</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map((product) => <tr key={product.id}><td><div className="admin-product-cell"><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.description}</small></span></div></td><td>{product.sku}</td><td>{product.category}</td><td><strong>{formatPrice(product.price)}</strong></td><td>{product.stock}</td><td><span className={`order-status-pill ${product.active === false ? 'cancelled' : product.stock ? 'delivered' : 'cancelled'}`}>{product.active === false ? 'ARCHIVED' : product.stock ? 'ACTIVE' : 'OUT OF STOCK'}</span></td><td><div className="admin-row-actions"><button type="button" title={`Edit ${product.name}`} onClick={() => { setEditing(product); setDialogOpen(true); }}><Icon name="eye" size={16} /></button>{product.active !== false && <button type="button" title={`Archive ${product.name}`} onClick={async () => { try { await deleteProduct(product.id); notify('Product archived.'); } catch (error) { notify(error instanceof Error ? error.message : 'Product could not be archived.'); } }}><Icon name="trash" size={16} /></button>}</div></td></tr>)}</tbody></table>{filtered.length === 0 && <p className="admin-empty">No products match that search.</p>}</div></section>{dialogOpen && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}><form className="admin-product-modal" onSubmit={saveProduct}><div className="admin-modal-heading"><div><span>{editing ? 'PRODUCT / EDIT' : 'PRODUCT / NEW OBJECT'}</span><h2>{editing ? 'Edit the details.' : 'Add to the lineup.'}</h2></div><button type="button" aria-label="Close dialog" onClick={() => setDialogOpen(false)}><Icon name="close" size={19} /></button></div><label>PRODUCT NAME<input name="name" defaultValue={editing?.name} required /></label><div className="admin-modal-grid"><label>SKU<input name="sku" defaultValue={editing?.sku ?? 'BD-NEW-001'} required /></label><label>COLLECTION<select name="category" defaultValue={editing?.category ?? 'Fuel'}><option>Fuel</option><option>Carry</option><option>Bundles</option></select></label><label>PRICE (₹)<input name="price" type="number" min="1" defaultValue={editing?.price ?? 499} required /></label><label>STOCK<input name="stock" type="number" min="0" defaultValue={editing?.stock ?? 12} required /></label></div><label>SHORT DESCRIPTION<textarea name="description" rows={3} defaultValue={editing?.description} required /></label><div className="admin-modal-grid"><label>PRODUCT IMAGE<select name="image" defaultValue={editing?.image ?? imageOptions[0].value}>{imageOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label><label>BADGE<input name="badge" defaultValue={editing?.badge ?? ''} placeholder="e.g. NEW" /></label></div><div className="admin-modal-actions"><button className="button button-outline" type="button" onClick={() => setDialogOpen(false)}>CANCEL</button><button className="button button-dark" type="submit">{editing ? 'SAVE CHANGES' : 'ADD PRODUCT'} <Icon name="arrow" size={16} /></button></div></form></div>}</>;
}

function AdminOrders() {
	const { orders, updateOrderStatus, notify } = useStore();
	const [query, setQuery] = useState('');
	const [statusFilter, setStatusFilter] = useState('all');
		const allOrders = useMemo(() => orders.filter((order) =>
		`${order.number} ${order.customer.name} ${order.customer.email}`.toLowerCase().includes(query.toLowerCase())
		&& (statusFilter === 'all' || order.status === statusFilter)), [orders, query, statusFilter]);
		async function changeStatus(orderId: string, status: string) {
			try {
				await updateOrderStatus(orderId, status);
				notify('Order status updated.');
			} catch (error) {
				notify(error instanceof Error ? error.message : 'Order status could not be updated.');
			}
		}
		return <><AdminPageHeading eyebrow="CUSTOMER ACTIVITY / ORDER DESK" title="Orders on the move." action={<label className="admin-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders" /></label>} /><section className="admin-panel admin-table-panel"><div className="admin-panel-heading"><div><span>{allOrders.length} ORDERS</span><h2>All orders</h2></div><select className="admin-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by order status"><option value="all">All statuses</option><option>Pending</option><option>Confirmed</option><option>Processing</option><option>Shipped</option><option>Delivered</option><option>Cancelled</option></select></div>{allOrders.length ? <OrderTable orders={allOrders} /> : <p className="admin-empty">No orders match those filters.</p>}{orders.map((order) => <div className="admin-status-editor" key={order.id}><span>UPDATE {order.number}</span><select value={order.status} onChange={(event) => { void changeStatus(order.id, event.target.value); }} aria-label={`Update status for ${order.number}`}><option>Confirmed</option><option>Processing</option><option>Shipped</option><option>Delivered</option><option>Cancelled</option></select></div>)}</section></>;
}

function AdminUsers() {
		const { customers } = useStore();
		return <><AdminPageHeading eyebrow="THE CREW / CUSTOMER DIRECTORY" title="Good people." /><section className="admin-panel admin-list-panel"><div className="admin-panel-heading"><div><span>{customers.length} CUSTOMERS</span><h2>Customer list</h2></div><span className="admin-data-notice">VERIFIED ACCOUNTS</span></div><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>CUSTOMER</th><th>ORDERS</th><th>JOINED</th><th>STATUS</th></tr></thead><tbody>{customers.map((customer: Customer) => <tr key={customer.id}><td><div className="admin-customer-cell"><span>{customer.name.split(' ').map((part) => part[0]).join('')}</span><div><strong>{customer.name}</strong><small>{customer.email}</small></div></div></td><td>{customer.orders.toString().padStart(2, '0')}</td><td>{new Date(customer.joined).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td><span className="order-status-pill delivered">ACTIVE</span></td></tr>)}</tbody></table>{customers.length === 0 && <p className="admin-empty">Verified customers will appear here.</p>}</div></section><p className="admin-demo-notice"><Icon name="users" size={16} /> Customer contact details are visible only to authenticated administrators.</p></>;
}

function AdminCategories() {
	const [categories, setCategories] = useState(['Fuel', 'Carry', 'Bundles']);
	const [newCategory, setNewCategory] = useState('');
	const { products, notify } = useStore();
	function addCategory(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const value = newCategory.trim();
		if (!value || categories.some((category) => category.toLowerCase() === value.toLowerCase())) return;
		setCategories((current) => [...current, value]);
		setNewCategory('');
		notify('Collection added.');
	}
	return <><AdminPageHeading eyebrow="ORGANISE THE KIT" title="Collections." /><div className="admin-categories-layout"><section className="admin-panel admin-list-panel"><div className="admin-panel-heading"><div><span>COLLECTIONS / {categories.length.toString().padStart(2, '0')}</span><h2>Where it all lives</h2></div></div>{categories.map((category, index) => <div className="admin-category-row" key={category}><span className="admin-category-index">{String(index + 1).padStart(2, '0')}</span><div><strong>{category}</strong><small>{products.filter((product) => product.category.toLowerCase() === category.toLowerCase()).length} products in collection</small></div><span className="category-active-badge">ACTIVE</span><button type="button" aria-label={`Remove ${category}`} onClick={() => { setCategories((current) => current.filter((item) => item !== category)); notify('Collection removed from this session.'); }}><Icon name="trash" size={16} /></button></div>)}</section><form className="admin-panel admin-add-category" onSubmit={addCategory}><span>NEW COLLECTION</span><h2>Give it a home.</h2><p>Create a new collection for the lineup.</p><label htmlFor="category-name">COLLECTION NAME</label><input id="category-name" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="e.g. Essentials" required /><button className="button button-dark" type="submit">ADD COLLECTION <Icon name="arrow" size={16} /></button><small>Category changes are local to this demo session.</small></form></div></>;
}

function AdminInvoices() {
	const { orders } = useStore();
	return <><AdminPageHeading eyebrow="PAPERWORK / THE GOOD KIND" title="Invoices." /><section className="admin-panel admin-table-panel"><div className="admin-panel-heading"><div><span>GENERATED FROM DEMO ORDERS</span><h2>Invoice register</h2></div><span className="admin-data-notice">PRINT / SAVE AS PDF</span></div><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>INVOICE</th><th>ORDER</th><th>CUSTOMER</th><th>ISSUED</th><th>AMOUNT</th><th>DOCUMENT</th></tr></thead><tbody>{orders.length ? orders.map((order) => <tr key={order.id}><td><strong>INV-{order.number.slice(-5)}</strong></td><td>{order.number}</td><td>{order.customer.name}</td><td>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td><strong>{formatPrice(order.total)}</strong></td><td><Link className="admin-invoice-link" to={`/orders/${order.id}/invoice`}>VIEW / PRINT ↗</Link></td></tr>) : <tr><td colSpan={6} className="admin-empty-cell">New invoices will show up here after a demo checkout.</td></tr>}</tbody></table></div></section><p className="admin-demo-notice"><Icon name="download" size={16} /> Open any invoice and use your browser’s print dialog to save it as a PDF.</p></>;
}
