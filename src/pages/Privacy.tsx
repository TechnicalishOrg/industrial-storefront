import { Link } from 'react-router-dom';

export default function Privacy() {
	return (
		<main className="content-page page-gutter content-page--privacy">
			<div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><span>PRIVACY</span></div>
			<div className="content-page-heading">
				<p className="eyebrow">YOUR DATA / PLAINLY</p>
				<h1>Privacy, plainly.</h1>
				<p>We collect only the information needed to run your account and fulfil your orders.</p>
			</div>
			<div className="content-body">
				<h2>Information we keep</h2>
				<p>When you create an account, we store your name, email address, phone number, and a salted password hash. You can also save and update delivery addresses in your account. Orders store the items purchased, delivery address, contact details, totals, and order status. Passwords are never stored in plain text. One-time verification codes are stored as keyed hashes and expire after five minutes; a code is required before an email change takes effect.</p>
				<h2>How we use it</h2>
				<p>Account information is used to sign you in, protect your account, show you your own orders, and fulfil purchases. Order details are also available to authorised store administrators for fulfilment and support. We do not sell personal information or expose one customer's cart, profile, or orders to another customer.</p>
				<h2>Storage and service providers</h2>
				<p>Authentication, saved addresses, carts, wishlists, catalogue data, and orders are stored in MongoDB. Session cookies are HttpOnly and inaccessible to page scripts. Guest cart and saved-item choices are stored in this browser until you clear them. Verification email is sent through the configured mail service; the local development setup captures messages in Mailpit on this machine instead of delivering them externally.</p>
				<h2>Payments</h2>
				<p>This site currently offers demonstration payment and cash-on-delivery records only. It does not collect card numbers or process payments.</p>
				<h2>Retention and your choices</h2>
				<p>Verification records expire automatically. Sessions expire after four hours. Account and order records remain in the database until an administrator deletes them or applicable record-keeping requirements require otherwise. Contact the store to request access, correction, or deletion of account information; order records may need to be retained for legal or operational reasons.</p>
				<h2>Security</h2>
				<p>We use password hashing, access checks, short-lived sessions, input validation, and rate limits. No internet service can promise absolute security. The local development database is bound to this computer; production operators must use TLS, private network access, protected backups, strong unique secrets, and a trusted mail provider.</p>
				<h2>Contact</h2>
				<p>For privacy questions, email <a href="mailto:hello@bulldozed.com">hello@bulldozed.com</a>.</p>
				<p className="policy-note">Last updated: December 1, 2026. This project is a demonstration; update this notice to reflect the actual business, hosting region, and providers before launch.</p>
			</div>
		</main>
	);
}
