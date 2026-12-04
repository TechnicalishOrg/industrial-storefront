import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from './Icons';
import { useStore } from '../store/StoreContext';

export default function StoreHeader() {
	const [search, setSearch] = useState('');
	const [menuOpen, setMenuOpen] = useState(false);
	const navigate = useNavigate();
	const { cart, user } = useStore();
	const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

	function submitSearch(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		navigate(`/products?q=${encodeURIComponent(search.trim())}`);
		setMenuOpen(false);
	}

	return (
		<>
			<div className="announcement">
				<p><Icon name="truck" size={15} /> FREE DELIVERY ON ORDERS OVER ₹2,999</p>
				<span>MADE FOR THE LONG HAUL <span className="announcement-dot">●</span> BUILT TO GO FURTHER</span>
			</div>
			<header className="site-header">
				<Link className="brand-lockup" to="/" aria-label="Bulldozed home">
					<span className="brand-mark">B<span>D</span></span>
					<span className="brand-name">BULLDOZED<small>OUTWORK THE ORDINARY</small></span>
				</Link>
				<nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
					<Link to="/products" onClick={() => setMenuOpen(false)}>Shop all</Link>
					<Link to="/products?category=Fuel" onClick={() => setMenuOpen(false)}>Shift fuel</Link>
					<Link to="/products?category=Carry" onClick={() => setMenuOpen(false)}>Field gear</Link>
					<a href="/#our-standard" onClick={() => setMenuOpen(false)}>Our standard</a>
				</nav>
				<form className="header-search" onSubmit={submitSearch} role="search">
					<Icon name="search" size={18} />
					<input aria-label="Search products" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the kit" />
					<button type="submit" aria-label="Submit search"><Icon name="arrow" size={17} /></button>
				</form>
				<div className="header-actions">
					<Link to="/wishlist" className="icon-link header-wishlist" aria-label="Saved items"><Icon name="heart" size={21} /></Link>
					<Link to={user ? '/account' : '/login'} className="icon-link header-account" aria-label={user ? 'Your account' : 'Sign in'}><Icon name="user" size={21} /></Link>
					<Link to="/cart" className="icon-link header-cart" aria-label={`Shopping bag, ${cartCount} items`}>
						<Icon name="bag" size={21} />
						{cartCount > 0 && <span className="cart-count">{cartCount}</span>}
					</Link>
					<button className="mobile-menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
						<Icon name={menuOpen ? 'close' : 'menu'} size={22} />
					</button>
				</div>
			</header>
		</>
	);
}
