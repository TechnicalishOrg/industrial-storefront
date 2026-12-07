import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { formatPrice } from '../../data/products';
import { useStore } from '../../store/StoreContext';
import { AdminPageHeading } from './AdminShared';

export function AdminInvoices() {
	const { orders } = useStore();
	return <><AdminPageHeading eyebrow="PAPERWORK / THE GOOD KIND" title="Invoices." /><section className="admin-panel admin-table-panel"><div className="admin-panel-heading"><div><span>GENERATED FROM DEMO ORDERS</span><h2>Invoice register</h2></div><span className="admin-data-notice">PRINT / SAVE AS PDF</span></div><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>INVOICE</th><th>ORDER</th><th>CUSTOMER</th><th>ISSUED</th><th>AMOUNT</th><th>DOCUMENT</th></tr></thead><tbody>{orders.length ? orders.map((order) => <tr key={order.id}><td><strong>INV-{order.number.slice(-5)}</strong></td><td>{order.number}</td><td>{order.customer.name}</td><td>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td><strong>{formatPrice(order.total)}</strong></td><td><Link className="admin-invoice-link" to={`/orders/${order.id}/invoice`}>VIEW / PRINT ↗</Link></td></tr>) : <tr><td colSpan={6} className="admin-empty-cell">New invoices will show up here after a demo checkout.</td></tr>}</tbody></table></div></section><p className="admin-demo-notice"><Icon name="download" size={16} /> Open any invoice and use your browser’s print dialog to save it as a PDF.</p></>;
}
