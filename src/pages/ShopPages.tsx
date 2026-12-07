import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { ResponsiveImage } from '../components/ResponsiveImage';
import AddressFields from '../components/AddressFields';
import { formatPrice } from '../data/products';
import type { Product, ProductCategory } from '../data/products';
import { useStore } from '../store/StoreContext';
import type { Address, AddressInput, Order, User } from '../store/StoreContext';
import { ApiError, apiRequest, buildImageSrcSet } from '../lib/api';

const categories: Array<{ name: ProductCategory; number: string; image: string; note: string }> = [
	{ name: 'Fuel', number: '01', image: '/assets/canister-motion.png', note: 'Keep your edge.' },
	{ name: 'Carry', number: '02', image: '/assets/neon-flask-duo.png', note: 'Go where it goes.' },
	{ name: 'Bundles', number: '03', image: '/assets/neon-product-display.png', note: 'The full setup.' },
];

function Eyebrow({ children }: { children: ReactNode }) {
	return <p className="eyebrow">{children}</p>;
}

function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
	const { addToCart, wishlist, toggleWishlist } = useStore();
	const saved = wishlist.includes(product.id);
	return (
		<article className="product-card" style={{ animationDelay: `${index * 55}ms` }}>
			<div className={`product-card-image ${product.category === 'Carry' ? 'product-card-image--carry' : ''}`}>
				<Link to={`/products/${product.id}`} aria-label={`View ${product.name}`}>
					<ResponsiveImage src={product.image} alt={product.name} srcSet={buildImageSrcSet(product.image)} sizes="(max-width: 260px) 100vw, 260px" width={260} height={260} />
				</Link>
				{product.badge && <span className="product-badge">{product.badge}</span>}
				<button className={`save-button ${saved ? 'is-saved' : ''}`} onClick={() => toggleWishlist(product.id)} type="button" aria-label={saved ? 'Remove from saved items' : 'Save item'} aria-pressed={saved}>
					<Icon name="heart" size={18} />
				</button>
				{product.stock === 0 && <span className="sold-out-tag">SOLD OUT</span>}
				<button className="quick-add" type="button" disabled={product.stock === 0} onClick={() => addToCart(product.id)}>
					{product.stock === 0 ? 'Currently unavailable' : <>Quick add <Icon name="plus" size={16} /></>}
				</button>
			</div>
			<div className="product-card-info">
				<div className="product-card-title-row">
					<Link to={`/products/${product.id}`} className="product-card-title">{product.name}</Link>
					<span className="product-price">{formatPrice(product.price)}</span>
				</div>
				<div className="product-card-meta"><span>{product.category}</span><span className="product-rating"><Icon name="star" size={13} /> {product.rating.toFixed(1)} <span>({product.reviews})</span></span></div>
			</div>
		</article>
	);
}

