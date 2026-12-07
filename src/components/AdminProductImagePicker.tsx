import { Icon } from './Icons';

export type ProductImageChoice = {
	url: string;
	label: string;
};

const maximumImages = 10;

export default function AdminProductImagePicker({
	selectedImages,
	choices,
	onAdd,
	onRemove,
	onMove,
	onUpload,
}: {
	selectedImages: string[];
	choices: ProductImageChoice[];
	onAdd: (url: string) => void;
	onRemove: (url: string) => void;
	onMove: (url: string, direction: -1 | 1) => void;
	onUpload: () => void;
}) {
	const choicesByUrl = new Map(choices.map((choice) => [choice.url, choice]));
	const selectedChoices = selectedImages.map((url) => choicesByUrl.get(url) ?? {
		url,
		label: url.split('/').pop() || 'Product image',
	});

	return <div className="admin-image-picker">
		<div className="admin-image-picker-heading"><span>PRODUCT IMAGES · ORDERED GALLERY</span><small>{selectedImages.length} / {maximumImages} · FIRST IMAGE IS THE MAIN IMAGE</small></div>
		<ol className="admin-product-image-order">
			{selectedChoices.map((choice, index) => <li className="admin-product-image-row" key={`${choice.url}-${index}`}>
				<img src={choice.url} alt="" />
				<span className="admin-product-image-position">{String(index + 1).padStart(2, '0')}</span>
				<span className="admin-product-image-name"><strong>{index === 0 ? 'MAIN IMAGE' : `IMAGE ${index + 1}`}</strong><small title={choice.label}>{choice.label}</small></span>
				<div className="admin-product-image-actions">
					<button type="button" aria-label={`Move ${choice.label} earlier`} title="Move earlier" disabled={index === 0} onClick={() => onMove(choice.url, -1)}>↑</button>
					<button type="button" aria-label={`Move ${choice.label} later`} title="Move later" disabled={index === selectedChoices.length - 1} onClick={() => onMove(choice.url, 1)}>↓</button>
					<button type="button" aria-label={`Remove ${choice.label}`} title={selectedChoices.length === 1 ? 'A product needs at least one image' : 'Remove image'} disabled={selectedChoices.length === 1} onClick={() => onRemove(choice.url)}><Icon name="close" size={15} /></button>
				</div>
			</li>)}
		</ol>
		<div className="admin-image-picker-available">
			<span>ADD FROM MEDIA LIBRARY</span>
			<div className="admin-image-carousel" aria-label="Add product images">
				{choices.map((choice) => {
					const selected = selectedImages.includes(choice.url);
					return <button className={`admin-image-option ${selected ? 'selected' : ''}`} type="button" key={choice.url} aria-pressed={selected} disabled={selected || selectedImages.length >= maximumImages} onClick={() => onAdd(choice.url)}>
						<img src={choice.url} alt="" /><small>{selected ? 'ADDED' : choice.label}</small>
					</button>;
				})}
			</div>
		</div>
		<button className="button button-outline admin-product-upload-button" type="button" disabled={selectedImages.length >= maximumImages} onClick={onUpload}><Icon name="upload" size={16} /> UPLOAD CUSTOM IMAGE</button>
	</div>;
}
