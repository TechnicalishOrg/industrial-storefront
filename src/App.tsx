import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Icon } from './components/Icons';
import StoreFooter from './components/StoreFooter';
import StoreHeader from './components/StoreHeader';
import AdminApp from './pages/AdminPage';
import Privacy from './pages/Privacy';
import {
	AccountPage,
	AuthPage,
	CartPage,
	CheckoutPage,
	ContentPage,
	HomePage,
	InvoicePage,
	NotFoundPage,
	OrderConfirmationPage,
	ProductDetailPage,
	ProductsPage,
	WishlistPage,
} from './pages/ShopPages';
import { StoreProvider, useStore } from './store/StoreContext';
import './App.css';

function ScrollToTop() {
	const { pathname, search } = useLocation();
	useEffect(() => {
		window.scrollTo({ top: 0, behavior: 'instant' });
	}, [pathname, search]);
	return null;
}

function ToastNotice() {
	const { toast } = useStore();
	if (!toast) return null;
	return <div className="toast-notice" role="status"><span><Icon name="check" size={16} /></span>{toast}</div>;
}

function CustomerApp() {
	const { pathname } = useLocation();
	const { user, apiError } = useStore();
	const adminRoute = pathname.startsWith('/admin');
	useEffect(() => {
		const pageName = pathname.split('/').filter(Boolean).pop() || 'Home';
		document.title = `${pageName.charAt(0).toUpperCase()}${pageName.slice(1).replaceAll('-', ' ')} — Bulldozed`;
	}, [pathname]);

	if (adminRoute) {
		return <Routes>
			<Route path="/admin/*" element={<AdminApp />} />
			<Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
		</Routes>;
	}

	return <div className="site-frame">
		<StoreHeader />
		{apiError && <div className="store-api-error" role="alert">{apiError}</div>}
		<Routes>
			<Route path="/" element={<HomePage />} />
			<Route path="/products" element={<ProductsPage />} />
			<Route path="/products/:productId" element={<ProductDetailPage />} />
			<Route path="/cart" element={<CartPage />} />
			<Route path="/wishlist" element={<WishlistPage />} />
			<Route path="/checkout" element={<CheckoutPage />} />
			<Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
			<Route path="/orders/:orderId/invoice" element={<InvoicePage />} />
			<Route path="/account" element={<AccountPage />} />
			<Route path="/login" element={user ? <Navigate to="/account" replace /> : <AuthPage />} />
			<Route path="/register" element={user ? <Navigate to="/account" replace /> : <AuthPage mode="register" />} />
			<Route path="/forgot-password" element={<AuthPage mode="reset" />} />
			<Route path="/about" element={<ContentPage type="about" />} />
			<Route path="/contact" element={<ContentPage type="contact" />} />
			<Route path="/privacy" element={<Privacy />} />
			<Route path="/terms" element={<ContentPage type="terms" />} />
			<Route path="*" element={<NotFoundPage />} />
		</Routes>
		<StoreFooter />
	</div>;
}

export default function App() {
	return <BrowserRouter><StoreProvider><ScrollToTop /><CustomerApp /><ToastNotice /></StoreProvider></BrowserRouter>;
}
