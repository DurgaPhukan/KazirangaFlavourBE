import { sendMail, siteUrl } from './mailer.js';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const inr = (n: number) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n || 0);

const layout = (title: string, body: string, cta?: { label: string; url: string }) => `<!doctype html><html><body style="margin:0;background:#faf6ee;font-family:Arial,Helvetica,sans-serif;color:#1c2620">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e4dccb">
<tr><td style="background:#143628;padding:22px 28px;color:#fff;font-size:20px;font-weight:bold">🌿 Kaziranga <span style="color:#d6a03a">Flavours</span></td></tr>
<tr><td style="padding:28px"><h1 style="font-size:22px;margin:0 0 14px">${title}</h1>${body}
${cta ? `<p style="margin:26px 0 4px"><a href="${esc(cta.url)}" style="background:#1f4d3a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:bold;display:inline-block">${esc(cta.label)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:16px 28px;background:#f1eadc;color:#626c64;font-size:12px">Authentic flavours of Assam · Guwahati, India</td></tr>
</table></td></tr></table></body></html>`;

const itemsTable = (order: any) => `<table width="100%" style="border-collapse:collapse;font-size:14px;margin:12px 0">${order.items
  .map((i: any) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(i.quantity)} × ${esc(i.name)}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #eee">${inr(i.price * i.quantity)}</td></tr>`)
  .join('')}<tr><td style="padding-top:10px"><b>Total</b></td><td align="right" style="padding-top:10px"><b>${inr(order.finalPrice)}</b></td></tr></table>`;

const orderUrl = (order: any) => `${siteUrl()}/orders/${order._id}`;

export const emailOrderPlaced = (to: string, name: string, order: any) =>
  sendMail(
    to,
    `Order ${order.orderId} received`,
    layout(
      `Thanks ${esc(name)}, we've got your order!`,
      `<p>Order <b>${esc(order.orderId)}</b> is placed. The seller will confirm it shortly and you'll get another email when it ships.</p>${itemsTable(order)}<p style="font-size:14px;color:#626c64">Payment: ${order.paymentMethod === 'cod' ? 'Cash on delivery' : esc(order.paymentMethod)}<br>Delivering to ${esc(order.shippingAddress?.name)}, ${esc(order.shippingAddress?.addressLine1)}, ${esc(order.shippingAddress?.city)} ${esc(order.shippingAddress?.postalCode)}</p>`,
      { label: 'Track your order', url: orderUrl(order) }
    ),
    `Order ${order.orderId} placed. Track it: ${orderUrl(order)}`
  );

/** One email per checkout. With several sellers each seller's parcel is listed separately. */
export const emailCheckoutPlaced = (to: string, name: string, orders: any[]) => {
  const first = orders[0];
  const multi = orders.length > 1;
  const body = multi
    ? `<p>Your items come from <b>${orders.length} different sellers</b>, so they will be packed and shipped separately — each parcel has its own confirmation and tracking, and may arrive on a different day.</p>${orders
        .map((o, i) => `<p style="margin:18px 0 0;font-weight:bold">Parcel ${i + 1} of ${orders.length} · ${esc(o.sellerName || 'Seller')} <span style="font-weight:normal;color:#626c64">(${esc(o.orderId)})</span></p>${itemsTable(o)}`)
        .join('')}`
    : `<p>Order <b>${esc(first.orderId)}</b> is placed. The seller will confirm it shortly and you'll get another email when it ships.</p>${itemsTable(first)}`;
  const grand = orders.reduce((s, o) => s + (o.finalPrice || 0), 0);
  return sendMail(
    to,
    multi ? `Order placed — ${orders.length} parcels` : `Order ${first.orderId} received`,
    layout(
      `Thanks ${esc(name)}, we've got your order!`,
      `${body}${multi ? `<p style="font-size:15px"><b>Grand total: ${inr(grand)}</b></p>` : ''}<p style="font-size:14px;color:#626c64">Payment: ${first.paymentMethod === 'cod' ? 'Cash on delivery (pay each parcel on delivery)' : esc(first.paymentMethod)}<br>Delivering to ${esc(first.shippingAddress?.name)}, ${esc(first.shippingAddress?.addressLine1)}, ${esc(first.shippingAddress?.city)} ${esc(first.shippingAddress?.postalCode)}</p>`,
      { label: multi ? 'Track your parcels' : 'Track your order', url: multi ? `${siteUrl()}/order-success/${first.checkoutId}` : orderUrl(first) }
    ),
    multi ? `Your order was split into ${orders.length} parcels from different sellers. Track them: ${siteUrl()}/order-success/${first.checkoutId}` : `Order ${first.orderId} placed. Track it: ${orderUrl(first)}`
  );
};

const STATUS_COPY: Record<string, [string, string]> = {
  confirmed: ['Your order is confirmed', 'The seller has accepted your order and will start packing it soon.'],
  processing: ['We are packing your order', 'Your goodies are being packed with care.'],
  shipped: ['Your order has shipped', 'It has left our warehouse and is on its way.'],
  out_for_delivery: ['Out for delivery today', 'Your order will reach you today — please keep your phone handy.'],
  delivered: ['Delivered — enjoy!', 'Your order has been delivered. You can leave a review from your order page.'],
  cancelled: ['Your order was cancelled', 'Your order has been cancelled and reserved stock was released.'],
  returned: ['Your order was marked returned', 'We have marked this order as returned.'],
};

export const emailOrderStatus = (to: string, name: string, order: any, status: string) => {
  const copy = STATUS_COPY[status];
  if (!copy) return Promise.resolve(false);
  const ship =
    status === 'shipped' || status === 'out_for_delivery'
      ? `<p style="font-size:14px">${order.courier ? `Courier: <b>${esc(order.courier)}</b><br>` : ''}${order.trackingNumber ? `Tracking number: <b>${esc(order.trackingNumber)}</b><br>` : ''}${order.estimatedDelivery ? `Expected by: <b>${new Date(order.estimatedDelivery).toDateString()}</b>` : ''}</p>`
      : '';
  return sendMail(
    to,
    `${copy[0]} — ${order.orderId}`,
    layout(`Hi ${esc(name)}: ${esc(copy[0].toLowerCase())}`, `<p>${copy[1]}</p><p style="color:#626c64;font-size:14px">${order.parcelCount > 1 ? `Parcel ${order.parcelIndex} of ${order.parcelCount} · ` : ''}Order ${esc(order.orderId)}</p>${itemsTable(order)}${ship}`, { label: 'View order', url: orderUrl(order) }),
    `${copy[0]} — order ${order.orderId}. ${orderUrl(order)}`
  );
};

export const emailPasswordReset = (to: string, name: string, link: string) =>
  sendMail(
    to,
    'Reset your Kaziranga Flavours password',
    layout(`Hi ${esc(name)}, reset your password`, `<p>We received a request to reset your password. This link works for 1 hour. If you didn't ask for this, you can safely ignore this email.</p>`, { label: 'Choose a new password', url: link }),
    `Reset your password (valid 1 hour): ${link}`
  );
