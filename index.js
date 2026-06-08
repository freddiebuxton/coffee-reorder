require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch');
const nodemailer = require('nodemailer');

const app = express();
app.use(express.json());

const SHOP = 'modernstandardcoffee.co.uk';
const STOREFRONT_TOKEN = '51317c3c6a8caece8614254ae57492fe';
const VARIANT_ID = 'gid://shopify/ProductVariant/43459083305189'; // 2x1kg Whole Bean Momentum Espresso
const API_URL = `https://${SHOP}/api/2023-10/graphql.json`;

// ─── Shopify Storefront API helper ────────────────────────────────────────────

async function shopify(query, variables = {}) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': STOREFRONT_TOKEN
    },
    body: JSON.stringify({ query, variables })
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

// ─── Email notification ───────────────────────────────────────────────────────

async function sendEmail(subject, message) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return;
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });
  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: process.env.EMAIL_USER,
    subject,
    text: message
  });
  console.log('Email sent:', subject);
}

// ─── Order flow ───────────────────────────────────────────────────────────────

async function placeOrder() {
  console.log('\n=== Starting order ===', new Date().toISOString());

  // Step 1: Get customer access token (login via API)
  console.log('Authenticating...');
  const authData = await shopify(`
    mutation customerAccessTokenCreate($input: CustomerAccessTokenCreateInput!) {
      customerAccessTokenCreate(input: $input) {
        customerAccessToken { accessToken expiresAt }
        customerUserErrors { code field message }
      }
    }
  `, {
    input: {
      email: process.env.MSC_EMAIL,
      password: process.env.MSC_PASSWORD
    }
  });

  const tokenData = authData.customerAccessTokenCreate;
  if (tokenData.customerUserErrors.length > 0) {
    throw new Error(`Login failed: ${tokenData.customerUserErrors[0].message}`);
  }
  const accessToken = tokenData.customerAccessToken.accessToken;
  console.log('Authenticated successfully');

  // Step 2: Create a cart with the item
  console.log('Creating cart...');
  const cartData = await shopify(`
    mutation cartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          id
          checkoutUrl
          lines(first: 5) {
            edges { node { id quantity merchandise { ... on ProductVariant { id title } } } }
          }
        }
        userErrors { field message }
      }
    }
  `, {
    input: {
      lines: [{ merchandiseId: VARIANT_ID, quantity: 1 }],
      buyerIdentity: { customerAccessToken: accessToken }
    }
  });

  const cart = cartData.cartCreate.cart;
  if (!cart) throw new Error(`Cart creation failed: ${JSON.stringify(cartData.cartCreate.userErrors)}`);
  console.log('Cart created:', cart.id);
  console.log('Checkout URL:', cart.checkoutUrl);

  // Step 3: Send checkout URL — Shopify's Storefront API doesn't allow
  // fully headless payment completion (by design, for fraud prevention).
  // The checkout URL is pre-authenticated and pre-filled with your account
  // details — one tap to confirm and pay.
  await sendEmail(
    '☕ Your coffee is ready to order — one tap needed',
    `Your cart is ready with 2x1kg Momentum Espresso (Whole Bean).\n\nTap the link below to confirm payment — your address and card are pre-filled, just hit Pay:\n\n${cart.checkoutUrl}\n\nThis link is unique to you and expires after use.`
  );

  return { success: true, checkoutUrl: cart.checkoutUrl };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.json({ status: '☕ Coffee reorder service running' });
});

app.post('/reorder', async (req, res) => {
  const token = req.headers['x-webhook-token'] || req.query.token;
  if (process.env.WEBHOOK_SECRET && token !== process.env.WEBHOOK_SECRET) {
    return res.status(401).json({ error: 'Unauthorised' });
  }

  console.log('Reorder triggered');
  res.json({ status: 'Order process started' });

  placeOrder()
    .then(r => console.log('Done:', r))
    .catch(async err => {
      console.error('Failed:', err.message);
      await sendEmail(
        '☕ Coffee reorder FAILED',
        `Something went wrong:\n\n${err.message}\n\nOrder manually: https://modernstandardcoffee.co.uk/products/momentum-espresso?variant=43459083305189`
      ).catch(() => {});
    });
});

// ─── Start ────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`☕ Listening on port ${PORT}`));
