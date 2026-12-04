import { Link } from 'react-router-dom';
import { Icon } from './Icons';

const currentYear = new Date().getFullYear();

export default function StoreFooter() {
	return (
		<footer className="site-footer">
			<div className="footer-main">
				<div className="footer-brand">
					<Link className="brand-lockup footer-lockup" to="/">
						<span className="brand-mark">B<span>D</span></span>
						<span className="brand-name">BULLDOZED<small>OUTWORK THE ORDINARY</small></span>
					</Link>
					<p>Good gear. Better days. Made for wherever the work takes you.</p>
					<a href="mailto:hello@bulldozed.com">HELLO@BULLDOZED.COM <Icon name="arrow" size={15} /></a>
				</div>
				<div className="footer-column"><span className="footer-label">THE SHOP</span><Link to="/products">Shop all</Link><Link to="/products?category=Fuel">Shift fuel</Link><Link to="/products?category=Carry">Field gear</Link><Link to="/wishlist">Saved items</Link></div>
				<div className="footer-column"><span className="footer-label">BULLDOZED</span><Link to="/about">Our story</Link><Link to="/contact">Get in touch</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div>
				<div className="footer-note"><span className="footer-label">BUILT FOR THE LONG HAUL</span><p>Designed for real life, wherever it finds you. Thoughtful gear, no shortcuts.</p><span className="footer-stamp">BD—001 / EST. FOR THE EVERYDAY</span></div>
			</div>
			<div className="footer-bottom"><span>© {currentYear} Bulldozed Supply Co.</span><span>INDIA <span aria-hidden="true">·</span> MADE TO MOVE</span><Link to="/admin/login">ADMIN PORTAL <span aria-hidden="true">↗</span></Link></div>
		</footer>
	);
}
