export default function About() {
	return (
		<main className="mx-auto w-full max-w-6xl px-6 py-16">
			<section className="mx-auto max-w-3xl text-center">
				<p className="text-sm font-semibold uppercase tracking-widest text-gray-500">
					About us
				</p>
				<h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
					Built for the work that matters
				</h1>
				<p className="mt-6 text-lg leading-8 text-gray-600">
					We help businesses find dependable industrial products and supplies,
					with a focus on quality, service, and getting the job done right.
				</p>
			</section>

			<section className="mt-16 grid gap-10 md:grid-cols-2 md:items-center">
				<div>
					<h2 className="text-2xl font-semibold text-gray-900">Our story</h2>
					<p className="mt-4 leading-7 text-gray-600">
						Every operation deserves access to the tools and equipment it needs
						to keep moving. Our team brings products and practical support
						together to make sourcing straightforward.
					</p>
					<p className="mt-4 leading-7 text-gray-600">
						From a single replacement part to supplies for a larger project, we
						aim to make every order a reliable step forward.
					</p>
				</div>
				<div className="rounded-2xl bg-gray-100 p-8 sm:p-10">
					<h2 className="text-2xl font-semibold text-gray-900">What we value</h2>
					<ul className="mt-6 space-y-4 text-gray-600">
						<li><span className="font-medium text-gray-900">Reliability:</span> Products and service you can count on.</li>
						<li><span className="font-medium text-gray-900">Quality:</span> Thoughtful selection for demanding work.</li>
						<li><span className="font-medium text-gray-900">Partnership:</span> Helpful support at every step.</li>
					</ul>
				</div>
			</section>
		</main>
	);
}