function ProductGrid({ products }: { products: Product[] }) {
	return <div className="product-grid">{products.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div>;
}

function SectionTitle({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
	return <div className="section-title"><div><Eyebrow>{eyebrow}</Eyebrow><h2>{title}</h2></div>{action}</div>;
}

export function HomePage() {
	const { products, collections } = useStore();
	const featured = products.filter((product) => product.featured).slice(0, 4);
	const arrivals = products.filter((product) => product.newArrival).slice(0, 3);
	const collectionCards = collections.map((collection, index) => {
		const preset = categories.find((category) => category.name === collection.name);
		const productImage = products.find((product) => product.category === collection.name)?.image;
		return {
			...collection,
			number: String(index + 1).padStart(2, '0'),
			image: preset?.image ?? productImage ?? '/assets/neon-product-display.png',
			note: preset?.note ?? 'Find your next essential.',
		};
	});
	return (
		<div className="home-page">
			<section className="hero">
				<div className="hero-copy">
					<div className="hero-overline"><span className="live-dot" /> THE EVERYDAY, REBUILT <span className="hero-overline-line" /></div>
					<h1>BUILD<br />BOLD<span className="hero-period">.</span><br /><span className="hero-outline">MOVE</span> FORWARD<span className="hero-period">.</span></h1>
					<p className="hero-description">For early starts, long shifts, and whatever comes next. Meet the kit built to keep up.</p>
					<div className="hero-actions"><Link className="button button-dark" to="/products">SHOP THE KIT <Icon name="arrow" size={17} /></Link><a className="button-link" href="#our-standard">WHAT WE STAND FOR <span>↓</span></a></div>
					<div className="hero-footnote"><span>01 / 03</span><span>FIELD NOTES — ISSUE 001</span></div>
				</div>
				<div className="hero-visual">
					<div className="hero-image-frame">
						<iframe className="hero-animation-frame" src="/animation.html" title="Interactive Bulldozed can animation" />
					</div>
					<div className="hero-image-caption"><span>OBJECT 01 — THE SHIFT KIT</span><span>BUILT TO GO FURTHER ↗</span></div>
				</div>
				<div className="hero-bottom-line"><span>GOOD GEAR. BETTER DAYS.</span><span>EST. FOR THE EVERYDAY</span><span>SCROLL TO EXPLORE ↓</span></div>
			</section>

			<section className="category-section page-gutter">
				<SectionTitle eyebrow={`THE LINEUP / 01—${String(collectionCards.length).padStart(2, '0')}`} title="Gear for the get-up-and-go." action={<Link className="text-link" to="/products">EXPLORE EVERYTHING <Icon name="arrow" size={16} /></Link>} />
				<div className="category-grid">{collectionCards.map((category) => <Link className="category-card" to={`/products?category=${encodeURIComponent(category.name)}`} key={category.id}>
					<ResponsiveImage src={category.image} alt="" srcSet={buildImageSrcSet(category.image)} sizes="(max-width: 220px) 100vw, 220px" width={220} height={140} />
					<span className="category-number">{category.number} / {String(collectionCards.length).padStart(2, '0')}</span><span className="category-card-copy"><span>{category.note}</span><strong>{category.name}</strong></span><span className="category-arrow"><Icon name="arrow" size={18} /></span>
				</Link>)}</div>
			</section>

			<section className="featured-section page-gutter">
				<SectionTitle eyebrow="THE GOOD STUFF / CUSTOMER FAVOURITES" title="Built for the long haul." action={<Link className="text-link" to="/products">SHOP ALL <Icon name="arrow" size={16} /></Link>} />
				<ProductGrid products={featured} />
			</section>

			<section className="editorial-band">
				<div className="editorial-photo"><ResponsiveImage src="/assets/golden-hour-tins.png" alt="Bulldozed field flask and shift gum ready for the day" sizes="100vw" width={600} height={400} priority /><span className="photo-caption">OUT THERE, DOING YOUR THING / 06:42 AM</span></div>
				<div className="editorial-copy"><Eyebrow>LESS TALK. MORE DO.</Eyebrow><h2>Ordinary<br />doesn’t get<br />the job done<span>.</span></h2><p>We make the small things that make a long day a little better. Thoughtful gear, real flavour, and nothing that gets in your way.</p><Link className="button button-light" to="/about">MEET BULLDOZED <Icon name="arrow" size={17} /></Link><span className="editorial-coordinate">19°04′ N / 72°52′ E</span></div>
			</section>

			<section className="new-arrivals-section page-gutter">
				<SectionTitle eyebrow="FRESH OFF THE LINE / 02—03" title="New to the kit." action={<Link className="text-link" to="/products?sort=newest">SEE WHAT'S NEW <Icon name="arrow" size={16} /></Link>} />
				<ProductGrid products={arrivals} />
			</section>

			<section className="standard-section" id="our-standard">
				<div className="standard-heading page-gutter"><Eyebrow>THE BULLDOZED STANDARD</Eyebrow><h2>Small details.<br />Big difference.</h2><p>No shortcuts. No unnecessary extras. Just considered essentials that earn their place in your day.</p></div>
				<div className="standard-points page-gutter">
					<div><span>01</span><Icon name="spark" size={22} /><h3>Made with intent.</h3><p>Every detail has a reason to be here. If it doesn't make the day better, it doesn't make the cut.</p></div>
					<div><span>02</span><Icon name="box" size={22} /><h3>Ready for real life.</h3><p>Easy to carry, built to use, and designed to fit into the routine you already have.</p></div>
					<div><span>03</span><Icon name="rotate" size={22} /><h3>Always moving forward.</h3><p>We keep listening, keep learning, and keep making the everyday a little less ordinary.</p></div>
				</div>
			</section>

			<section className="quote-section page-gutter"><div className="quote-stars">★★★★★</div><blockquote>“The small details are what make it. Feels like someone actually thought about the person carrying it.”</blockquote><div className="quote-byline"><span className="quote-avatar">AS</span><span><strong>ARJUN S.</strong><small>VERIFIED CUSTOMER · MUMBAI</small></span><span className="quote-count">01 / 03</span></div></section>

			<section className="newsletter-section page-gutter"><div><Eyebrow>NOTES FROM THE FIELD</Eyebrow><h2>Good things.<br /><span>Occasionally.</span></h2><p>New kit, field notes, and the occasional good idea. No noise.</p></div><NewsletterForm /></section>
		</div>
	);
}

export function NewsletterForm() {
	const [email, setEmail] = useState('');
	const [submitted, setSubmitted] = useState(false);
	const { notify } = useStore();
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSubmitted(true);
		notify('You’re on the list. Keep an eye on your inbox.');
	}
	return <form className="newsletter-form" onSubmit={submit}><label htmlFor="newsletter-email">YOUR EMAIL ADDRESS</label><div><input id="newsletter-email" type="email" placeholder="you@somewhere.com" value={email} onChange={(event) => setEmail(event.target.value)} required /><button type="submit" aria-label="Subscribe"><Icon name="arrow" size={19} /></button></div><small>{submitted ? 'You’re on the list. Nice.' : 'By subscribing, you agree to our privacy policy.'}</small></form>;
}

export function ProductsPage() {
	const { products, collections } = useStore();
	const [params, setParams] = useSearchParams();
	const [priceLimit, setPriceLimit] = useState(5000);
	const [minRating, setMinRating] = useState(0);
	const [inStockOnly, setInStockOnly] = useState(false);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const category = params.get('category') ?? '';
	const query = params.get('q') ?? '';
	const sort = params.get('sort') ?? 'featured';

	const shownProducts = useMemo(() => {
		const matched = products.filter((product) => {
			const text = `${product.name} ${product.description} ${product.category}`.toLowerCase();
			return (!query || text.includes(query.toLowerCase()))
				&& (!category || product.category === category)
				&& product.price <= priceLimit
				&& product.rating >= minRating
				&& (!inStockOnly || product.stock > 0);
		});
		if (sort === 'price-low') matched.sort((a, b) => a.price - b.price);
		if (sort === 'price-high') matched.sort((a, b) => b.price - a.price);
		if (sort === 'rating') matched.sort((a, b) => b.rating - a.rating);
		if (sort === 'newest') matched.sort((a, b) => Number(Boolean(b.newArrival)) - Number(Boolean(a.newArrival)));
		return matched;
	}, [products, query, category, priceLimit, minRating, inStockOnly, sort]);

	function updateCategory(value: string) {
		const next = new URLSearchParams(params);
		if (value) next.set('category', value);
		else next.delete('category');
		setParams(next);
	}
	const categoryHeading = category === 'Fuel' ? 'Shift fuel.'
		: category === 'Carry' ? 'Field gear.'
			: category === 'Bundles' ? 'Good together.'
				: category ? `${category}.` : 'The kit.';

	return <main className="catalog-page page-gutter">
		<div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><span>THE SHOP</span>{category && <><span>/</span><span>{category.toUpperCase()}</span></>}</div>
		<div className="catalog-heading"><div><Eyebrow>THE BULLDOZED LINEUP</Eyebrow><h1>{categoryHeading}</h1><p>Good gear for early starts, long shifts, and everything after.</p></div><span className="catalog-count">{shownProducts.length.toString().padStart(2, '0')} OBJECTS</span></div>
		<div className="catalog-toolbar"><button className="filter-toggle" type="button" onClick={() => setFiltersOpen(!filtersOpen)}><Icon name="grid" size={16} /> FILTERS <span>({Number(Boolean(category)) + Number(inStockOnly) + Number(minRating > 0)})</span></button><span className="catalog-result-count">{shownProducts.length} PRODUCTS</span><label className="sort-control">SORT BY<select value={sort} onChange={(event) => { const next = new URLSearchParams(params); next.set('sort', event.target.value); setParams(next); }}><option value="featured">Featured</option><option value="newest">Newest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="rating">Top rated</option></select></label></div>
		<div className={`catalog-layout ${filtersOpen ? 'filters-open' : ''}`}>
			<aside className="filter-panel">
				<div className="filter-group"><span className="filter-title">COLLECTION</span><button className={`filter-option ${!category ? 'active' : ''}`} onClick={() => updateCategory('')} type="button"><span>All products</span><span>{products.length.toString().padStart(2, '0')}</span></button>{collections.map((collection) => <button key={collection.id} className={`filter-option ${category === collection.name ? 'active' : ''}`} onClick={() => updateCategory(collection.name)} type="button"><span>{collection.name}</span><span>{collection.productCount.toString().padStart(2, '0')}</span></button>)}</div>
				<div className="filter-group"><label className="filter-title" htmlFor="price-filter">PRICE UP TO <span>{formatPrice(priceLimit)}</span></label><input id="price-filter" className="range-input" type="range" min="499" max="5000" step="100" value={priceLimit} onChange={(event) => setPriceLimit(Number(event.target.value))} /><div className="range-bounds"><span>₹499</span><span>₹5,000+</span></div></div>
				<div className="filter-group"><span className="filter-title">RATING</span>{[0, 4.5, 4.8].map((rating) => <label className="check-option" key={rating}><input type="radio" name="rating" checked={minRating === rating} onChange={() => setMinRating(rating)} /><span>{rating ? `${rating}+ stars` : 'Any rating'}</span></label>)}</div>
				<div className="filter-group"><label className="check-option"><input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} /><span>In stock only</span></label></div>
				<button className="clear-filters" type="button" onClick={() => { setPriceLimit(5000); setMinRating(0); setInStockOnly(false); updateCategory(''); }}>CLEAR ALL FILTERS</button>
			</aside>
			<div className="catalog-results">
				{query && <p className="search-result-label">SEARCH RESULTS FOR <strong>“{query}”</strong></p>}
				{shownProducts.length ? <ProductGrid products={shownProducts} /> : <div className="empty-state"><span className="empty-icon"><Icon name="search" size={26} /></span><h2>Nothing on this run.</h2><p>Try a different search or clear a couple of filters.</p><button className="button button-dark" type="button" onClick={() => { setPriceLimit(5000); setMinRating(0); setInStockOnly(false); setParams({}); }}>RESET FILTERS</button></div>}
			</div>
		</div>
	</main>;
}

export function ProductDetailPage() {
	const { productId } = useParams();
	const { products, addToCart, wishlist, toggleWishlist, loading: storeLoading } = useStore();
	const navigate = useNavigate();
	const [quantity, setQuantity] = useState(1);
	const [activeImage, setActiveImage] = useState('');
	const [lookupAttempt, setLookupAttempt] = useState(0);
	const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
	const [lookup, setLookup] = useState<{
		productId: string;
		attempt: number;
		status: 'found' | 'not-found' | 'error';
		error?: string;
	} | null>(null);
	const [buying, setBuying] = useState(false);
	const [buyNowError, setBuyNowError] = useState('');
	const listedProduct = products.find((item) => item.id === productId);

	useEffect(() => {
		if (!productId || storeLoading || listedProduct || fetchedProduct?.id === productId) return;
		let active = true;
		void apiRequest<{ product: Product }>(`/products/${encodeURIComponent(productId)}`)
			.then(({ product: fetchedProduct }) => {
				if (active) {
					setLookup({ productId, attempt: lookupAttempt, status: 'found' });
					setFetchedProduct(fetchedProduct);
				}
			})
			.catch((error: unknown) => {
				if (!active) return;
				if (error instanceof ApiError && error.status === 404) {
					setLookup({ productId, attempt: lookupAttempt, status: 'not-found' });
				} else {
					setLookup({
						productId,
						attempt: lookupAttempt,
						status: 'error',
						error: error instanceof Error ? error.message : 'The product could not be loaded.',
					});
				}
			});
		return () => { active = false; };
	}, [productId, storeLoading, listedProduct, fetchedProduct, lookupAttempt]);

	const matchingLookup = lookup && lookup.productId === productId && lookup.attempt === lookupAttempt ? lookup : null;
	const product = listedProduct ?? (fetchedProduct && fetchedProduct.id === productId ? fetchedProduct : null);
	if (storeLoading || (!product && !matchingLookup)) {
		return <main className="page-gutter checkout-empty" role="status">Loading product…</main>;
	}
	if (!product) {
		if (matchingLookup?.status === 'error') {
			return <main className="page-gutter checkout-empty"><div className="empty-state" role="alert"><h2>We couldn’t load this product.</h2><p>{matchingLookup.error}</p><button className="button button-dark" type="button" onClick={() => setLookupAttempt((attempt) => attempt + 1)}>TRY AGAIN <Icon name="arrow" size={17} /></button></div></main>;
		}
		return <NotFoundPage />;
	}
	const currentProduct = product;
	const productImages = currentProduct.images?.length ? currentProduct.images : [currentProduct.image];
	const image = productImages.includes(activeImage) ? activeImage : productImages[0];
	const saved = wishlist.includes(currentProduct.id);
	const related = products.filter((item) => item.id !== currentProduct.id && item.category === currentProduct.category).slice(0, 3);

	async function buyNow() {
		if (buying) return;
		setBuying(true);
		setBuyNowError('');
		try {
			if (await addToCart(currentProduct.id, quantity)) {
				navigate('/checkout');
			} else {
				setBuyNowError('This item could not be added. Please try again.');
			}
		} catch {
			setBuyNowError('This item could not be added. Please try again.');
		} finally {
			setBuying(false);
		}
	}

	return <main className="detail-page page-gutter">
		<div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><Link to="/products">THE SHOP</Link><span>/</span><span>{product.name.toUpperCase()}</span></div>
		<div className="product-detail-layout">
			<div className={`detail-gallery ${product.category === 'Carry' ? 'detail-gallery--carry' : ''}`}><div className={`detail-main-image ${product.category === 'Carry' ? 'detail-main-image--carry' : ''}`}><ResponsiveImage src={image} alt={product.name} srcSet={buildImageSrcSet(image)} sizes="(max-width: 660px) 100vw, 660px" width={660} height={660} /><span className="detail-image-index">BD / {product.sku}</span></div>{productImages.length > 1 && <div className="detail-thumbnails">{productImages.map((src, index) => <button key={src} className={image === src ? 'active' : ''} type="button" onClick={() => setActiveImage(src)} aria-label={`View product image ${index + 1}`}><ResponsiveImage src={src} alt="" srcSet={buildImageSrcSet(src)} sizes="(max-width: 80px) 100vw, 80px" width={80} height={80} /></button>)}</div>}</div>
			<div className="detail-info"><Eyebrow>{product.category.toUpperCase()} / OBJECT {product.sku.slice(-2)}</Eyebrow><h1>{product.name}</h1><div className="detail-rating"><span className="product-rating"><Icon name="star" size={15} /> {product.rating.toFixed(1)}</span><span>({product.reviews} field notes)</span></div><div className="detail-price">{formatPrice(product.price)} {product.compareAt && <><del>{formatPrice(product.compareAt)}</del><span className="detail-save">SAVE {Math.round((1 - product.price / product.compareAt) * 100)}%</span></>}</div><p className="detail-description">{product.description} Made to move with you, wherever the day leads.</p><div className="detail-stock"><span className={product.stock > 0 ? 'stock-dot' : 'stock-dot sold-out'} />{product.stock > 0 ? `${product.stock} READY TO GO` : 'CURRENTLY OUT OF STOCK'}</div><div className="detail-purchase"><div className="quantity-control"><button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} aria-label="Decrease quantity"><Icon name="minus" size={16} /></button><span>{quantity}</span><button type="button" onClick={() => setQuantity(Math.min(product.stock || 1, quantity + 1))} aria-label="Increase quantity"><Icon name="plus" size={16} /></button></div><button type="button" className="button button-dark detail-add" disabled={product.stock === 0} onClick={() => addToCart(product.id, quantity)}>ADD TO BAG — {formatPrice(product.price * quantity)} <Icon name="arrow" size={17} /></button><button type="button" className={`detail-save-button ${saved ? 'is-saved' : ''}`} aria-label={saved ? 'Remove from saved items' : 'Save item'} onClick={() => toggleWishlist(product.id)}><Icon name="heart" size={19} /></button></div><button type="button" className="detail-buy-now" disabled={product.stock === 0 || buying} onClick={() => { void buyNow(); }}>{buying ? 'ADDING TO BAG…' : 'BUY NOW'} <Icon name="arrow" size={15} /></button>{buyNowError && <p className="form-error" role="alert">{buyNowError}</p>}<div className="detail-perks"><div><Icon name="truck" size={18} /><span><strong>FREE DELIVERY</strong><small>On orders over ₹2,999</small></span></div><div><Icon name="shield" size={18} /><span><strong>BUILT TO LAST</strong><small>Quality, without shortcuts</small></span></div><div><Icon name="box" size={18} /><span><strong>PACKED WITH CARE</strong><small>Ready for the long haul</small></span></div></div><div className="detail-description-block"><details open><summary>THE DETAILS <Icon name="chevron" size={17} /></summary><p>{product.description} Thoughtfully designed for real routines and a little more room for the good stuff.</p></details><details><summary>SHIPPING & RETURNS <Icon name="chevron" size={17} /></summary><p>Free delivery on orders over ₹2,999. Standard delivery takes 3–6 working days. Unused items may be returned within 14 days.</p></details></div></div>
		</div>
		{related.length > 0 && <section className="related-products"><SectionTitle eyebrow="COMPLETE THE SETUP" title="Good together." /><ProductGrid products={related} /></section>}
	</main>;
}

