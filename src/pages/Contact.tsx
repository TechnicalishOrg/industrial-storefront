import './Contact.css';

export default function Contact() {
	return (
		<main className="contact-page">
			<section className="contact-intro" aria-labelledby="contact-title">
				<p className="contact-eyebrow">WE’RE HERE TO HELP</p>
				<h1 id="contact-title">Let’s get to work.</h1>
				<p className="contact-description">
					Questions about equipment, an order, or finding the right solution? Send our team a
					message and we’ll point you in the right direction.
				</p>
				<div className="contact-email">
					<span className="contact-email-label">Email our team</span>
					<a href="mailto:info@bulldozed.com">info@bulldozed.com</a>
				</div>
			</section>

			<section className="contact-form-panel" aria-labelledby="contact-form-title">
				<h2 id="contact-form-title">Send us a message</h2>
				<p className="contact-form-note">Fill out the form and our team will be in touch.</p>

				<form className="contact-form">
					<div className="contact-field">
						<label htmlFor="name">Name</label>
						<input id="name" name="name" type="text" autoComplete="name" required />
					</div>

					<div className="contact-field">
						<label htmlFor="email">Email</label>
						<input id="email" name="email" type="email" autoComplete="email" required />
					</div>

					<div className="contact-field">
						<label htmlFor="message">How can we help?</label>
						<textarea id="message" name="message" rows={5} required />
					</div>

					<button type="submit">Send message</button>
				</form>
			</section>
		</main>
	);
}
