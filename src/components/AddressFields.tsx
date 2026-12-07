import type { AddressInput } from '../store/StoreContext';

type AddressField = keyof Omit<AddressInput, 'isPrimary'>;

export default function AddressFields({
	value,
	onChange,
}: {
	value: AddressInput;
	onChange: (field: AddressField, nextValue: string) => void;
}) {
	return (
		<div className="address-fields-grid">
			<label>ADDRESS LABEL<input name="label" placeholder="Home, Work, or Other" maxLength={40} value={value.label} onChange={(event) => onChange('label', event.target.value)} required /></label>
			<label>RECIPIENT NAME<input name="name" autoComplete="name" minLength={2} maxLength={100} value={value.name} onChange={(event) => onChange('name', event.target.value)} required /></label>
			<label>PHONE NUMBER<input name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={24} value={value.phone} onChange={(event) => onChange('phone', event.target.value)} required /></label>
			<label className="address-fields-full">STREET ADDRESS<input name="street" autoComplete="street-address" minLength={4} maxLength={200} value={value.street} onChange={(event) => onChange('street', event.target.value)} required /></label>
			<label>CITY<input name="city" autoComplete="address-level2" minLength={2} maxLength={100} value={value.city} onChange={(event) => onChange('city', event.target.value)} required /></label>
			<label>STATE / REGION<input name="region" autoComplete="address-level1" minLength={2} maxLength={100} value={value.region} onChange={(event) => onChange('region', event.target.value)} required /></label>
			<label className="address-fields-full">POSTAL CODE<input name="postalCode" autoComplete="postal-code" minLength={3} maxLength={16} value={value.postalCode} onChange={(event) => onChange('postalCode', event.target.value)} required /></label>
		</div>
	);
}
