import { Link } from 'react-router-dom';
import {
	Area,
	AreaChart,
	CartesianGrid,
	Cell,
	Pie,
	PieChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts';
import { Icon } from '../../components/Icons';
import { formatPrice } from '../../data/products';
import { useStore } from '../../store/StoreContext';
import { AdminPageHeading, OrderTable } from './AdminShared';

const statusColors: Record<string, string> = {
	Delivered: '#248054',
	Processing: '#b27615',
	Confirmed: '#7a8292',
	Shipped: '#1262d4',
	Cancelled: '#aa5145',
};

const tooltipStyle = {
	border: '1px solid #e1e4df',
	borderRadius: 0,
	background: '#fbfbf9',
	boxShadow: '0 8px 24px rgb(0 0 0 / 10%)',
	fontSize: 11,
	color: '#17191b',
} as const;

function formatCompactPrice(value: number) {
	if (value >= 10000000) return `₹${(value / 10000000).toFixed(1).replace(/\.0$/, '')} Cr`;
	if (value >= 100000) return `₹${(value / 100000).toFixed(1).replace(/\.0$/, '')} L`;
	if (value >= 1000) return `₹${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
	return `₹${value}`;
}

export function AdminOverview() {
	const { products, orders, customers, adminOverview } = useStore();
	const stats = [
		{ label: 'Gross revenue', value: formatPrice(adminOverview?.revenue ?? 0), delta: 'ALL ORDERS', icon: 'chart' as const },
		{ label: 'Orders', value: String(adminOverview?.orders ?? orders.length), delta: 'ALL TIME', icon: 'box' as const },
		{ label: 'Customers', value: String(adminOverview?.customers ?? customers.length), delta: 'VERIFIED ACCOUNTS', icon: 'users' as const },
		{ label: 'Live products', value: String(adminOverview?.products ?? products.filter((product) => product.active !== false).length), delta: 'IN THE KIT', icon: 'tag' as const },
	];
	const revenueSeries = adminOverview?.revenueSeries ?? [];
	const statusData = Object.entries(adminOverview?.statuses ?? {})
		.map(([name, value]) => ({ name, value }))
		.filter((entry) => entry.value > 0)
		.sort((a, b) => b.value - a.value);
	const totalStatusOrders = statusData.reduce((sum, entry) => sum + entry.value, 0);

	return <>
		<AdminPageHeading eyebrow="STORE OPERATIONS / LIVE DATA" title="Good morning, team." action={<button className="admin-export-button" type="button" onClick={() => window.print()}><Icon name="download" size={15} /> EXPORT OVERVIEW</button>} />
		<div className="admin-stats-grid">{stats.map((stat) => <article className="admin-stat-card" key={stat.label}><div className="admin-stat-top"><span>{stat.label}</span><Icon name={stat.icon} size={17} /></div><strong>{stat.value}</strong><span className="admin-stat-delta">{stat.delta}</span></article>)}</div>
		<div className="admin-dashboard-grid">
			<section className="admin-panel admin-revenue-panel">
				<div className="admin-panel-heading"><div><span>THE BIG PICTURE</span><h2>Revenue overview</h2></div><span className="admin-data-notice">LAST 6 MONTHS</span></div>
				{revenueSeries.length ? <div className="admin-chart-frame">
					<ResponsiveContainer width="100%" height="100%">
						<AreaChart data={revenueSeries} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
							<defs>
								<linearGradient id="adminRevenueFill" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stopColor="#1262d4" stopOpacity={0.28} />
									<stop offset="100%" stopColor="#1262d4" stopOpacity={0.02} />
								</linearGradient>
							</defs>
							<CartesianGrid strokeDasharray="3 3" stroke="#eaebe6" vertical={false} />
							<XAxis dataKey="label" tick={{ fontSize: 10, fill: '#8a918c' }} axisLine={false} tickLine={false} tickMargin={8} />
							<YAxis tickFormatter={(value: number) => formatCompactPrice(value)} tick={{ fontSize: 10, fill: '#8a918c' }} axisLine={false} tickLine={false} width={48} />
							<Tooltip
								contentStyle={tooltipStyle}
								labelStyle={{ color: '#737c76', fontSize: 10, letterSpacing: '.05em' }}
								formatter={(value, _name, item) => [formatPrice(Number(value)), `${item?.payload?.orders ?? 0} orders`]}
							/>
							<Area type="monotone" dataKey="revenue" stroke="#1262d4" strokeWidth={2} fill="url(#adminRevenueFill)" activeDot={{ r: 4, fill: '#1262d4' }} />
						</AreaChart>
					</ResponsiveContainer>
				</div> : <p className="admin-empty">Revenue will appear here after the first order.</p>}
			</section>
			<section className="admin-panel admin-channel-panel">
				<div className="admin-panel-heading"><div><span>THE BREAKDOWN</span><h2>Orders by status</h2></div><Icon name="grid" size={18} /></div>
				{statusData.length ? <div className="admin-status-chart">
					<div className="admin-chart-frame admin-donut-frame">
						<ResponsiveContainer width="100%" height="100%">
							<PieChart>
								<Pie data={statusData} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
									{statusData.map((entry) => <Cell key={entry.name} fill={statusColors[entry.name] ?? '#94a39c'} />)}
								</Pie>
								<Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${Number(value)} orders`, '']} />
							</PieChart>
						</ResponsiveContainer>
					</div>
					<div className="admin-status-legend">{statusData.map((entry) => <div key={entry.name}>
						<span className="admin-status-dot" style={{ background: statusColors[entry.name] ?? '#94a39c' }} />
						<span className="admin-status-name">{entry.name.toUpperCase()}</span>
						<strong>{entry.value}</strong>
						<small>{totalStatusOrders ? Math.round((entry.value / totalStatusOrders) * 100) : 0}%</small>
					</div>)}</div>
				</div> : <p className="admin-empty">New orders will appear here after checkout.</p>}
				<div className="admin-panel-foot"><span>{adminOverview?.orders ?? 0} TOTAL ORDERS</span><Link to="/admin/orders">VIEW ORDERS ↗</Link></div>
			</section>
		</div>
		<section className="admin-panel admin-table-panel"><div className="admin-panel-heading"><div><span>THE LATEST</span><h2>Recent orders</h2></div><Link to="/admin/orders" className="admin-view-all">VIEW ALL <Icon name="arrow" size={15} /></Link></div>{orders.length ? <OrderTable orders={orders.slice(0, 5)} compact /> : <p className="admin-empty">New orders will appear here after checkout.</p>}</section>
		<div className="admin-dashboard-bottom"><section className="admin-panel admin-low-stock"><div className="admin-panel-heading"><div><span>KEEP AN EYE ON</span><h2>Stock watch</h2></div><Icon name="box" size={18} /></div>{products.filter((product) => product.stock < 20 && product.active !== false).slice(0, 4).map((product) => <div className="stock-row" key={product.id}><img src={product.image} alt="" /><span>{product.name}</span><strong className={product.stock === 0 ? 'stock-zero' : ''}>{product.stock === 0 ? 'OUT' : `${product.stock} LEFT`}</strong></div>)}</section><section className="admin-promo-card"><span>THE BULLDOZED STANDARD</span><strong>Good gear<br />keeps moving.</strong><p>Product, orders, and the details in between. All here, in one place.</p><Link to="/admin/products">MANAGE THE KIT ↗</Link></section></div>
	</>;
}
