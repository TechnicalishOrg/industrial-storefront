import { useState } from 'react';

type ResponsiveImageProps = {
	src: string;
	alt?: string;
	srcSet?: Record<number, string>;
	sizes?: string;
	className?: string;
	loading?: 'eager' | 'lazy';
	width?: number;
	height?: number;
	decoding?: 'async' | 'auto' | 'sync';
	priority?: boolean;
	placeholderColor?: string;
	onLoad?: () => void;
	onError?: () => void;
};

const BROKEN_IMAGE_SVG = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'%3E%3Crect width='200' height='200' fill='%23e7e8e3'/%3E%3Cpath d='M60 60h80v80H60z' fill='%23dfe1dc'/%3E%3Cpath d='M70 70h60v60H70z' fill='%23e0e1dc'/%3E%3Ctext x='100' y='105' font-family='Arial, sans-serif' font-size='12' fill='%23858b86' text-anchor='middle'%3EImage unavailable%3C/text%3E%3C/svg%3E`;

export function ResponsiveImage({
	src,
	alt = '',
	srcSet,
	sizes,
	className = '',
	loading = 'lazy',
	width,
	height,
	decoding = 'async',
	priority = false,
	placeholderColor = '#f0f0eb',
	onLoad,
	onError,
}: ResponsiveImageProps) {
	const [isLoaded, setIsLoaded] = useState(false);
	const [hasError, setHasError] = useState(false);

	const handleLoad = () => {
		setIsLoaded(true);
		onLoad?.();
	};

	const handleError = () => {
		setHasError(true);
		onError?.();
	};

	const srcSetString = srcSet
		? Object.entries(srcSet)
				.sort(([a], [b]) => Number(a) - Number(b))
				.map(([w, url]) => `${url} ${w}w`)
				.join(', ')
		: undefined;

	const displaySrc = hasError ? BROKEN_IMAGE_SVG : src;

	return (
		<img
			src={displaySrc}
			srcSet={srcSetString}
			sizes={sizes}
			alt={alt}
			loading={hasError || priority ? 'eager' : loading}
			decoding={decoding}
			width={width}
			height={height}
			className={`responsive-image ${className}`.trim()}
			style={{
				background: hasError || isLoaded ? 'transparent' : placeholderColor,
				opacity: hasError ? 0.6 : isLoaded ? 1 : 0,
				transition: 'opacity 0.2s ease',
			}}
			onLoad={handleLoad}
			onError={handleError}
		/>
	);
}