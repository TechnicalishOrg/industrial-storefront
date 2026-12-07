import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store/StoreContext';
import { AuthPage } from './ShopPages';
import { AdminDashboard } from './admin/AdminDashboard';

export default function AdminApp() {
	const { user, loading, apiError } = useStore();
	const location = useLocation();
	if (location.pathname === '/admin/login') return <AuthPage mode="admin" />;
	if (loading) return <main className="admin-login-loading" role="status">Checking your administrator session…</main>;
	if (apiError && !user) return <main className="admin-login-loading" role="alert">{apiError}</main>;
	if (user?.role !== 'admin') return <Navigate to="/admin/login" replace />;
	return <AdminDashboard />;
}