export function CartPage() {
	const { cart, products, setQuantity, removeFromCart } = useStore();
	const lines = cart.map((line) => ({ ...line, product: products.find((product) => product.id === line.productId) })).filter((line) => line.product);
	const subtotal = lines.reduce((sum, line) => sum + line.product!.price * line.quantity, 0);
	const shipping = subtotal >= 2999 || subtotal === 0 ? 0 : 99;
	const tax = Math.round(subtotal * 0.05);
	const total = subtotal + shipping + tax;

	return <main className="cart-page page-gutter">
		<div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><span>YOUR BAG</span></div>
		<div className="cart-heading"><div><Eyebrow>THE GOOD STUFF</Eyebrow><h1>Your bag<span>.</span></h1></div><span>{lines.length.toString().padStart(2, '0')} ITEMS</span></div>
		{lines.length ? <div className="cart-layout"><div className="cart-items"><div className="cart-list-header"><span>PRODUCT</span><span>QUANTITY</span><span>TOTAL</span></div>{lines.map(({ product, quantity }) => product && <article className="cart-line" key={product.id}><Link to={`/products/${product.id}`} className="cart-line-image"><ResponsiveImage src={product.image} alt={product.name} srcSet={buildImageSrcSet(product.image)} sizes="(max-width: 60px) 100vw, 60px" width={60} height={60} /></Link><div className="cart-line-description"><span className="cart-line-category">{product.category} / {product.sku}</span><Link to={`/products/${product.id}`}>{product.name}</Link><span>{formatPrice(product.price)}</span><button type="button" onClick={() => removeFromCart(product.id)}><Icon name="trash" size={14} /> REMOVE</button></div><div className="quantity-control"><button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(product.id, quantity - 1)}><Icon name="minus" size={15} /></button><span>{quantity}</span><button type="button" aria-label="Increase quantity" onClick={() => setQuantity(product.id, Math.min(product.stock || quantity + 1, quantity + 1))}><Icon name="plus" size={15} /></button></div><strong className="cart-line-total">{formatPrice(product.price * quantity)}</strong></article>)}<div className="cart-return"><Link to="/products">← KEEP EXPLORING</Link><span>GOOD GEAR. BETTER DAYS.</span></div></div><aside className="order-summary"><Eyebrow>YOUR ORDER</Eyebrow><h2>Summary</h2><div className="summary-row"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div><div className="summary-row"><span>Shipping</span><span>{shipping === 0 ? 'On us' : formatPrice(shipping)}</span></div><div className="summary-row"><span>Estimated tax</span><span>{formatPrice(tax)}</span></div><div className="summary-total"><span>TOTAL</span><strong>{formatPrice(total)}</strong></div><p className="summary-note">Taxes included where applicable. Shipping calculated at checkout.</p><Link to="/checkout" className="button button-dark summary-checkout">CHECK OUT <Icon name="arrow" size={17} /></Link><div className="summary-assurance"><Icon name="shield" size={16} /> SECURE CHECKOUT <span>·</span> DEMO PAYMENT</div></aside></div> : <div className="empty-state cart-empty"><span className="empty-icon"><Icon name="bag" size={26} /></span><h2>Nothing in your bag. Yet.</h2><p>Good gear is just a browse away.</p><Link to="/products" className="button button-dark">FIND YOUR KIT <Icon name="arrow" size={17} /></Link></div>}
	</main>;
}

