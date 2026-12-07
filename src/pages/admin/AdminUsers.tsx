import { useState } from 'react';
import { Icon } from '../../components/Icons';
import { formatPrice } from '../../data/products';
import { useStore } from '../../store/StoreContext';
import type { Customer, CustomerDetails, Order } from '../../store/StoreContext';
import { AdminPageHeading, OrderDetailsModal } from './AdminShared';

export function AdminUsers() {
	const { customers, getCustomerDetails, notify } = useStore();
	const [details, setDetails] = useState<CustomerDetails | null>(null);
	const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
	const [loadingId, setLoadingId] = useState<string | null>(null);
	const [loadingMore, setLoadingMore] = useState(false);

	async function viewCustomer(customer: Customer) {
		setLoadingId(customer.id);
		setSelectedOrder(null);
		try {
			setDetails(await getCustomerDetails(customer.id));
		} catch (error) {
			notify(error instanceof Error ? error.message : 'Customer details could not be loaded.');
		} finally {
			setLoadingId(null);
		}
	}

	async function loadMoreOrders() {
		if (!details || loadingMore) return;
		setLoadingMore(true);
		try {
			const nextPage = await getCustomerDetails(details.customer.id, details.page + 1);
			setDetails((current) => current && ({
				...current,
				orders: [...current.orders, ...nextPage.orders],
				page: nextPage.page,
				totalOrders: nextPage.totalOrders,
			}));
		} catch (error) {
			notify(error instanceof Error ? error.message : 'More order history could not be loaded.');
		} finally {
			setLoadingMore(false);
		}
	}

	return <>
		<AdminPageHeading eyebrow="THE CREW / CUSTOMER DIRECTORY" title="Good people." />
		<section className="admin-panel admin-list-panel">
			<div className="admin-panel-heading"><div><span>{customers.length} CUSTOMERS</span><h2>Customer list</h2></div><span className="admin-data-notice">CUSTOMER PROFILES</span></div>
			<div className="admin-table-scroll">
				<table className="admin-table">
					<thead><tr><th>CUSTOMER</th><th>PHONE</th><th>ORDERS</th><th>JOINED</th><th>STATUS</th><th>DETAILS</th></tr></thead>
					<tbody>{customers.map((customer: Customer) => <tr key={customer.id}>
						<td><div className="admin-customer-cell"><span>{customer.name.split(' ').map((part) => part[0]).join('')}</span><div><strong>{customer.name}</strong><small>{customer.email}</small></div></div></td>
						<td>{customer.phone || '—'}</td>
						<td>{customer.orders.toString().padStart(2, '0')}</td>
						<td>{new Date(customer.joined).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
						<td><span className={`order-status-pill ${customer.emailVerified ? 'delivered' : 'pending'}`}>{customer.emailVerified ? 'VERIFIED' : 'UNVERIFIED'}</span></td>
						<td><button className="admin-text-action" type="button" disabled={loadingId === customer.id} onClick={() => void viewCustomer(customer)}>{loadingId === customer.id ? 'LOADING…' : 'VIEW DETAILS'}</button></td>
					</tr>)}</tbody>
				</table>
				{customers.length === 0 && <p className="admin-empty">Customer profiles will appear here.</p>}
			</div>
		</section>
		<p className="admin-demo-notice"><Icon name="users" size={16} /> Customer contact and order details are visible only to authenticated administrators.</p>
		{details && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetails(null); }}>
			<section className="admin-customer-modal" role="dialog" aria-modal="true" aria-labelledby="customer-details-title">
				<div className="admin-modal-heading">
					<div><span>CUSTOMER PROFILE / {details.customer.emailVerified ? 'VERIFIED' : 'UNVERIFIED'}</span><h2 id="customer-details-title">{details.customer.name}</h2></div>
					<button type="button" aria-label="Close customer details" onClick={() => setDetails(null)}><Icon name="close" size={17} /></button>
				</div>
				<div className="admin-customer-details-grid">
					<div><span>EMAIL</span><strong>{details.customer.email}</strong></div>
					<div><span>PHONE</span><strong>{details.customer.phone || 'Not provided'}</strong></div>
					<div><span>ACCOUNT CREATED</span><strong>{new Date(details.customer.joined).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</strong></div>
					<div><span>ACCOUNT ID</span><strong>{details.customer.id}</strong></div>
				</div>
				<div className="admin-customer-history-heading"><div><span>ORDER HISTORY</span><h3>{details.totalOrders} {details.totalOrders === 1 ? 'order' : 'orders'}</h3></div></div>
				{details.orders.length ? <div className="admin-customer-history">{details.orders.map((order) => <article key={order.id}>
					<header><div><strong>{order.number}</strong><small>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · {order.status} · {order.items.reduce((count, item) => count + item.quantity, 0)} items</small></div><strong>{formatPrice(order.total)}</strong></header>
					<button className="admin-text-action" type="button" onClick={() => setSelectedOrder(order)}>VIEW ORDER DETAILS <Icon name="arrow" size={14} /></button>
				</article>)}</div> : <p className="admin-empty">This customer has no orders yet.</p>}
				{details.orders.length < details.totalOrders && <button className="button button-dark admin-customer-load-more" type="button" disabled={loadingMore} onClick={() => void loadMoreOrders()}>{loadingMore ? 'LOADING…' : 'LOAD OLDER ORDERS'}</button>}
			</section>
		</div>}
		{selectedOrder && <OrderDetailsModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />}
	</>;
}
