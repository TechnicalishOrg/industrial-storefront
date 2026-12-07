import { Link, useLocation } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { AdminCategories } from './AdminCategories';
import { AdminInventory } from './AdminInventory';
import { AdminInvoices } from './AdminInvoices';
import { AdminMediaLibrary } from './AdminMediaLibrary';
import { AdminOrders } from './AdminOrders';
import { AdminOverview } from './AdminOverview';
import { AdminProducts } from './AdminProducts';
import { AdminUsers } from './AdminUsers';
import { navItems, type AdminSection } from './config';
import { NotFoundPage } from '../ShopPages';

export function AdminDashboard() {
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
				{section === 'media' && <AdminMediaLibrary />}
				{section === 'inventory' && <AdminInventory />}
				{section === 'orders' && <AdminOrders />}
				{section === 'users' && <AdminUsers />}
				{section === 'categories' && <AdminCategories />}
				{section === 'invoices' && <AdminInvoices />}
			</main>
		</div>
	</div>;
}