export function WishlistPage() {
	const { wishlist, products } = useStore();
	const saved = products.filter((product) => wishlist.includes(product.id));
	return <main className="saved-page page-gutter"><div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><span>SAVED KIT</span></div><div className="catalog-heading"><div><Eyebrow>FOR LATER, OR FOR SOMEONE ELSE</Eyebrow><h1>Saved kit<span>.</span></h1><p>The good stuff you’ve had your eye on.</p></div><span className="catalog-count">{saved.length.toString().padStart(2, '0')} SAVED</span></div>{saved.length ? <ProductGrid products={saved} /> : <div className="empty-state"><span className="empty-icon"><Icon name="heart" size={26} /></span><h2>Keep a little shortlist.</h2><p>Tap the heart on anything that catches your eye.</p><Link to="/products" className="button button-dark">BROWSE THE KIT <Icon name="arrow" size={17} /></Link></div>}</main>;
}

function emptyAddress(user: User | null, address?: Address): AddressInput {
	return {
		label: address?.label ?? '',
		name: address?.name ?? user?.name ?? '',
		phone: address?.phone ?? user?.phone ?? '',
		street: address?.street ?? '',
		city: address?.city ?? '',
		region: address?.region ?? '',
		postalCode: address?.postalCode ?? '',
		isPrimary: address?.isPrimary ?? false,
	};
}

