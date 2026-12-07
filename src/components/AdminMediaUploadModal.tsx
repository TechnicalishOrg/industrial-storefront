import { useState } from 'react';
import type { ChangeEvent, DragEvent as ReactDragEvent } from 'react';
import { Icon } from './Icons';
import { useStore } from '../store/StoreContext';
import type { ProductImage } from '../store/StoreContext';

function imageFileError(file: File) {
	if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
		return 'Choose a JPEG, PNG, WebP, or GIF image.';
	}
	if (file.size > 5 * 1024 * 1024) return 'Images must be 5 MB or smaller.';
	return null;
}

export default function AdminMediaUploadModal({ onClose, onUploaded }: { onClose: () => void; onUploaded: (image: ProductImage) => void }) {
	const { uploadProductImage, notify } = useStore();
	const [imageName, setImageName] = useState('');
	const [uploading, setUploading] = useState(false);
	const [dragActive, setDragActive] = useState(false);

	async function uploadImage(file: File) {
		const validationError = imageFileError(file);
		if (validationError) {
			notify(validationError);
			return;
		}
		setUploading(true);
		try {
			const image = await uploadProductImage(file, imageName);
			onUploaded(image);
			onClose();
		} catch (error) {
			notify(error instanceof Error ? error.message : 'The image could not be uploaded.');
		} finally {
			setUploading(false);
		}
	}

	function onFileChange(event: ChangeEvent<HTMLInputElement>) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		input.value = '';
		if (file) void uploadImage(file);
	}

	function onDragOver(event: ReactDragEvent<HTMLLabelElement>) {
		event.preventDefault();
		if (!uploading) setDragActive(true);
	}

	function onDragLeave(event: ReactDragEvent<HTMLLabelElement>) {
		const nextTarget = event.relatedTarget;
		if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setDragActive(false);
	}

	function onDrop(event: ReactDragEvent<HTMLLabelElement>) {
		event.preventDefault();
		setDragActive(false);
		if (!uploading && event.dataTransfer.files[0]) void uploadImage(event.dataTransfer.files[0]);
	}

	return <div className="admin-modal-backdrop admin-media-upload-backdrop" role="presentation" onMouseDown={(event) => {
		if (event.target === event.currentTarget && !uploading) onClose();
	}}>
		<section className="admin-product-modal admin-media-upload-modal" role="dialog" aria-modal="true" aria-labelledby="media-upload-title">
			<div className="admin-modal-heading">
				<div><span>STORE ASSETS / UPLOAD</span><h2 id="media-upload-title">Add an image.</h2></div>
				<button type="button" aria-label="Close dialog" onClick={onClose} disabled={uploading}><Icon name="close" size={19} /></button>
			</div>
			<label className="admin-media-name">IMAGE NAME <span>OPTIONAL · LEAVE BLANK TO KEEP THE FILE NAME</span><input value={imageName} onChange={(event) => setImageName(event.target.value)} maxLength={255} disabled={uploading} placeholder="e.g. Shift gum — blue raspberry" /></label>
			<label className={`admin-image-upload ${dragActive ? 'drag-active' : ''} ${uploading ? 'is-uploading' : ''}`} aria-busy={uploading} onDragEnter={onDragOver} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
				<Icon name="upload" size={22} />
				<span className="admin-image-upload-copy"><strong>{uploading ? 'Uploading image…' : dragActive ? 'Drop image to upload' : 'Drop an image here or browse files'}</strong><small>JPEG, PNG, WebP or GIF · up to 5 MB</small></span>
				<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onFileChange} disabled={uploading} aria-label="Upload image" />
			</label>
			<div className="admin-modal-actions"><button className="button button-outline" type="button" onClick={onClose} disabled={uploading}>CANCEL</button></div>
		</section>
	</div>;
}
