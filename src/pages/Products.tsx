import { useState } from "react";

type Product = {
	id: number;
	name: string;
	description: string;
	price: number;
};

const products: Product[] = [];

export default function Products() {
	const [query, setQuery] = useState("");
	const filteredProducts = products.filter((product) =>
		product.name.toLowerCase().includes(query.toLowerCase()),
	);

	return (
		<main className="products-page">
			<header className="products-page__header">
				<h1>Products</h1>
				<p>Browse our industrial products.</p>
			</header>

			<label htmlFor="product-search">Search products</label>
			<input
				id="product-search"
				type="search"
				value={query}
				onChange={(event) => setQuery(event.target.value)}
				placeholder="Search by name"
			/>

			{filteredProducts.length > 0 ? (
				<ul className="products-grid">
					{filteredProducts.map((product) => (
						<li className="product-card" key={product.id}>
							<h2>{product.name}</h2>
							<p>{product.description}</p>
							<p>${product.price.toFixed(2)}</p>
						</li>
					))}
				</ul>
			) : (
				<p>{query ? "No matching products found." : "No products available yet."}</p>
			)}
		</main>
	);
}