export function CheckoutPage() {
	const { cart, products, user, addresses, refreshAddresses, createAddress, placeOrder, notify } = useStore();
	const navigate = useNavigate();
	const lines = cart.map((line) => ({ ...line, product: products.find((product) => product.id === line.productId) })).filter((line) => line.product);
	const [payment, setPayment] = useState<'demo' | 'cod'>('demo');
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState('');
	const [addressLoadError, setAddressLoadError] = useState('');
	const [selectedAddressId, setSelectedAddressId] = useState('');
	const initializedAddress = useRef(false);
	const [checkoutAddress, setCheckoutAddress] = useState<AddressInput>(() => emptyAddress(user));
	const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
	const subtotal = lines.reduce((sum, line) => sum + line.product!.price * line.quantity, 0);
	const shipping = subtotal >= 2999 || subtotal === 0 ? 0 : 99;
	const tax = Math.round(subtotal * 0.05);
	useEffect(() => {
		if (!user) return;
		let active = true;
		void refreshAddresses().then((loadedAddresses) => {
			if (!active || initializedAddress.current) return;
			const primaryAddress = loadedAddresses.find((address) => address.isPrimary) ?? loadedAddresses[0];
			if (primaryAddress) {
				setSelectedAddressId(primaryAddress.id);
				setCheckoutAddress(emptyAddress(user, primaryAddress));
			} else {
				setCheckoutAddress((current) => ({
					...current,
					name: current.name || user.name,
					phone: current.phone || user.phone,
				}));
			}
			initializedAddress.current = true;
		}).catch((loadError: unknown) => {
			if (active) setAddressLoadError(loadError instanceof Error ? loadError.message : 'Could not load your saved addresses.');
		});
		return () => { active = false; };
	}, [user, refreshAddresses]);
	if (!lines.length) return <main className="page-gutter checkout-empty"><div className="empty-state"><h2>Your bag is taking a breather.</h2><p>Add something to your kit before checking out.</p><Link to="/products" className="button button-dark">SHOP THE KIT <Icon name="arrow" size={17} /></Link></div></main>;
	if (!user) return <main className="page-gutter checkout-empty"><div className="empty-state"><h2>Sign in to finish checking out.</h2><p>Your guest bag will be added to your account after you sign in.</p><Link to="/login" className="button button-dark">SIGN IN TO CONTINUE <Icon name="arrow" size={17} /></Link><Link to="/register" className="text-link">CREATE AN ACCOUNT</Link></div></main>;

	function selectAddress(addressId: string) {
		setSelectedAddressId(addressId);
		if (!addressId) {
			setCheckoutAddress(emptyAddress(user));
			return;
		}
		const address = addresses.find((savedAddress) => savedAddress.id === addressId);
		if (!address) return;
		setCheckoutAddress(emptyAddress(user, address));
	}

	function changeCheckoutAddress(field: keyof Omit<AddressInput, 'isPrimary'>, value: string) {
		if (selectedAddressId) setSelectedAddressId('');
		setCheckoutAddress((current) => ({ ...current, [field]: value, isPrimary: false }));
	}

	async function submitOrder(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (submitting) return;
		setSubmitting(true);
		setError('');
		try {
			const order = await placeOrder({
				phone: checkoutAddress.phone,
				payment,
				address: {
					street: checkoutAddress.street,
					city: checkoutAddress.city,
					region: checkoutAddress.region,
					postalCode: checkoutAddress.postalCode,
				},
			}, idempotencyKey);
			let addressSaveError = '';
			if (!selectedAddressId) {
				try {
					await createAddress(checkoutAddress);
				} catch (saveError) {
					addressSaveError = saveError instanceof Error ? saveError.message : 'The address could not be saved.';
				}
			}
			notify(addressSaveError
				? `Order placed, but the address could not be saved: ${addressSaveError}`
				: selectedAddressId
					? payment === 'cod' ? 'Order placed — pay when it arrives.' : 'Demo order placed successfully.'
					: 'Order placed and delivery address saved.');
			navigate(`/order-confirmation/${order.id}`);
			setIdempotencyKey(crypto.randomUUID());
		} catch (submitError) {
			setError(submitError instanceof Error ? submitError.message : 'The order could not be placed.');
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<main className="checkout-page page-gutter">
			<div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><Link to="/cart">YOUR BAG</Link><span>/</span><span>CHECKOUT</span></div>
			<div className="checkout-heading"><Eyebrow>ONE LAST THING</Eyebrow><h1>Let’s get it<br />to your door<span>.</span></h1><p>Demo checkout — no payment will be collected.</p></div>
			{error && <div className="form-error" role="alert">{error}</div>}
			<form className="checkout-layout" onSubmit={submitOrder}>
				<div className="checkout-fields">
					<section className="checkout-section">
						<div className="checkout-section-heading"><span>01</span><div><h2>Your details</h2><p>Verified account details are used for this order.</p></div></div>
						<div className="checkout-field-grid">
							<label>FULL NAME<input value={user.name} readOnly /></label>
							<label>EMAIL ADDRESS<input type="email" value={user.email} readOnly /></label>
						</div>
					</section>
					<section className="checkout-section">
						<div className="checkout-section-heading"><span>02</span><div><h2>Delivery address</h2><p>Where should we send your kit?</p></div></div>
						{addressLoadError && <div className="form-error" role="alert">{addressLoadError}</div>}
						{addresses.length > 0 && <label className="checkout-saved-address">SAVED ADDRESS<select value={selectedAddressId} onChange={(event) => selectAddress(event.target.value)}><option value="">Enter a new address</option>{addresses.map((address) => <option value={address.id} key={address.id}>{address.label}{address.isPrimary ? ' (Primary)' : ''} — {address.street}, {address.city}</option>)}</select></label>}
						<p className="checkout-address-save-note">{selectedAddressId ? 'Selected saved address. Choose “Enter a new address” to add another.' : 'This address will be saved to your account after your order. Give it a label below.'}</p>
						<div className="checkout-field-grid"><AddressFields value={checkoutAddress} onChange={changeCheckoutAddress} /></div>
					</section>
					<section className="checkout-section">
						<div className="checkout-section-heading"><span>03</span><div><h2>Payment</h2><p>Pick a demo payment option.</p></div></div>
						<label className={`payment-option ${payment === 'demo' ? 'selected' : ''}`}><input type="radio" name="payment" value="demo" checked={payment === 'demo'} onChange={() => setPayment('demo')} /><span className="payment-radio" /><span><strong>Demo payment</strong><small>No payment details are collected or stored.</small></span><span className="payment-mark">DEMO</span></label>
						<label className={`payment-option ${payment === 'cod' ? 'selected' : ''}`}><input type="radio" name="payment" value="cod" checked={payment === 'cod'} onChange={() => setPayment('cod')} /><span className="payment-radio" /><span><strong>Pay on delivery</strong><small>Payment collection is not enabled in this demo.</small></span><Icon name="box" size={19} /></label>
					</section>
					<label className="terms-check"><input type="checkbox" required /><span>I agree to the <Link to="/terms">terms of service</Link> and understand this is a demo order.</span></label>
				</div>
				<aside className="order-summary checkout-summary">
					<Eyebrow>YOUR KIT</Eyebrow><h2>Order summary <span>{lines.length}</span></h2>
					<div className="checkout-products">{lines.map(({ product, quantity }) => product && <div className="checkout-product" key={product.id}><div className="checkout-product-image"><ResponsiveImage src={product.image} alt="" srcSet={buildImageSrcSet(product.image)} sizes="(max-width: 50px) 100vw, 50px" width={50} height={50} /><span>{quantity}</span></div><span>{product.name}</span><strong>{formatPrice(product.price * quantity)}</strong></div>)}</div>
					<div className="summary-row"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
					<div className="summary-row"><span>Delivery</span><span>{shipping === 0 ? 'On us' : formatPrice(shipping)}</span></div>
					<div className="summary-row"><span>Estimated tax</span><span>{formatPrice(tax)}</span></div>
					<div className="summary-total"><span>TOTAL</span><strong>{formatPrice(subtotal + shipping + tax)}</strong></div>
					<button className="button button-dark summary-checkout" type="submit" disabled={submitting}>{submitting ? 'PLACING ORDER…' : 'PLACE DEMO ORDER'} <Icon name="arrow" size={17} /></button>
					<p className="demo-checkout-note"><Icon name="shield" size={15} /> NO REAL PAYMENT WILL BE TAKEN</p>
				</aside>
			</form>
		</main>
	);
}

export function OrderConfirmationPage() {
	const { orderId } = useParams();
	const { order, loading } = useOrder(orderId);
	if (loading) return <main className="page-gutter checkout-empty" role="status">Loading your order…</main>;
	if (!order) return <NotFoundPage />;
	return <main className="confirmation-page page-gutter"><div className="confirmation-check"><Icon name="check" size={32} /></div><Eyebrow>ALL SET / ORDER {order.number}</Eyebrow><h1>Good things<br />are on their way<span>.</span></h1><p className="confirmation-lede">Thanks, {order.customer.name.split(' ')[0]}. Your demo order is in the books. We’d be getting your kit ready right about now.</p><div className="confirmation-details"><span>ORDER TOTAL</span><strong>{formatPrice(order.total)}</strong><span>DELIVERY TO</span><strong>{order.address.city}, {order.address.region} {order.address.postalCode}</strong></div><div className="confirmation-actions"><Link to={`/orders/${order.id}/invoice`} className="button button-dark">VIEW INVOICE <Icon name="arrow" size={17} /></Link><Link to="/products" className="button button-outline">BACK TO THE SHOP</Link></div></main>;
}

export function InvoicePage() {
	const { orderId } = useParams();
	const { order, loading } = useOrder(orderId);
	if (loading) return <main className="page-gutter checkout-empty" role="status">Loading your invoice…</main>;
	if (!order) return <NotFoundPage />;
	return <main className="invoice-page page-gutter"><div className="invoice-actions"><Link to="/account">← ACCOUNT</Link><button type="button" className="button button-dark" onClick={() => window.print()}><Icon name="download" size={16} /> PRINT / SAVE PDF</button></div><article className="invoice-document"><div className="invoice-topline"><span>BULLDOZED SUPPLY CO.</span><span>DEMO INVOICE · NOT A TAX INVOICE</span></div><div className="invoice-heading"><div><Eyebrow>THANKS FOR THE ORDER</Eyebrow><h1>Invoice<span>.</span></h1></div><div className="invoice-number"><span>INVOICE NUMBER</span><strong>INV-{order.number.slice(-5)}</strong><span>DATE ISSUED</span><strong>{new Date(order.createdAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}</strong></div></div><div className="invoice-address"><div><span>BILLED TO</span><strong>{order.customer.name}</strong><p>{order.customer.email}<br />{order.customer.phone}</p></div><div><span>DELIVER TO</span><strong>{order.address.street}</strong><p>{order.address.city}, {order.address.region}<br />{order.address.postalCode}, India</p></div></div><table className="invoice-table"><thead><tr><th>ITEM DESCRIPTION</th><th>QTY</th><th>UNIT PRICE</th><th>AMOUNT</th></tr></thead><tbody>{order.items.map((item) => <tr key={item.productId}><td>{item.name}</td><td>{item.quantity}</td><td>{formatPrice(item.price)}</td><td>{formatPrice(item.price * item.quantity)}</td></tr>)}</tbody></table><div className="invoice-totals"><div><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div><div><span>Delivery</span><span>{order.shipping ? formatPrice(order.shipping) : 'On us'}</span></div><div><span>Tax (estimated)</span><span>{formatPrice(order.tax)}</span></div><div className="invoice-grand-total"><strong>Order total</strong><strong>{formatPrice(order.total)}</strong></div></div><div className="invoice-thanks"><span>GOOD GEAR. BETTER DAYS.</span><p>This invoice is generated by a frontend demonstration. No payment has been processed.</p></div></article></main>;
}

function useOrder(orderId: string | undefined) {
	const { orders, user, loading: sessionLoading } = useStore();
	const cachedOrder = orders.find((item) => item.id === orderId);
	const [request, setRequest] = useState<{ id: string; userId: string; order: Order | null } | null>(null);

	useEffect(() => {
		if (!orderId || sessionLoading || !user || cachedOrder) return;
		let active = true;
		const requestedOrderId = orderId;
		const requestedUserId = user.id;
		const route = user.role === 'admin' ? '/admin/orders' : '/orders';
		void apiRequest<{ order: Order }>(`${route}/${encodeURIComponent(orderId)}`)
			.then((result) => {
				if (active) setRequest({ id: requestedOrderId, userId: requestedUserId, order: result.order });
			})
			.catch(() => {
				if (active) setRequest({ id: requestedOrderId, userId: requestedUserId, order: null });
			});
		return () => { active = false; };
	}, [orderId, sessionLoading, user, cachedOrder]);

	const matchingRequest = request && request.id === orderId && request.userId === user?.id ? request : null;
	return {
		order: cachedOrder ?? matchingRequest?.order ?? null,
		loading: sessionLoading || (!cachedOrder && Boolean(orderId && user) && !matchingRequest),
	};
}

export function AuthPage({ mode = 'login' }: { mode?: 'login' | 'register' | 'admin' | 'reset' }) {
	const [phase, setPhase] = useState<'form' | 'otp' | 'reset-code'>('form');
	const [error, setError] = useState('');
	const [pendingAccount, setPendingAccount] = useState({ name: '', email: '', phone: '' });
	const [busy, setBusy] = useState(false);
	const { login, requestRegistrationCode, resendRegistrationCode, verifyRegistrationCode, requestPasswordReset, resetPassword, signOut, notify } = useStore();
	const navigate = useNavigate();

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy) return;
		setError('');
		const data = new FormData(event.currentTarget);
		setBusy(true);
		if (mode === 'register') {
			if (data.get('password') !== data.get('confirmPassword')) {
				setError('Those passwords don’t match. Give it another go.');
				setBusy(false);
				return;
			}
			const account = {
				name: String(data.get('name')),
				email: String(data.get('email')),
				phone: String(data.get('phone')),
			};
			try {
				await requestRegistrationCode({ ...account, password: String(data.get('password')) });
				setPendingAccount(account);
				setPhase('otp');
			} catch (requestError) {
				setError(requestError instanceof Error ? requestError.message : 'Could not request an email code.');
			} finally {
				setBusy(false);
			}
			return;
		}
		const email = String(data.get('email'));
		try {
			if (mode === 'reset') {
				await requestPasswordReset(email);
				setPendingAccount({ name: '', email, phone: '' });
				setPhase('reset-code');
				return;
			}
			const authenticatedUser = await login(email, String(data.get('password')), mode === 'admin');
			if (mode === 'admin' && authenticatedUser.role !== 'admin') {
				await signOut();
				setError('Email or password is incorrect.');
				return;
			}
			notify('You’re signed in.');
			navigate(mode === 'admin' ? '/admin/dashboard' : '/account');
		} catch (loginError) {
			setError(loginError instanceof Error ? loginError.message : 'Sign in failed.');
		} finally {
			setBusy(false);
		}
	}

	async function verifyOtp(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setError('');
		const data = new FormData(event.currentTarget);
		const code = String(data.get('otp'));
		try {
			if (phase === 'reset-code') {
				const password = String(data.get('password'));
				if (password !== data.get('confirmPassword')) {
					setError('Those passwords don’t match.');
					return;
				}
				await resetPassword(pendingAccount.email, code, password);
				notify('Password updated. Sign in with your new password.');
				navigate('/login');
				return;
			}
			await verifyRegistrationCode(pendingAccount.email, code);
			notify('Email verified. You’re in.');
			navigate('/account');
		} catch (verifyError) {
			setError(verifyError instanceof Error ? verifyError.message : 'The code could not be verified.');
		} finally {
			setBusy(false);
		}
	}

	const showOtp = phase !== 'form';
	const title = mode === 'register' ? <>Join the<br />crew<span>.</span></> : mode === 'admin' ? <>Admin<br />access<span>.</span></> : mode === 'reset' ? <>Reset your<br />password<span>.</span></> : <>Welcome<br />back<span>.</span></>;
	return <main className="auth-page"><div className="auth-visual"><img src="/assets/golden-hour-tins.png" alt="" /><div className="auth-visual-copy"><span>MADE FOR THE LONG HAUL</span><strong>Build bold.<br />Move forward.</strong><small>BULLDOZED / 001</small></div></div><div className="auth-panel"><Link className="auth-back" to="/">← BACK TO THE SHOP</Link><div className="auth-form-wrap">{showOtp ? <><Eyebrow>{phase === 'otp' ? 'ONE MORE STEP' : 'ACCOUNT RECOVERY'}</Eyebrow><h1>Check your<br />inbox<span>.</span></h1><p>We’ve sent a 6-digit code to {pendingAccount.email}. Enter it to continue.</p>{error && <div className="form-error" role="alert">{error}</div>}<form className="auth-form" onSubmit={verifyOtp}><label>6-DIGIT CODE<input name="otp" type="text" inputMode="numeric" minLength={6} maxLength={6} pattern="[0-9]{6}" autoComplete="one-time-code" placeholder="· · · · · ·" required /></label>{phase === 'reset-code' && <><label>NEW PASSWORD<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label><label>CONFIRM NEW PASSWORD<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label></>}<button className="button button-dark auth-submit" type="submit" disabled={busy}>{busy ? 'PLEASE WAIT…' : phase === 'reset-code' ? 'RESET PASSWORD' : 'VERIFY EMAIL'} <Icon name="arrow" size={17} /></button></form>{phase === 'otp' && <button className="auth-switch" type="button" onClick={async () => { try { await resendRegistrationCode(pendingAccount.email); notify('If the registration is still pending, a new code is on its way.'); } catch (resendError) { setError(resendError instanceof Error ? resendError.message : 'Could not resend the code.'); } }}>RESEND CODE</button>}<button className="auth-switch" type="button" onClick={() => setPhase('form')}>USE A DIFFERENT EMAIL</button></> : <><Eyebrow>{mode === 'admin' ? 'STAFF ACCESS / SECURE SIGN IN' : mode === 'register' ? 'START SOMETHING GOOD' : mode === 'reset' ? 'ACCOUNT RECOVERY' : 'GOOD TO HAVE YOU BACK'}</Eyebrow><h1>{title}</h1><p>{mode === 'register' ? 'Create your account and keep all your kit in one place.' : mode === 'admin' ? 'Administrator accounts are provisioned by the store owner.' : mode === 'reset' ? 'Enter your email and we’ll send a one-time reset code if an account matches.' : 'Sign in to check on your orders and saved kit.'}</p>{error && <div className="form-error" role="alert">{error}</div>}<form className="auth-form" onSubmit={submit}>{mode === 'register' && <><label>YOUR NAME<input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label><label>PHONE NUMBER<input name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={24} required /></label></>}<label>EMAIL ADDRESS<input name="email" type="email" autoComplete="email" required /></label>{mode !== 'reset' && <label>PASSWORD<input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 12 : undefined} maxLength={72} required /></label>}{mode === 'register' && <label>CONFIRM PASSWORD<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>}<button className="button button-dark auth-submit" type="submit" disabled={busy}>{busy ? 'PLEASE WAIT…' : mode === 'register' ? 'CREATE ACCOUNT' : mode === 'reset' ? 'SEND RESET CODE' : mode === 'admin' ? 'SIGN IN' : 'SIGN IN'} <Icon name="arrow" size={17} /></button></form><p className="auth-disclaimer">Passwords are stored as salted hashes. One-time codes expire after 5 minutes.</p>{mode === 'login' && <p className="auth-switch-copy"><Link to="/forgot-password">Forgot your password?</Link></p>}{mode !== 'admin' && mode !== 'reset' && <p className="auth-switch-copy">{mode === 'register' ? 'Already part of the crew?' : 'New around here?'} <Link to={mode === 'register' ? '/login' : '/register'}>{mode === 'register' ? 'Sign in' : 'Create an account'}</Link></p>}{(mode === 'admin' || mode === 'reset') && <Link className="auth-switch-copy auth-customer-link" to="/login">← CUSTOMER SIGN IN</Link>}</>}</div></div></main>;
}

