import type { ReactNode } from 'react';
import { Icon } from '../../components/Icons';
import { formatPrice } from '../../data/products';
import type { Order } from '../../store/StoreContext';
import { orderStatuses } from './config';

export function AdminPageHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
	return <div className="admin-page-heading"><div><p>{eyebrow}</p><h1>{title}</h1></div>{action}</div>;
}

export function OrderTable({
	orders,
	compact = false,
	onViewOrder,
	selectedOrderIds,
	onToggleOrder,
	onToggleAllOrders,
	onChangeStatus,
	updatingOrderIds,
}: {
	orders: Order[];
	compact?: boolean;
	onViewOrder?: (order: Order) => void;
	selectedOrderIds?: Set<string>;
	onToggleOrder?: (orderId: string) => void;
	onToggleAllOrders?: () => void;
	onChangeStatus?: (orderId: string, status: string) => void;
	updatingOrderIds?: Set<string>;
}) {
	const selectable = Boolean(onToggleOrder && onToggleAllOrders);
	const allSelected = selectable && orders.length > 0 && orders.every((order) => selectedOrderIds?.has(order.id));
	return <div className="admin-table-scroll"><table className="admin-table"><thead><tr>{selectable && <th><input type="checkbox" checked={allSelected} onChange={onToggleAllOrders} aria-label="Select all visible orders" /></th>}<th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>TOTAL</th><th>STATUS</th>{!compact && <><th>PAYMENT</th><th>DETAILS</th></>}</tr></thead><tbody>{orders.map((order) => <tr key={order.id}>
		{selectable && <td><input type="checkbox" checked={selectedOrderIds?.has(order.id) ?? false} onChange={() => onToggleOrder?.(order.id)} aria-label={`Select order ${order.number}`} /></td>}
		<td><strong>{order.number}</strong></td><td><span>{order.customer.name}</span><small>{order.customer.email}</small></td><td>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td><strong>{formatPrice(order.total)}</strong></td>
		<td>{onChangeStatus
			? <select className={`admin-order-status-select ${order.status.toLowerCase()}`} value={order.status} disabled={updatingOrderIds?.has(order.id)} onChange={(event) => onChangeStatus(order.id, event.target.value)} aria-label={`Update status for ${order.number}`}>{orderStatuses.map((status) => <option key={status}>{status}</option>)}</select>
			: <span className={`order-status-pill ${order.status.toLowerCase()}`}>{order.status}</span>}</td>
		{!compact && <><td><span className="payment-status-pill">{order.paymentStatus}</span></td><td><button className="admin-text-action" type="button" onClick={() => onViewOrder?.(order)}>VIEW DETAILS</button></td></>}
	</tr>)}</tbody></table></div>;
}

export function BulkOrderStatusUpdate({
	selectedCount,
	status,
	updating,
	onStatusChange,
	onApply,
	onClear,
}: {
	selectedCount: number;
	status: string;
	updating: boolean;
	onStatusChange: (status: string) => void;
	onApply: () => void;
	onClear: () => void;
}) {
	return <div className="admin-bulk-order-update">
		<div><span>BULK STATUS UPDATE</span><strong>{selectedCount} {selectedCount === 1 ? 'ORDER' : 'ORDERS'} SELECTED</strong></div>
		<div className="admin-bulk-order-actions">
			<select className="admin-select" value={status} onChange={(event) => onStatusChange(event.target.value)} aria-label="Set status for selected orders" disabled={updating || selectedCount === 0}>
				<option value="">Choose a new status</option>
				{orderStatuses.map((orderStatus) => <option key={orderStatus}>{orderStatus}</option>)}
			</select>
			<button className="button button-dark" type="button" disabled={updating || selectedCount === 0 || !status} onClick={onApply}>{updating ? 'UPDATING…' : 'UPDATE SELECTED'} <Icon name="arrow" size={16} /></button>
			{selectedCount > 0 && <button className="admin-bulk-clear" type="button" disabled={updating} onClick={onClear}>CLEAR SELECTION</button>}
		</div>
	</div>;
}

export function OrderDetailsModal({ order, onClose }: { order: Order; onClose: () => void }) {
	return <div className="admin-modal-backdrop admin-order-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
		<section className="admin-order-modal" role="dialog" aria-modal="true" aria-labelledby="admin-order-title">
			<div className="admin-modal-heading">
				<div><span>ORDER DETAILS / {order.status.toUpperCase()}</span><h2 id="admin-order-title">{order.number}</h2></div>
				<button type="button" aria-label="Close order details" onClick={onClose}><Icon name="close" size={17} /></button>
			</div>
			<div className="admin-order-meta">
				<div><span>ORDER DATE</span><strong>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</strong></div>
				<div><span>PAYMENT</span><strong>{order.paymentStatus}</strong></div>
			</div>
			<section className="admin-order-section">
				<h3>Items ({order.items.reduce((count, item) => count + item.quantity, 0)})</h3>
				<ul className="admin-order-items">{order.items.map((item) => <li key={`${order.id}-${item.productId}`}><span>{item.name}<small>Qty {item.quantity} · {formatPrice(item.price)} each</small></span><strong>{formatPrice(item.price * item.quantity)}</strong></li>)}</ul>
			</section>
			<div className="admin-order-totals">
				<div><span>Subtotal</span><strong>{formatPrice(order.subtotal)}</strong></div>
				<div><span>Shipping</span><strong>{formatPrice(order.shipping)}</strong></div>
				<div><span>Tax</span><strong>{formatPrice(order.tax)}</strong></div>
				<div className="admin-order-grand-total"><span>Total</span><strong>{formatPrice(order.total)}</strong></div>
			</div>
			<div className="admin-order-contact-grid">
				<div><span>ORDER CONTACT</span><strong>{order.customer.name}</strong><p>{order.customer.email}<br />{order.customer.phone || 'No phone provided'}</p></div>
				<div><span>SHIPPING ADDRESS</span><strong>{order.address.street}</strong><p>{order.address.city}, {order.address.region} {order.address.postalCode}</p></div>
			</div>
			<div className="admin-modal-actions"><button className="button button-dark" type="button" onClick={onClose}>CLOSE DETAILS</button></div>
		</section>
	</div>;
}
