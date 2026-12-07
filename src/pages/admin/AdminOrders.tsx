import { useEffect, useState, useMemo } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../components/Icons';
import { useStore } from '../../store/StoreContext';
import type { AdminOrderPage, Order } from '../../store/StoreContext';
import { AdminPageHeading, BulkOrderStatusUpdate, OrderDetailsModal, OrderTable } from './AdminShared';
import { orderStatuses } from './config';

const emptyOrderPage: AdminOrderPage = { orders: [], page: 1, limit: 30, total: 0, totalPages: 0 };

export function AdminOrders() {
	const { getAdminOrders, updateOrderStatus, updateOrderStatuses, notify } = useStore();
	const [query, setQuery] = useState('');
	const [statusFilter, setStatusFilter] = useState('all');
	const [fromDate, setFromDate] = useState('');
	const [toDate, setToDate] = useState('');
	const [appliedFromDate, setAppliedFromDate] = useState('');
	const [appliedToDate, setAppliedToDate] = useState('');
	const [pageNumber, setPageNumber] = useState(1);
	const [pageLimit, setPageLimit] = useState<30 | 50 | 100>(30);
	const [orderPage, setOrderPage] = useState(emptyOrderPage);
	const [allOrders, setAllOrders] = useState<Order[]>([]);
	const [ordersLoading, setOrdersLoading] = useState(true);
	const [ordersError, setOrdersError] = useState('');
	const [dateError, setDateError] = useState('');
	const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
	const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(() => new Set());
	const [updatingOrderIds, setUpdatingOrderIds] = useState<Set<string>>(() => new Set());
	const [bulkStatus, setBulkStatus] = useState('');
	const [bulkUpdating, setBulkUpdating] = useState(false);

	const filteredOrders = useMemo(() => {
		return allOrders.filter((order) => {
			const matchesSearch = !query.trim() ||
				order.number.toLowerCase().includes(query.trim().toLowerCase()) ||
				order.customer.name.toLowerCase().includes(query.trim().toLowerCase());
			const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
			const orderDate = new Date(order.createdAt).toISOString().split('T')[0];
			const matchesFromDate = !appliedFromDate || orderDate >= appliedFromDate;
			const matchesToDate = !appliedToDate || orderDate <= appliedToDate;
			return matchesSearch && matchesStatus && matchesFromDate && matchesToDate;
		});
	}, [allOrders, query, statusFilter, appliedFromDate, appliedToDate]);

	async function fetchOrders() {
		setOrdersLoading(true);
		setOrdersError('');
		try {
			const result = await getAdminOrders({
				page: pageNumber,
				limit: pageLimit,
				search: query.trim() || undefined,
				status: statusFilter === 'all' ? undefined : statusFilter,
				from: appliedFromDate || undefined,
				to: appliedToDate || undefined,
			});
			setOrderPage(result);
			setAllOrders(result.orders);
		} catch (error) {
			setOrdersError(error instanceof Error ? error.message : 'Orders could not be loaded.');
		} finally {
			setOrdersLoading(false);
		}
	}

	useEffect(() => {
		void fetchOrders();
	}, []);

	function handleSearch() {
		setAppliedFromDate(fromDate);
		setAppliedToDate(toDate);
		setPageNumber(1);
		setSelectedOrderIds(new Set());
		void fetchOrders();
	}

	function updatePage(nextPage: number) {
		setPageNumber(nextPage);
		setSelectedOrderIds(new Set());
		void fetchOrders();
	}

	function changeQuery(value: string) {
		setQuery(value);
	}

	function changeStatusFilter(value: string) {
		setStatusFilter(value);
	}

	function toggleOrder(orderId: string) {
		setSelectedOrderIds((current) => {
			const next = new Set(current);
			if (next.has(orderId)) next.delete(orderId);
			else next.add(orderId);
			return next;
		});
	}

	function toggleAllVisibleOrders() {
		setSelectedOrderIds((current) => {
			const next = new Set(current);
			const shouldSelect = !orderPage.orders.every((order) => current.has(order.id));
			orderPage.orders.forEach((order) => shouldSelect ? next.add(order.id) : next.delete(order.id));
			return next;
		});
	}

	async function changeStatus(orderId: string, status: string) {
		setUpdatingOrderIds((current) => new Set(current).add(orderId));
		try {
			await updateOrderStatus(orderId, status);
			setOrderPage((current) => ({
				...current,
				orders: current.orders.map((order) => order.id === orderId ? { ...order, status } : order),
			}));
			setSelectedOrder((current) => current?.id === orderId ? { ...current, status } : current);
			notify('Order status updated.');
		} catch (error) {
			notify(error instanceof Error ? error.message : 'Order status could not be updated.');
		} finally {
			setUpdatingOrderIds((current) => {
				const next = new Set(current);
				next.delete(orderId);
				return next;
			});
		}
	}

	async function applyBulkStatus() {
		if (!bulkStatus || bulkUpdating) return;
		const selectedOrders = orderPage.orders.filter((order) => selectedOrderIds.has(order.id));
		if (!selectedOrders.length) return;
		if (selectedOrders.some((order) => updatingOrderIds.has(order.id))) {
			notify('Wait for individual status updates to finish before applying a bulk update.');
			return;
		}
		setBulkUpdating(true);
		setUpdatingOrderIds((current) => new Set([...current, ...selectedOrders.map((order) => order.id)]));
		try {
			await updateOrderStatuses(selectedOrders.map((order) => order.id), bulkStatus);
			const selectedIds = new Set(selectedOrders.map((order) => order.id));
			setOrderPage((current) => ({
				...current,
				orders: current.orders.map((order) => selectedIds.has(order.id) ? { ...order, status: bulkStatus } : order),
			}));
			setSelectedOrderIds(new Set());
			notify(`Updated ${selectedOrders.length} orders to ${bulkStatus}.`);
		} catch (error) {
			notify(error instanceof Error ? error.message : 'Selected order statuses could not be updated.');
		} finally {
			setUpdatingOrderIds((current) => {
				const next = new Set(current);
				selectedOrders.forEach((order) => next.delete(order.id));
				return next;
			});
			setBulkUpdating(false);
		}
	}

	function applyDateRange(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setDateError('');
		if (fromDate && toDate && fromDate > toDate) {
			setDateError('The start date must be on or before the end date.');
			return;
		}
		setAppliedFromDate(fromDate);
		setAppliedToDate(toDate);
		setPageNumber(1);
		setSelectedOrderIds(new Set());
		void fetchOrders();
	}

	function clearDateRange() {
		setFromDate('');
		setToDate('');
		setAppliedFromDate('');
		setAppliedToDate('');
		setDateError('');
		setPageNumber(1);
		setSelectedOrderIds(new Set());
		void fetchOrders();
	}

	function changePageLimit(value: string) {
		if (value !== '30' && value !== '50' && value !== '100') return;
		setPageLimit(Number(value) as 30 | 50 | 100);
		setPageNumber(1);
		setSelectedOrderIds(new Set());
		void fetchOrders();
	}

	return <>
		<AdminPageHeading eyebrow="CUSTOMER ACTIVITY / ORDER DESK" title="Orders on the move." />
		<section className="admin-panel admin-table-panel">
			<div className="admin-filter-bar">
				<div className="admin-filter-group admin-search-group">
					<label className="admin-search">
						<input value={query} maxLength={100} onChange={(event) => changeQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') handleSearch(); }} placeholder="Search order ID, customer name" />
					</label>
					<button type="button" className="admin-search-btn" onClick={handleSearch} disabled={ordersLoading} aria-label="Search"><Icon name="search" size={15} /></button>
				</div>
				<div className="admin-filter-group">
					<select className="admin-select" value={statusFilter} onChange={(event) => changeStatusFilter(event.target.value)} aria-label="Filter by order status">
						<option value="all">All statuses</option>
						{orderStatuses.map((status) => <option key={status}>{status}</option>)}
					</select>
				</div>
				<form className="admin-filter-group admin-date-filter" onSubmit={applyDateRange}>
					<label><span>FROM</span><input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setAppliedFromDate(event.target.value); }} /></label>
					<label><span>TO</span><input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setAppliedToDate(event.target.value); }} /></label>
					{(appliedFromDate || appliedToDate) && <button type="button" className="admin-date-clear" onClick={clearDateRange}>CLEAR</button>}
					{dateError && <span className="admin-filter-error" role="alert">{dateError}</span>}
				</form>
			</div>
			<div className="admin-panel-heading"><div><span>{filteredOrders.length} ORDERS</span><h2>All orders</h2></div></div>
			{ordersError && <p className="admin-filter-error" role="alert">{ordersError}</p>}
			{ordersLoading ? <p className="admin-empty" role="status">Loading orders…</p> : filteredOrders.length ? <OrderTable
				orders={filteredOrders}
				onViewOrder={setSelectedOrder}
				selectedOrderIds={selectedOrderIds}
				onToggleOrder={toggleOrder}
				onToggleAllOrders={toggleAllVisibleOrders}
				onChangeStatus={(orderId, status) => { void changeStatus(orderId, status); }}
				updatingOrderIds={updatingOrderIds}
			/> : <p className="admin-empty">No orders match those filters.</p>}
			<div className="admin-order-pagination">
				<label>ORDERS PER PAGE<select className="admin-select" value={pageLimit} onChange={(event) => changePageLimit(event.target.value)}><option value={30}>30</option><option value={50}>50</option><option value={100}>100</option></select></label>
				<span>Page {orderPage.totalPages ? pageNumber : 0} of {orderPage.totalPages} · {orderPage.total} orders</span>
				<div><button type="button" className="button button-outline" disabled={ordersLoading || pageNumber <= 1} onClick={() => updatePage(pageNumber - 1)}>PREVIOUS</button><button type="button" className="button button-outline" disabled={ordersLoading || pageNumber >= orderPage.totalPages} onClick={() => updatePage(pageNumber + 1)}>NEXT</button></div>
			</div>
			<BulkOrderStatusUpdate
				selectedCount={selectedOrderIds.size}
				status={bulkStatus}
				updating={bulkUpdating}
				onStatusChange={setBulkStatus}
				onApply={() => { void applyBulkStatus(); }}
				onClear={() => setSelectedOrderIds(new Set())}
			/>
		</section>
		{selectedOrder && <OrderDetailsModal order={orderPage.orders.find((order) => order.id === selectedOrder.id) ?? selectedOrder} onClose={() => setSelectedOrder(null)} />}
	</>;
}