export function AccountPage() {
	const {
		user,
		orders,
		addresses,
		signOut,
		notify,
		updateProfile,
		requestEmailChange,
		verifyEmailChange,
		refreshAddresses,
		createAddress,
		updateAddress,
		setPrimaryAddress: makePrimaryAddress,
		deleteAddress,
	} = useStore();
	const navigate = useNavigate();
	const [profileEditing, setProfileEditing] = useState(false);
	const [profileBusy, setProfileBusy] = useState(false);
	const [profileError, setProfileError] = useState('');
	const [emailStep, setEmailStep] = useState<'view' | 'request' | 'verify'>('view');
	const [emailDraft, setEmailDraft] = useState(user?.email ?? '');
	const [pendingEmail, setPendingEmail] = useState('');
	const [emailBusy, setEmailBusy] = useState(false);
	const [emailError, setEmailError] = useState('');
	const [addressFormOpen, setAddressFormOpen] = useState(false);
	const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
	const [addressBusy, setAddressBusy] = useState(false);
	const [addressError, setAddressError] = useState('');
	const [addressDraft, setAddressDraft] = useState<AddressInput>(() => emptyAddress(user));

	useEffect(() => {
		if (!user) return;
		let active = true;
		void refreshAddresses().catch((error: unknown) => {
			if (active) setAddressError(error instanceof Error ? error.message : 'Could not load your saved addresses.');
		});
		return () => { active = false; };
	}, [user, refreshAddresses]);

	if (!user) return <main className="page-gutter account-signin"><div className="empty-state"><h2>Your kit, all in one place.</h2><p>Sign in to see your orders and saved details.</p><Link to="/login" className="button button-dark">SIGN IN <Icon name="arrow" size={16} /></Link></div></main>;

	const editingAddress = addresses.find((address) => address.id === editingAddressId);

	function openAddressForm(address?: Address) {
		setEditingAddressId(address?.id ?? null);
		setAddressDraft(emptyAddress(user, address));
		setAddressFormOpen(true);
		setAddressError('');
	}

	async function saveProfile(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setProfileBusy(true);
		setProfileError('');
		const formData = new FormData(event.currentTarget);
		try {
			await updateProfile({
				name: String(formData.get('name')),
				phone: String(formData.get('phone')),
			});
			setProfileEditing(false);
			notify('Your details have been updated.');
		} catch (error) {
			setProfileError(error instanceof Error ? error.message : 'Could not update your details.');
		} finally {
			setProfileBusy(false);
		}
	}

	async function submitEmailChange(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setEmailBusy(true);
		setEmailError('');
		try {
			const email = emailDraft.trim();
			await requestEmailChange(email);
			setPendingEmail(email);
			setEmailStep('verify');
		} catch (error) {
			setEmailError(error instanceof Error ? error.message : 'Could not send a verification code.');
		} finally {
			setEmailBusy(false);
		}
	}

	async function verifyChangedEmail(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setEmailBusy(true);
		setEmailError('');
		const formData = new FormData(event.currentTarget);
		try {
			await verifyEmailChange(pendingEmail, String(formData.get('code')));
			setEmailDraft(pendingEmail);
			setEmailStep('view');
			notify('Your email address has been verified and updated.');
		} catch (error) {
			setEmailError(error instanceof Error ? error.message : 'Could not verify your email address.');
		} finally {
			setEmailBusy(false);
		}
	}

	async function saveAddress(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setAddressBusy(true);
		setAddressError('');
		try {
			if (editingAddressId) await updateAddress(editingAddressId, addressDraft);
			else await createAddress(addressDraft);
			setAddressFormOpen(false);
			setEditingAddressId(null);
			notify(editingAddressId ? 'Your address has been updated.' : 'Address saved to your account.');
		} catch (error) {
			setAddressError(error instanceof Error ? error.message : 'Could not save your address.');
		} finally {
			setAddressBusy(false);
		}
	}

	async function makeAddressPrimary(address: Address) {
		setAddressError('');
		try {
			await makePrimaryAddress(address.id);
			notify(`${address.label} is now your primary address.`);
		} catch (error) {
			setAddressError(error instanceof Error ? error.message : 'Could not change your primary address.');
		}
	}

	async function removeAddress(address: Address) {
		setAddressError('');
		try {
			await deleteAddress(address.id);
			if (editingAddressId === address.id) {
				setAddressFormOpen(false);
				setEditingAddressId(null);
			}
			notify('Address removed from your account.');
		} catch (error) {
			setAddressError(error instanceof Error ? error.message : 'Could not remove your address.');
		}
	}

	async function handleSignOut() {
		try {
			await signOut();
			notify('You’re signed out.');
			navigate('/');
		} catch (error) {
			notify(error instanceof Error ? error.message : 'Could not sign out securely.');
		}
	}
	return (
		<main className="account-page page-gutter">
			<div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><span>YOUR ACCOUNT</span></div>
			<div className="account-welcome">
				<div><Eyebrow>GOOD TO HAVE YOU HERE</Eyebrow><h1>Hey, {user.name.split(' ')[0]}<span>.</span></h1><p>Your details, orders, and the kit you saved.</p></div>
				<button className="text-button" type="button" onClick={() => { void handleSignOut(); }}>SIGN OUT <Icon name="arrow" size={15} /></button>
			</div>
			<div className="account-grid">
				<section className="account-card">
					<div className="account-card-heading"><Icon name="user" size={19} /><h2>Your details</h2></div>
					{profileEditing ? (
						<form className="account-form" onSubmit={(event) => { void saveProfile(event); }}>
							{profileError && <div className="form-error" role="alert">{profileError}</div>}
							<label>YOUR NAME<input name="name" autoComplete="name" minLength={2} maxLength={100} defaultValue={user.name} required /></label>
							<label>PHONE NUMBER<input name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={24} defaultValue={user.phone} required /></label>
							<div className="account-form-actions">
								<button className="button button-dark" type="submit" disabled={profileBusy}>{profileBusy ? 'SAVING…' : 'SAVE DETAILS'}</button>
								<button className="text-button" type="button" onClick={() => { setProfileEditing(false); setProfileError(''); }}>CANCEL</button>
							</div>
						</form>
					) : (
						<>
							<span className="account-detail-label">NAME</span><p>{user.name}</p>
							<span className="account-detail-label">PHONE</span><p>{user.phone || 'Add a phone number'}</p>
							<button className="account-edit-button" type="button" onClick={() => setProfileEditing(true)}>EDIT NAME & PHONE <Icon name="arrow" size={14} /></button>
						</>
					)}
					<div className="account-email-section">
						<span className="account-detail-label">EMAIL</span><p>{user.email}</p>
						{emailStep === 'view' ? (
							<button className="account-edit-button" type="button" onClick={() => { setEmailDraft(user.email); setEmailError(''); setEmailStep('request'); }}>CHANGE EMAIL <Icon name="arrow" size={14} /></button>
						) : emailStep === 'request' ? (
							<form className="account-form" onSubmit={(event) => { void submitEmailChange(event); }}>
								{emailError && <div className="form-error" role="alert">{emailError}</div>}
								<label>NEW EMAIL ADDRESS<input type="email" autoComplete="email" value={emailDraft} onChange={(event) => setEmailDraft(event.target.value)} required /></label>
								<p className="account-form-note">We’ll send a one-time code to the new address. Your current email stays active until you verify it.</p>
								<div className="account-form-actions">
									<button className="button button-dark" type="submit" disabled={emailBusy}>{emailBusy ? 'SENDING…' : 'SEND VERIFICATION CODE'}</button>
									<button className="text-button" type="button" onClick={() => { setEmailStep('view'); setEmailError(''); }}>CANCEL</button>
								</div>
							</form>
						) : (
							<form className="account-form" onSubmit={(event) => { void verifyChangedEmail(event); }}>
								{emailError && <div className="form-error" role="alert">{emailError}</div>}
								<p className="account-form-note">Enter the 6-digit code sent to <strong>{pendingEmail}</strong>. It expires in 5 minutes.</p>
								<label>VERIFICATION CODE<input name="code" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} pattern="[0-9]{6}" required /></label>
								<div className="account-form-actions">
									<button className="button button-dark" type="submit" disabled={emailBusy}>{emailBusy ? 'VERIFYING…' : 'VERIFY NEW EMAIL'}</button>
									<button className="text-button" type="button" onClick={() => { setEmailStep('request'); setEmailError(''); }}>CHANGE ADDRESS</button>
								</div>
							</form>
						)}
					</div>
				</section>
				<section className="account-card account-orders">
					<div className="account-card-heading"><Icon name="box" size={19} /><h2>Your orders</h2><span>{orders.length.toString().padStart(2, '0')}</span></div>
					{orders.length ? <div className="account-order-list">{orders.map((order) => <div className="account-order" key={order.id}><div><strong>{order.number}</strong><span>{new Date(order.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })} · {order.items.length} items</span></div><div><strong>{formatPrice(order.total)}</strong><span className={`order-status order-status--${order.status.toLowerCase()}`}>{order.status}</span></div><Link to={`/orders/${order.id}/invoice`} aria-label={`View invoice for ${order.number}`}><Icon name="arrow" size={16} /></Link></div>)}</div> : <div className="account-no-orders"><p>No orders yet. Your next favourite is out there.</p><Link to="/products" className="text-link">FIND YOUR KIT <Icon name="arrow" size={15} /></Link></div>}
				</section>
				<section className="account-card account-addresses">
					<div className="account-card-heading"><Icon name="truck" size={19} /><h2>Your addresses</h2><span>{addresses.length.toString().padStart(2, '0')}</span></div>
					<p className="account-address-intro">Save delivery addresses so they’re easy to find and update.</p>
					{addressError && <div className="form-error" role="alert">{addressError}</div>}
					{addresses.length ? <div className="account-address-list">{addresses.map((address) => (
						<article className="account-address" key={address.id}>
							<div className="account-address-heading"><strong>{address.label}{address.isPrimary && <span className="primary-address-badge">PRIMARY</span>}</strong><span>{address.name} · {address.phone}</span></div>
							<p>{address.street}<br />{address.city}, {address.region} {address.postalCode}</p>
							<div className="account-address-actions">
								<button className="account-edit-button" type="button" onClick={() => openAddressForm(address)}>EDIT <Icon name="arrow" size={14} /></button>
								{!address.isPrimary && <button className="account-edit-button" type="button" onClick={() => { void makeAddressPrimary(address); }}>MAKE PRIMARY</button>}
								<button className="account-edit-button account-delete-button" type="button" onClick={() => { void removeAddress(address); }}>REMOVE</button>
							</div>
						</article>
					))}</div> : <p className="account-address-empty">No saved addresses yet.</p>}
					{addressFormOpen ? (
						<form key={editingAddressId ?? 'new-address'} className="account-form account-address-form" onSubmit={(event) => { void saveAddress(event); }}>
							<h3>{editingAddress ? 'Edit address' : 'Add an address'}</h3>
							<AddressFields value={addressDraft} onChange={(field, value) => setAddressDraft((current) => ({ ...current, [field]: value }))} />
							<div className="account-form-actions">
								<button className="button button-dark" type="submit" disabled={addressBusy}>{addressBusy ? 'SAVING…' : editingAddress ? 'SAVE ADDRESS' : 'ADD ADDRESS'}</button>
								<button className="text-button" type="button" onClick={() => { setAddressFormOpen(false); setEditingAddressId(null); setAddressError(''); }}>CANCEL</button>
							</div>
						</form>
					) : <button className="account-edit-button" type="button" onClick={() => openAddressForm()}>ADD ADDRESS <Icon name="plus" size={14} /></button>}
				</section>
				<section className="account-card account-saved"><div className="account-card-heading"><Icon name="heart" size={19} /><h2>Saved kit</h2></div><p>Keep a shortlist of things you like.</p><Link to="/wishlist" className="account-edit-button">SEE SAVED ITEMS <Icon name="arrow" size={14} /></Link></section>
			</div>
		</main>
	);
}

