import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema({
	name: { type: String, required: true, trim: true, maxlength: 100 },
	email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
	phone: { type: String, trim: true, maxlength: 24, default: '' },
	passwordHash: { type: String, required: true, select: false },
	role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true },
	emailVerified: { type: Boolean, default: false, required: true },
}, { timestamps: true, versionKey: false });

const collectionSchema = new Schema({
	key: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
	name: { type: String, required: true, trim: true, maxlength: 60 },
}, { timestamps: true, versionKey: false });

const productSchema = new Schema({
	_id: { type: String, required: true },
	name: { type: String, required: true, trim: true, maxlength: 120 },
	category: { type: String, required: true, trim: true, maxlength: 60 },
	description: { type: String, required: true, trim: true, maxlength: 1000 },
	price: { type: Number, required: true, min: 1, max: 1_000_000 },
	compareAt: { type: Number, min: 1, max: 1_000_000 },
	image: { type: String, required: true, maxlength: 300 },
	images: { type: [{ type: String, maxlength: 300 }], default: undefined },
	badge: { type: String, trim: true, maxlength: 40 },
	rating: { type: Number, min: 0, max: 5, default: 5 },
	reviews: { type: Number, min: 0, default: 0 },
	stock: { type: Number, required: true, min: 0, max: 1_000_000 },
	sku: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 40 },
	featured: { type: Boolean, default: false },
	newArrival: { type: Boolean, default: false },
	active: { type: Boolean, default: true, required: true },
}, { timestamps: true, versionKey: false });

productSchema.index({ active: 1, category: 1 });
productSchema.index({ active: 1, featured: 1 });

const productImageSchema = new Schema({
	filename: { type: String, required: true, unique: true, maxlength: 100 },
	originalName: { type: String, required: true, maxlength: 255 },
	mimeType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], required: true },
	size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
	uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
	variants: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true, versionKey: false });
productImageSchema.index({ createdAt: -1 });

const cartSchema = new Schema({
	userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
	items: {
		type: [{
			productId: { type: String, required: true },
			quantity: { type: Number, required: true, min: 1, max: 99 },
		}],
		default: [],
	},
}, { timestamps: true, versionKey: false });

const wishlistSchema = new Schema({
	userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
	productIds: { type: [String], default: [] },
}, { timestamps: true, versionKey: false });

const addressSchema = new Schema({
	userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
	label: { type: String, required: true, trim: true, maxlength: 40 },
	name: { type: String, required: true, trim: true, maxlength: 100 },
	phone: { type: String, required: true, trim: true, maxlength: 24 },
	street: { type: String, required: true, trim: true, maxlength: 200 },
	city: { type: String, required: true, trim: true, maxlength: 100 },
	region: { type: String, required: true, trim: true, maxlength: 100 },
	postalCode: { type: String, required: true, trim: true, maxlength: 16 },
	isPrimary: { type: Boolean, default: false, required: true },
}, { timestamps: true, versionKey: false });

const verificationSchema = new Schema({
	email: { type: String, required: true, lowercase: true, trim: true },
	purpose: { type: String, enum: ['register', 'reset', 'email-change'], required: true },
	codeHash: { type: String, required: true, select: false },
	passwordHash: { type: String, select: false },
	name: { type: String, trim: true, maxlength: 100 },
	phone: { type: String, trim: true, maxlength: 24 },
	userId: { type: Schema.Types.ObjectId, ref: 'User' },
	attempts: { type: Number, default: 0, required: true },
	expiresAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false });

verificationSchema.index({ email: 1, purpose: 1 }, { unique: true });
verificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const orderSchema = new Schema({
	userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
	number: { type: String, required: true, unique: true },
	idempotencyKey: { type: String, required: true },
	items: {
		type: [{
			productId: { type: String, required: true },
			name: { type: String, required: true },
			price: { type: Number, required: true, min: 0 },
			quantity: { type: Number, required: true, min: 1 },
		}],
		required: true,
	},
	subtotal: { type: Number, required: true, min: 0 },
	shipping: { type: Number, required: true, min: 0 },
	tax: { type: Number, required: true, min: 0 },
	total: { type: Number, required: true, min: 0 },
	status: { type: String, enum: ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'], default: 'Confirmed' },
	paymentStatus: { type: String, enum: ['Unpaid', 'Cash on delivery'], required: true },
	customer: {
		name: { type: String, required: true, maxlength: 100 },
		email: { type: String, required: true, maxlength: 254 },
		phone: { type: String, required: true, maxlength: 24 },
	},
	address: {
		street: { type: String, required: true, maxlength: 200 },
		city: { type: String, required: true, maxlength: 100 },
		region: { type: String, required: true, maxlength: 100 },
		postalCode: { type: String, required: true, maxlength: 16 },
	},
}, { timestamps: true, versionKey: false });

orderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ createdAt: -1 });

const auditSchema = new Schema({
	actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
	action: { type: String, required: true, maxlength: 80 },
	entityId: { type: String, required: true, maxlength: 120 },
	details: { type: Schema.Types.Mixed },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

export const UserModel = mongoose.models.User ?? mongoose.model('User', userSchema);
export const CollectionModel = mongoose.models.Collection ?? mongoose.model('Collection', collectionSchema);
export const ProductModel = mongoose.models.Product ?? mongoose.model('Product', productSchema);
export const ProductImageModel = mongoose.models.ProductImage ?? mongoose.model('ProductImage', productImageSchema);
export const CartModel = mongoose.models.Cart ?? mongoose.model('Cart', cartSchema);
export const WishlistModel = mongoose.models.Wishlist ?? mongoose.model('Wishlist', wishlistSchema);
export const AddressModel = mongoose.models.Address ?? mongoose.model('Address', addressSchema);
export const VerificationModel = mongoose.models.Verification ?? mongoose.model('Verification', verificationSchema);
export const OrderModel = mongoose.models.Order ?? mongoose.model('Order', orderSchema);
export const AuditModel = mongoose.models.Audit ?? mongoose.model('Audit', auditSchema);
