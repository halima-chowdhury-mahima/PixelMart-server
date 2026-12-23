
import type { Request, Response } from "express";
import Stripe from "stripe";
import Payment from "./payment.model.js";
import Order from "../orders/order.model.js";
import Product from "../products/product.model.js";

const getStripe = (): Stripe => {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is missing.");
  }

  return new Stripe(secretKey);
};

export const createCheckoutSession = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { orderId } = req.body;

    if (!orderId || typeof orderId !== "string") {
      res.status(400).json({
        success: false,
        message: "A valid orderId is required.",
      });
      return;
    }

    const order = await Order.findOne({
      _id: orderId,
      buyerId: req.user!.id,
    });

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found.",
      });
      return;
    }

    if (order.paymentStatus === "paid") {
      res.status(409).json({
        success: false,
        message: "This order has already been paid.",
      });
      return;
    }

    if (order.status === "cancelled" || !order.items.length || order.total <= 0) {
      res.status(400).json({
        success: false,
        message: "This order cannot be paid.",
      });
      return;
    }

    const stripe = getStripe();
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
  order.items.map((item: {
    productId: string;
    title: string;
    sellerId: string;
    price: number;
    quantity: number;
  }) => ({
    price_data: {
      currency: "usd",
      product_data: {
        name: item.title,
      },
      unit_amount: Math.round(item.price * 100),
    },
    quantity: item.quantity,
  }));

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: order._id.toString(),
      line_items: lineItems,
      metadata: {
        orderId: order._id.toString(),
        buyerId: req.user!.id,
      },
      payment_intent_data: {
        metadata: {
          orderId: order._id.toString(),
          buyerId: req.user!.id,
        },
      },
      success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&orderId=${order._id}`,
      cancel_url: `${clientUrl}/payment/cancelled?orderId=${order._id}`,
    });

    if (!session.url) {
      res.status(500).json({
        success: false,
        message: "Stripe Checkout URL could not be created.",
      });
      return;
    }

    await Payment.findOneAndUpdate(
      { orderId: order._id.toString() },
      {
        $set: {
          buyerId: req.user!.id,
          amount: order.total,
          currency: "usd",
          status: "pending",
          stripeSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : undefined,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    res.status(201).json({
      success: true,
      message: "Stripe Checkout Session created.",
      data: {
        orderId: order._id,
        sessionId: session.id,
        checkoutUrl: session.url,
      },
    });
  } catch (error) {
    console.error("Create Checkout Session Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create Stripe Checkout Session.",
    });
  }
};

const completePayment = async (
  session: Stripe.Checkout.Session
): Promise<void> => {
  const payment = await Payment.findOne({
    stripeSessionId: session.id,
  });

  if (!payment || payment.status === "paid") return;
  if (session.payment_status !== "paid") return;

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  const order = await Order.findOneAndUpdate(
    {
      _id: payment.orderId,
      paymentStatus: { $ne: "paid" },
    },
    {
      $set: {
        paymentStatus: "paid",
        status: "completed",
        paymentIntentId,
      },
    },
    { new: true }
  );

  if (!order) {
    const currentOrder = await Order.findById(payment.orderId);
    if (currentOrder?.paymentStatus === "paid") {
      await Payment.updateOne(
        { _id: payment._id },
        { $set: { status: "paid", stripePaymentIntentId: paymentIntentId } }
      );
      return;
    }
    throw new Error("Order not found or could not be completed.");
  }

  await Payment.updateOne(
    { _id: payment._id, status: { $ne: "paid" } },
    { $set: { status: "paid", stripePaymentIntentId: paymentIntentId } }
  );

  for (const item of order.items) {
    await Product.updateOne(
      { _id: item.productId },
      { $inc: { totalSales: item.quantity } }
    );
  }
};

export const stripeWebhook = async (
  req: Request,
  res: Response
): Promise<void> => {
  const signature = req.headers["stripe-signature"];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (typeof signature !== "string" || !webhookSecret) {
    res.status(400).send("Missing Stripe signature or webhook secret.");
    return;
  }

  try {
    const stripe = getStripe();

    const event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      webhookSecret
    );

    switch (event.type) {
      case "checkout.session.completed": {
        await completePayment(
          event.data.object as Stripe.Checkout.Session
        );
        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await Payment.updateOne(
          { stripeSessionId: session.id, status: "pending" },
          { $set: { status: "failed" } }
        );
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        await Payment.updateOne(
          { stripeSessionId: session.id, status: "pending" },
          { $set: { status: "cancelled" } }
        );
        break;
      }

      default:
        break;
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error("Stripe Webhook Error:", error);
    res.status(400).json({
      success: false,
      message: "Webhook signature verification failed or processing error.",
    });
  }
};

export const getPaymentStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const payment = await Payment.findOne({
      orderId: req.params.orderId,
      buyerId: req.user!.id,
    }).select("-__v");

    if (!payment) {
      res.status(404).json({
        success: false,
        message: "Payment not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: payment,
    });
  } catch (error) {
    console.error("Get Payment Status Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve payment status.",
    });
  }
};
