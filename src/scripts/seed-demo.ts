/**
 * Demo / QA seed: a realistic marketplace you can click through immediately.
 *
 *   npm run seed            (wipes ALL collections, then seeds)
 *
 * Creates: admin, 3 sellers (2 approved + 1 pending application), 5 customers with addresses,
 * ~160 products across 8 categories (a few low-stock / sold-out / hidden), ~30 orders spread over
 * the last 14 days in every lifecycle state (with status history), reviews, wishlists, carts,
 * coupons and notifications for every role.
 *
 * Refuses to run when NODE_ENV=production unless --force is passed.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { User, Vendor, Product, Category, Address, Cart, Order, Review, Coupon, Wishlist, Notification, Payment, SupportTicket } from '../models/index.js';
import { config } from '../config/index.js';
import { categories } from './seed-categories.js';
import { largeProductDataset } from './large-products-data.js';
import { largeProductDatasetPart2 } from './large-products-data-part2.js';

if (config.env === 'production' && !process.argv.includes('--force')) {
  console.error('❌ Refusing to wipe a production database. Pass --force if you really mean it.');
  process.exit(1);
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * HOUR);
const effective = (p: { price: number; discountPrice?: number | null }) => (p.discountPrice && p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price);

type Status = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'returned';
const PATH: Status[] = ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered'];
const COURIERS = ['Delhivery', 'Blue Dart', 'India Post', 'DTDC'];

async function main() {
  await mongoose.connect(config.mongodb.uri);
  console.log('✅ Connected to MongoDB');

  await Promise.all([User, Vendor, Product, Category, Address, Cart, Order, Review, Coupon, Wishlist, Notification, Payment, SupportTicket].map((m: any) => m.deleteMany({})));
  console.log('🗑️  Cleared all collections');

  // ── Categories ────────────────────────────────────────────────────────────
  const cats = await Category.insertMany(categories);
  console.log(`✅ ${cats.length} categories`);

  // ── Users (passwords are hashed by the model's pre-save hook, so use save()) ─
  const mk = async (d: Record<string, unknown>) => { const u = new User({ isActive: true, isEmailVerified: true, ...d }); await u.save(); return u; };
  const admin = await mk({ email: 'admin@kazirangaflavours.com', password: 'Admin@123456', firstName: 'Admin', lastName: 'Kaziranga', role: 'admin', phoneNumber: '9000000001' });
  const v1u = await mk({ email: 'vendor@kazirangaflavours.com', password: 'Vendor@123', firstName: 'Rajesh', lastName: 'Kumar', role: 'vendor', phoneNumber: '9876543210' });
  const v2u = await mk({ email: 'vendor2@kazirangaflavours.com', password: 'Vendor@123', firstName: 'Meera', lastName: 'Gogoi', role: 'vendor', phoneNumber: '9876500002' });
  const v3u = await mk({ email: 'vendor3@kazirangaflavours.com', password: 'Vendor@123', firstName: 'Bhaskar', lastName: 'Hazarika', role: 'vendor', phoneNumber: '9876500003' });
  const customers: Awaited<ReturnType<typeof mk>>[] = [];
  for (const [e, f, l, p] of [
    ['customer@kazirangaflavours.com', 'Ananya', 'Borah', '9123456789'],
    ['customer2@kazirangaflavours.com', 'Priya', 'Sharma', '9234567890'],
    ['customer3@kazirangaflavours.com', 'Amit', 'Das', '9345678901'],
    ['customer4@kazirangaflavours.com', 'Neha', 'Saikia', '9456789012'],
    ['customer5@kazirangaflavours.com', 'Rohit', 'Baruah', '9567890123'],
  ]) customers.push(await mk({ email: e, password: 'Customer@123', firstName: f, lastName: l, role: 'customer', phoneNumber: p }));

  // ── Sellers ───────────────────────────────────────────────────────────────
  const bank = (n: string) => ({ accountHolderName: n, accountNumber: '1234567890', bankName: 'State Bank of India', ifscCode: 'SBIN0001234' });
  const vend1 = await Vendor.create({ userId: v1u._id!.toString(), shopName: 'Kaziranga Flavours', shopDescription: 'Authentic Assamese spices, grains and oils straight from the farm.', bankDetails: bank('Kaziranga Flavours'), isVerified: true, verificationStatus: 'approved', rating: 4.8, totalReviews: 156 });
  const vend2 = await Vendor.create({ userId: v2u._id!.toString(), shopName: 'Brahmaputra Pantry', shopDescription: 'Small-batch teas, snacks and homemade pickles from Upper Assam.', bankDetails: bank('Brahmaputra Pantry'), isVerified: true, verificationStatus: 'approved', rating: 4.6, totalReviews: 74 });
  await Vendor.create({ userId: v3u._id!.toString(), shopName: 'Majuli Organics', shopDescription: 'Organic honey, jaggery and dry fruits. (Awaiting approval)', bankDetails: bank('Majuli Organics'), isVerified: false, verificationStatus: 'pending', rating: 0, totalReviews: 0 });
  console.log('✅ users + 3 sellers (1 pending approval)');

  // ── Products ──────────────────────────────────────────────────────────────
  const owner = (cat: string) => (['Teas', 'Snacks', 'Pickles & Chutneys'].includes(cat) ? vend2 : vend1);
  // Product.category is an ObjectId reference, but the dataset uses category names → map to the created ids
  const catId = new Map(cats.map((c) => [c.name, c._id!.toString()]));
  const raw = [...largeProductDataset, ...largeProductDatasetPart2].map((p) => {
    const id = catId.get(p.category);
    if (!id) throw new Error(`Unknown category in product data: ${p.category}`);
    return { ...p, category: id, vendorId: owner(p.category)._id, isActive: true };
  });
  const products = await Product.insertMany(raw);
  console.log(`✅ ${products.length} products`);
  const byCat = (c: string) => products.filter((p) => p.category.toString() === catId.get(c));
  const pick = (c: string, i: number) => byCat(c)[i % byCat(c).length];

  // ── Addresses ─────────────────────────────────────────────────────────────
  const streets = [
    ['123 Fancy Bazar', 'Guwahati', 'Assam', '781001'], ['789 Paltan Bazar', 'Guwahati', 'Assam', '781008'],
    ['321 Uzan Bazar', 'Guwahati', 'Assam', '781011'], ['45 Hatigaon Main Road', 'Guwahati', 'Assam', '781038'],
    ['12 MG Road', 'Jorhat', 'Assam', '785001'],
  ];
  const addrs = customers.map((c, i) => ({
    userId: c._id!.toString(), name: `${c.firstName} ${c.lastName}`, phoneNumber: c.phoneNumber,
    addressLine1: streets[i][0], addressLine2: 'Near Main Market', landmark: 'Opposite Bank', city: streets[i][1], state: streets[i][2], postalCode: streets[i][3],
    country: 'India', type: 'home', isDefault: true,
  }));
  addrs.push({ ...addrs[0], addressLine1: '456 GS Road', postalCode: '781005', type: 'office', isDefault: false });
  await Address.insertMany(addrs);

  // ── Orders: every lifecycle state, spread over 14 days ───────────────────
  type Spec = { c: number; days: number; hrs?: number; status: Status; pay: 'cod' | 'upi' | 'card'; lines: [string, number, number][] };
  // lines: [category, index in category, quantity]
  const specs: Spec[] = [
    // delivered history (drives the revenue chart)
    { c: 0, days: 13, status: 'delivered', pay: 'upi', lines: [['Spices & Seasonings', 0, 2], ['Teas', 0, 1]] },
    { c: 1, days: 12, status: 'delivered', pay: 'cod', lines: [['Rice & Grains', 1, 1]] },
    { c: 2, days: 11, status: 'delivered', pay: 'card', lines: [['Honey & Jaggery', 0, 2], ['Snacks', 1, 2]] },
    { c: 3, days: 10, status: 'delivered', pay: 'upi', lines: [['Oils & Ghee', 0, 1], ['Spices & Seasonings', 2, 3]] },
    { c: 4, days: 9, status: 'delivered', pay: 'cod', lines: [['Teas', 2, 2]] },
    { c: 0, days: 8, status: 'delivered', pay: 'upi', lines: [['Dry Fruits & Nuts', 0, 1], ['Honey & Jaggery', 1, 1]] },
    { c: 1, days: 7, status: 'delivered', pay: 'upi', lines: [['Pickles & Chutneys', 0, 2]] },
    { c: 2, days: 6, status: 'delivered', pay: 'cod', lines: [['Rice & Grains', 0, 2], ['Oils & Ghee', 1, 1]] },
    { c: 3, days: 5, status: 'delivered', pay: 'card', lines: [['Spices & Seasonings', 4, 2], ['Snacks', 0, 3]] },
    { c: 0, days: 4, status: 'delivered', pay: 'upi', lines: [['Teas', 1, 3]] },
    { c: 4, days: 3, status: 'delivered', pay: 'upi', lines: [['Dry Fruits & Nuts', 2, 2]] },
    { c: 1, days: 2, status: 'delivered', pay: 'cod', lines: [['Honey & Jaggery', 2, 1], ['Spices & Seasonings', 1, 1]] },
    // in flight
    { c: 0, days: 2, hrs: 3, status: 'out_for_delivery', pay: 'cod', lines: [['Rice & Grains', 2, 1], ['Snacks', 2, 1]] },
    { c: 2, days: 2, status: 'out_for_delivery', pay: 'upi', lines: [['Teas', 3, 2]] },
    { c: 3, days: 1, hrs: 6, status: 'shipped', pay: 'upi', lines: [['Pickles & Chutneys', 1, 1], ['Oils & Ghee', 2, 1]] },
    { c: 4, days: 1, status: 'shipped', pay: 'card', lines: [['Spices & Seasonings', 5, 4]] },
    { c: 1, days: 1, hrs: -2, status: 'processing', pay: 'upi', lines: [['Dry Fruits & Nuts', 1, 1]] },
    { c: 0, days: 0, hrs: 10, status: 'processing', pay: 'cod', lines: [['Honey & Jaggery', 3, 2]] },
    { c: 2, days: 0, hrs: 7, status: 'confirmed', pay: 'upi', lines: [['Teas', 4, 1], ['Snacks', 3, 2]] },
    { c: 3, days: 0, hrs: 5, status: 'confirmed', pay: 'cod', lines: [['Rice & Grains', 3, 1]] },
    // fresh — admin has orders awaiting confirmation
    { c: 0, days: 0, hrs: 2, status: 'pending', pay: 'cod', lines: [['Spices & Seasonings', 6, 2], ['Teas', 5, 1]] },
    { c: 4, days: 0, hrs: 1, status: 'pending', pay: 'upi', lines: [['Oils & Ghee', 3, 1]] },
    { c: 1, days: 0, hrs: 0.5, status: 'pending', pay: 'cod', lines: [['Snacks', 4, 2], ['Pickles & Chutneys', 2, 1]] },
    // closed other ways
    { c: 2, days: 5, status: 'cancelled', pay: 'upi', lines: [['Dry Fruits & Nuts', 3, 1]] },
    { c: 3, days: 3, status: 'cancelled', pay: 'cod', lines: [['Honey & Jaggery', 4, 1]] },
    { c: 4, days: 8, status: 'returned', pay: 'card', lines: [['Spices & Seasonings', 7, 2]] },
    // extra delivered so the chart has density
    { c: 1, days: 9, status: 'delivered', pay: 'upi', lines: [['Teas', 6, 1], ['Honey & Jaggery', 5, 1]] },
    { c: 2, days: 4, status: 'delivered', pay: 'cod', lines: [['Oils & Ghee', 4, 2]] },
    { c: 3, days: 1, hrs: 0, status: 'delivered', pay: 'upi', lines: [['Snacks', 5, 2], ['Teas', 7, 1]] },
  ];

  const created: { order: any; spec: Spec }[] = [];
  for (const s of specs) {
    const cust = customers[s.c];
    const addr = addrs[s.c];
    const items = s.lines.map(([cat, i, qty]) => {
      const p: any = pick(cat, i);
      return { productId: p._id.toString(), vendorId: p.vendorId, name: p.name, price: effective(p), quantity: qty, image: p.images?.[0] };
    });
    const totalAmount = items.reduce((t, i) => t + i.price * i.quantity, 0);
    const shippingCost = totalAmount >= 499 ? 0 : 49;
    const taxAmount = Math.round(totalAmount * 0.05);
    const finalPrice = totalAmount + shippingCost + taxAmount;

    const placed = ago(s.days, s.hrs ?? 0);
    const reached = s.status === 'cancelled' ? ['pending', 'confirmed'] : s.status === 'returned' ? PATH : PATH.slice(0, PATH.indexOf(s.status as Status) + 1);
    const history: { status: string; at: Date; note?: string; byRole: string }[] = [{ status: 'pending', at: placed, note: 'Order placed', byRole: 'customer' }];
    reached.slice(1).forEach((st, k) => history.push({ status: st, at: new Date(placed.getTime() + (k + 1) * 5 * HOUR), byRole: st === 'delivered' ? 'vendor' : 'admin' }));
    if (s.status === 'cancelled') history.push({ status: 'cancelled', at: new Date(placed.getTime() + 8 * HOUR), note: 'Cancelled by customer', byRole: 'customer' });
    if (s.status === 'returned') history.push({ status: 'returned', at: new Date(placed.getTime() + 36 * HOUR), note: 'Customer returned the parcel', byRole: 'admin' });
    const last = history[history.length - 1].at;
    const shipped = reached.includes('shipped');

    const order = await Order.create({
      customerId: cust._id!.toString(), items, shippingAddress: addr, billingAddress: addr,
      paymentMethod: s.pay,
      paymentStatus: s.status === 'cancelled' ? (s.pay === 'cod' ? 'cod' : 'refunded') : s.status === 'returned' ? 'refunded' : s.pay === 'cod' ? (s.status === 'delivered' ? 'paid' : 'cod') : 'paid',
      status: s.status, totalAmount, shippingCost, taxAmount, discount: 0, finalPrice, statusHistory: history,
      courier: shipped ? COURIERS[created.length % COURIERS.length] : undefined,
      trackingNumber: shipped ? `KF${String(100000 + created.length * 7919).slice(0, 6)}IN` : undefined,
      estimatedDelivery: shipped && s.status !== 'delivered' ? new Date(Date.now() + 2 * DAY) : undefined,
      deliveredAt: s.status === 'delivered' ? last : undefined,
      cancelledAt: s.status === 'cancelled' ? last : undefined,
      createdAt: placed, updatedAt: last,
    });
    created.push({ order, spec: s });
    if (s.status !== 'cancelled' && s.status !== 'returned')
      for (const it of items) await Product.updateOne({ _id: it.productId }, { $inc: { stock: -it.quantity } });
  }
  console.log(`✅ ${created.length} orders in every status`);

  // ── Stock situations to exercise the admin "low stock" panel & sold-out UI ──
  await Product.updateOne({ _id: pick('Spices & Seasonings', 3)._id }, { stock: 4 });
  await Product.updateOne({ _id: pick('Teas', 8)._id }, { stock: 7 });
  await Product.updateOne({ _id: pick('Snacks', 6)._id }, { stock: 2 });
  await Product.updateOne({ _id: pick('Rice & Grains', 4)._id }, { stock: 0 });
  await Product.updateOne({ _id: pick('Oils & Ghee', 5)._id }, { stock: 0 });
  await Product.updateOne({ _id: pick('Dry Fruits & Nuts', 6)._id }, { isActive: false });

  // ── Reviews on delivered orders ──────────────────────────────────────────
  const texts: [number, string, string][] = [
    [5, 'Absolutely fresh', 'Fragrant and super fresh, you can tell it comes straight from the farm. Will order again.'],
    [4, 'Good quality', 'Packaging was neat and the quality is good. Delivery was quick too.'],
    [5, 'Tastes like home', 'Reminded me of my grandmother\'s kitchen. Highly recommended for authentic flavour.'],
    [3, 'Decent, a bit pricey', 'Product is fine but I feel the price could be a little lower for the quantity.'],
    [4, 'Worth it', 'Great value with the discount, the aroma is excellent and nothing was damaged.'],
  ];
  const reviewed = new Map<string, number[]>();
  let r = 0;
  for (const { order } of created.filter((x) => x.spec.status === 'delivered')) {
    const it = order.items[0];
    const [rating, title, comment] = texts[r++ % texts.length];
    await Review.create({ productId: it.productId, userId: order.customerId, orderId: order._id.toString(), rating, title, comment, isVerifiedPurchase: true, createdAt: new Date(order.updatedAt.getTime() + 20 * HOUR) });
    reviewed.set(it.productId, [...(reviewed.get(it.productId) ?? []), rating]);
  }
  for (const [pid, rs] of reviewed) await Product.updateOne({ _id: pid }, { rating: Math.round((rs.reduce((a, b) => a + b, 0) / rs.length) * 10) / 10, reviewCount: rs.length });
  console.log(`✅ ${r} reviews`);

  // ── Wishlists & carts ─────────────────────────────────────────────────────
  await Wishlist.insertMany([
    [0, 'Dry Fruits & Nuts', 4], [0, 'Teas', 9], [1, 'Honey & Jaggery', 6], [2, 'Snacks', 7], [3, 'Spices & Seasonings', 9],
  ].map(([c, cat, i]) => ({ userId: customers[c as number]._id!.toString(), productId: pick(cat as string, i as number)._id!.toString() })));
  const cartOf = (c: number, lines: [string, number, number][]) => {
    const items = lines.map(([cat, i, q]) => { const p: any = pick(cat, i); return { productId: p._id.toString(), quantity: q, price: effective(p) }; });
    return { userId: customers[c]._id!.toString(), items, totalPrice: items.reduce((t, i) => t + i.price * i.quantity, 0) };
  };
  await Cart.insertMany([cartOf(1, [['Teas', 10, 2], ['Snacks', 8, 1]]), cartOf(4, [['Spices & Seasonings', 10, 1]])]);

  // ── Coupons ───────────────────────────────────────────────────────────────
  await Coupon.insertMany([
    { code: 'WELCOME10', description: '10% off your first order (up to ₹100)', discountType: 'percentage', discountValue: 10, minOrderValue: 299, maxDiscountAmount: 100, usageLimit: 1000, validFrom: ago(30), validUntil: new Date(Date.now() + 90 * DAY), createdBy: admin._id!.toString() },
    { code: 'FLAT50', description: 'Flat ₹50 off on orders above ₹599', discountType: 'fixed', discountValue: 50, minOrderValue: 599, usageLimit: 500, validFrom: ago(10), validUntil: new Date(Date.now() + 30 * DAY), createdBy: admin._id!.toString() },
    { code: 'OLDDEAL', description: 'Expired festival offer (for testing)', discountType: 'percentage', discountValue: 20, validFrom: ago(60), validUntil: ago(5), isActive: true, createdBy: admin._id!.toString() },
  ]);

  // ── Notifications (a mix of read/unread so the bell, badges and page have content) ─
  const notes: Record<string, unknown>[] = [];
  const stamp = (d: Date) => ({ createdAt: d, updatedAt: d });
  const LABEL: Record<string, string> = { confirmed: 'confirmed', processing: 'being packed', shipped: 'shipped', out_for_delivery: 'out for delivery', delivered: 'delivered', cancelled: 'cancelled', returned: 'returned' };
  for (const { order, spec } of created) {
    const at = order.updatedAt as Date;
    if (spec.status !== 'pending')
      notes.push({ userId: order.customerId, type: 'order', title: `Order ${LABEL[spec.status] ? LABEL[spec.status][0].toUpperCase() + LABEL[spec.status].slice(1) : spec.status}`, message: `Your order #${order.orderId} is ${LABEL[spec.status]}.`, actionUrl: `/orders/${order._id}`, isRead: spec.status === 'delivered' || spec.days > 3, priority: 'medium', ...stamp(at) });
    if (spec.status === 'pending' || spec.status === 'confirmed')
      for (const a of [admin]) notes.push({ userId: a._id!.toString(), type: 'order', title: 'New order', message: `Order #${order.orderId} for ₹${Math.round(order.finalPrice)} was just placed`, actionUrl: '/admin/orders', isRead: false, priority: 'high', ...stamp(order.createdAt) });
    const vendorId = order.items[0].vendorId.toString();
    const vu = vendorId === vend1._id!.toString() ? v1u : v2u;
    if (spec.status !== 'cancelled') notes.push({ userId: vu._id!.toString(), type: 'order', title: 'New order received', message: `Order #${order.orderId} includes your products.`, actionUrl: '/vendor/orders', isRead: spec.days > 1, priority: 'medium', ...stamp(order.createdAt) });
  }
  notes.push(
    { userId: admin._id!.toString(), type: 'vendor', title: 'New seller application', message: 'Bhaskar Hazarika (vendor3@kazirangaflavours.com) applied to sell as "Majuli Organics"', actionUrl: '/admin/vendors', isRead: false, priority: 'high', ...stamp(ago(0, 4)) },
    { userId: admin._id!.toString(), type: 'system', title: 'Out of stock', message: `${pick('Rice & Grains', 4).name} just sold out`, actionUrl: '/admin/products', isRead: false, priority: 'high', ...stamp(ago(0, 8)) },
    { userId: customers[0]._id!.toString(), type: 'promotion', title: 'Welcome to Kaziranga Flavours 🍃', message: 'Use code WELCOME10 for 10% off your next order.', isRead: false, priority: 'low', ...stamp(ago(1)) },
  );
  await Notification.insertMany(notes);
  console.log(`✅ ${notes.length} notifications`);

  const delivered = created.filter((x) => x.spec.status === 'delivered').length;
  console.log(`\n🎉 Demo data ready (${delivered} delivered, ${created.length - delivered} other orders)\n`);
  console.log('Accounts (email / password)');
  console.log('────────────────────────────────────────────────────');
  console.log('Admin     admin@kazirangaflavours.com      Admin@123456');
  console.log('Seller    vendor@kazirangaflavours.com     Vendor@123   (Kaziranga Flavours, approved)');
  console.log('Seller    vendor2@kazirangaflavours.com    Vendor@123   (Brahmaputra Pantry, approved)');
  console.log('Seller    vendor3@kazirangaflavours.com    Vendor@123   (Majuli Organics, PENDING approval)');
  console.log('Customer  customer@kazirangaflavours.com   Customer@123  (has orders in every state)');
  console.log('Customer  customer2…customer5@…            Customer@123');
  console.log('Coupons   WELCOME10, FLAT50 (OLDDEAL is expired)');
}

main()
  .then(() => mongoose.disconnect())
  .catch((e) => { console.error('❌ Seed failed:', e); process.exit(1); });
