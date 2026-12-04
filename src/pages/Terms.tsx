export default function Terms() {
	return (
		<main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
			<header className="mb-8">
				<h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
				<p className="mt-2 text-sm text-gray-500">Last updated: [Date]</p>
			</header>

			<div className="space-y-6 text-gray-700">
				<section>
					<h2 className="mb-2 text-xl font-semibold">1. Acceptance of Terms</h2>
					<p>
						By accessing or using this website, you agree to be bound by these
						terms. Replace this section with the terms applicable to your
						business.
					</p>
				</section>

				<section>
					<h2 className="mb-2 text-xl font-semibold">2. Products and Orders</h2>
					<p>
						Product descriptions, availability, pricing, and order details are
						subject to change. Add your policies for purchases, cancellations,
						and returns here.
					</p>
				</section>

				<section>
					<h2 className="mb-2 text-xl font-semibold">3. Contact</h2>
					<p>
						For questions about these terms, contact us at [Contact email].
					</p>
				</section>
			</div>
		</main>
	);
}
