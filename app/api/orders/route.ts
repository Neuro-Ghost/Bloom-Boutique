import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { Resend } from "resend";
import { z } from "zod";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { validateCoupon } from "@/lib/coupons";
import { ordersLimiter, getIP } from "@/lib/ratelimit";
import { OrderError, priceItems, roundMoney, takeStock } from "@/lib/orders";

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const orderItemSchema = z.object({
  productId: z.string().min(1),
  price: z.number().positive(),
  quantity: z.number().int().positive().max(99),
  size: z.string().optional(),
  color: z.string().optional(),
});

const orderSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  customerEmail: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.string().email().optional().nullable()
  ),
  address: z.string().min(1),
  city: z.string().min(1),
  notes: z.string().optional(),
  items: z.array(orderItemSchema).min(1).max(50),
  deliveryZone: z.enum(["beirut", "outside"]),
  couponCode: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const where: Prisma.OrderWhereInput = {};
  if (status) where.status = status;

  const orders = await prisma.order.findMany({
    where,
    include: { items: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(orders);
}

export async function POST(request: NextRequest) {
  if (ordersLimiter) {
    const ip = getIP(request);
    const { success, reset } = await ordersLimiter.limit(ip);
    if (!success) {
      return new NextResponse(
        JSON.stringify({ error: "Too many requests, please try again later" }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(Math.ceil((reset - Date.now()) / 1000)),
          },
        }
      );
    }
  }

  try {
    const body = await request.json();
    const parsed = orderSchema.parse(body);

    const items = await priceItems(parsed.items);
    const itemsTotal = roundMoney(
      items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    );
    const deliveryFee = DELIVERY_ZONES[parsed.deliveryZone].fee;

    let discountAmount = 0;
    let couponCode: string | undefined;
    let couponId: string | undefined;

    if (parsed.couponCode) {
      const result = await validateCoupon(parsed.couponCode, itemsTotal);
      if (!result.valid) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      discountAmount = roundMoney(result.coupon!.discountAmount);
      couponCode = result.coupon!.code;
      couponId = result.coupon!.id;
    }

    const order = await prisma.$transaction(async (tx) => {
      await takeStock(tx, items);
      return tx.order.create({
        data: {
          customerName: parsed.customerName,
          customerPhone: parsed.customerPhone,
          customerEmail: parsed.customerEmail,
          address: parsed.address,
          city: parsed.city,
          notes: parsed.notes,
          deliveryZone: parsed.deliveryZone,
          deliveryFee,
          discountAmount,
          couponCode,
          couponId,
          total: roundMoney(itemsTotal - discountAmount + deliveryFee),
          items: {
            create: items,
          },
        },
        include: { items: true },
      });
    });

    // Stock may have run out, so refresh the cached storefront pages.
    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/product/[slug]", "page");

    try {
      if (process.env.RESEND_API_KEY) {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const itemsHtml = items
          .map((item) => {
            const variant = [
              item.size ? `Size: ${escapeHtml(item.size)}` : "",
              item.color ? `Color: ${escapeHtml(item.color)}` : "",
            ]
              .filter(Boolean)
              .join(" · ");
            return `<tr>
              <td style="padding:6px 0">${escapeHtml(item.name)}${variant ? ` (${variant})` : ""}</td>
              <td style="padding:6px 0;text-align:center">x${item.quantity}</td>
              <td style="padding:6px 0;text-align:right">$${(item.price * item.quantity).toFixed(2)}</td>
            </tr>`;
          })
          .join("");

        const settings = await getSettings();
        const discountLine = discountAmount > 0
          ? `<br/><span style="color:#16a34a">Discount (${escapeHtml(couponCode!)}): -$${discountAmount.toFixed(2)}</span>`
          : "";
        const summaryLines = `Subtotal: $${itemsTotal.toFixed(2)}${discountLine}<br/>Delivery (${escapeHtml(DELIVERY_ZONES[parsed.deliveryZone].label)}): $${deliveryFee.toFixed(2)}`;

        if (settings.contactEmail) {
          await resend.emails.send({
            from: "Bloom Boutique <orders@bloombyreem.store>",
            to: settings.contactEmail,
            subject: `New order ${order.id.slice(0, 8)} ($${order.total.toFixed(2)})`,
            html: `<div style="font-family:sans-serif;max-width:600px">
              <h2>New order received</h2>
              <p><strong>${escapeHtml(order.customerName)}</strong> · ${escapeHtml(order.customerPhone)}${order.customerEmail ? ` · ${escapeHtml(order.customerEmail)}` : ""}</p>
              <p>${escapeHtml(order.address)}, ${escapeHtml(order.city)}${order.notes ? `<br/>Notes: ${escapeHtml(order.notes)}` : ""}</p>
              <table style="width:100%;border-collapse:collapse;border-top:1px solid #eee">
                ${itemsHtml}
              </table>
              <p style="text-align:right;color:#555">${summaryLines}</p>
              <p style="text-align:right"><strong>Total: $${order.total.toFixed(2)}</strong></p>
            </div>`,
          });
        }

        if (parsed.customerEmail) {
          await resend.emails.send({
            from: "Bloom Boutique <orders@bloombyreem.store>",
            to: parsed.customerEmail,
            subject: `Thank you for your order #${order.id.slice(0, 8)} from Bloom Boutique`,
            html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
              <h2 style="margin-bottom:4px">Thank you, ${escapeHtml(parsed.customerName)}!</h2>
              <p style="color:#555">We received your order <strong>#${order.id.slice(0, 8)}</strong> and will contact you soon at ${escapeHtml(parsed.customerPhone)} to arrange delivery. Payment is cash on delivery.</p>
              <p style="color:#555">All sales are final.</p>
              <table style="width:100%;border-collapse:collapse;border-top:1px solid #eee;margin-top:16px">
                ${itemsHtml}
              </table>
              <p style="text-align:right;color:#555">${summaryLines}</p>
              <p style="text-align:right"><strong>Total: $${order.total.toFixed(2)}</strong></p>
              <p style="color:#777;font-size:13px;margin-top:16px">Delivering to: ${escapeHtml(parsed.address)}, ${escapeHtml(parsed.city)}</p>
              <p style="color:#777;font-size:13px">Bloom Boutique · bloombyreem.store</p>
            </div>`,
          });
        }
      }
    } catch (emailError) {
      console.error("Order emails failed:", emailError);
    }

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    if (error instanceof OrderError) {
      return NextResponse.json(
        { error: error.message, prices: error.prices },
        { status: 409 }
      );
    }
    console.error("Order creation error:", error);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 }
    );
  }
}