export function ContentPage({ type }: { type: 'about' | 'contact' | 'privacy' | 'terms' }) {
	const isContact = type === 'contact';
	const title = type === 'about' ? 'The everyday deserves better.' : isContact ? 'We’re all ears.' : type === 'privacy' ? 'Privacy, plainly.' : 'The fine print.';
	const { notify } = useStore();
	return <main className={`content-page page-gutter content-page--${type}`}><div className="breadcrumb"><Link to="/">HOME</Link><span>/</span><span>{type.toUpperCase()}</span></div><div className="content-page-heading"><Eyebrow>{isContact ? 'SAY HELLO / WE’RE REAL PEOPLE' : 'BULLDOZED SUPPLY CO.'}</Eyebrow><h1>{title}</h1><p>{isContact ? 'Questions about your kit, an order, or just want to say hey? We’re listening.' : 'Thoughtful essentials for long days, early starts, and everything in between.'}</p></div>{isContact ? <div className="contact-layout"><div className="contact-details"><span>EMAIL</span><a href="mailto:hello@bulldozed.com">hello@bulldozed.com</a><span>RESPONSE TIME</span><p>Usually within one working day.</p><span>THE SHORT VERSION</span><p>We're a small team and we read every message. No bots, no runaround.</p></div><form className="contact-form" onSubmit={(event) => { event.preventDefault(); event.currentTarget.reset(); notify('Thanks for reaching out. We’ll be in touch soon.'); }}><label>YOUR NAME<input name="name" autoComplete="name" required /></label><label>EMAIL ADDRESS<input name="email" type="email" autoComplete="email" required /></label><label>WHAT’S ON YOUR MIND?<textarea name="message" rows={5} required /></label><button className="button button-dark" type="submit">SEND YOUR NOTE <Icon name="arrow" size={17} /></button><p>This is a frontend demo; the message won’t be sent to a support inbox.</p></form></div> : <div className="content-body"><p>Bulldozed started with a simple idea: everyday essentials can do a little more. We make considered, practical goods for people who are out there, putting in the hours, and getting on with it.</p><h2>Made with intent.</h2><p>Every product in the lineup is designed around the way real days work. Easy to reach, easy to carry, and made to be part of the routine — not another thing to think about.</p><h2>No unnecessary extras.</h2><p>We value honest product information, straightforward service, and gear that earns its place. If you have a question, you can reach a real person at <a href="mailto:hello@bulldozed.com">hello@bulldozed.com</a>.</p><div className="content-callout"><span>GOOD GEAR.</span><strong>BETTER DAYS.</strong></div><p className="policy-note">This frontend demonstration stores account details, saved addresses, and orders through its secure store API; it does not collect or process payment details.</p></div>}</main>;
}

export function NotFoundPage() {
	return <main className="not-found-page page-gutter"><Eyebrow>404 / WRONG TURN</Eyebrow><h1>Nothing to<br />see here<span>.</span></h1><p>This page might have moved on. Let’s get you back to the good stuff.</p><Link to="/" className="button button-dark">BACK TO THE START <Icon name="arrow" size={17} /></Link></main>;
}
