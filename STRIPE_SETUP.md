# Stripe Payment Gateway Setup Guide

This project uses Stripe for payment processing. Follow these steps to set up the payment gateway.

## Prerequisites

- Node.js and npm installed
- A Stripe account (https://stripe.com)

## Step 1: Get Stripe API Keys

1. Go to [Stripe Dashboard](https://dashboard.stripe.com)
2. Navigate to **Developers → API Keys**
3. Copy your:
   - **Publishable key** (starts with `pk_test_`)
   - **Secret key** (starts with `sk_test_`)

## Step 2: Update Environment Variables

Edit the `.env` file in the project root and add:

```env
# Stripe Keys
STRIPE_SECRET_KEY=sk_test_YOUR_SECRET_KEY_HERE
STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_PUBLISHABLE_KEY_HERE
```

The `VITE_STRIPE_PUBLISHABLE_KEY` should already be set. Make sure it matches.

## Step 3: Setup Webhook (Optional but Recommended)

Webhooks allow Stripe to notify your server about payment events.

1. In Stripe Dashboard, go to **Developers → Webhooks**
2. Click **Add an endpoint**
3. Enter your endpoint URL: `https://yourdomain.com/api/webhooks/stripe` (for local development, use ngrok or similar)
4. Select events:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
5. Copy the **Signing secret** (starts with `whsec_`)
6. Add to `.env`:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_YOUR_WEBHOOK_SECRET_HERE
   ```

## Step 4: Install Dependencies

If you haven't already, install all dependencies:

```bash
npm install
```

This includes:
- `@stripe/react-stripe-js` - React components for Stripe
- `@stripe/stripe-js` - Stripe.js library
- `stripe` - Stripe server-side SDK
- `express` - Backend API server
- `cors` - Cross-Origin Resource Sharing
- `dotenv` - Environment variable management
- `concurrently` - Run multiple processes

## Step 5: Run the Application

### Development Mode (Frontend + Backend)

Run both the frontend and backend together:

```bash
npm run dev-all
```

This will start:
- **Frontend**: Vite dev server on `http://localhost:5173` (or next available port)
- **Backend**: Express server on `http://localhost:3001`

### Just Frontend
```bash
npm run dev
```

### Just Backend
```bash
npm run server
```

## Step 6: Test the Payment Flow

1. Navigate to the app in your browser
2. Add items to cart
3. Click the cart button to open the cart
4. Click "Proceed to Checkout"
5. Fill in the card details with a test card:
   - **Card Number**: `4242 4242 4242 4242`
   - **Expiry**: Any future date (e.g., `12/25`)
   - **CVC**: Any 3 digits (e.g., `123`)

6. Click "Pay" to process the payment

## Payment Processing Flow

```
┌─────────────────────────────────────────────────┐
│  1. User enters card details in browser         │
│  2. CardElement from @stripe/react-stripe-js   │
│     securely tokenizes the card                 │
└────────────────┬────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────┐
│  3. PaymentForm creates PaymentMethod on        │
│     Stripe servers (never touching your bank)   │
└────────────────┬────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────┐
│  4. Frontend calls /api/create-payment-intent   │
│     with paymentMethodId                        │
└────────────────┬────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────┐
│  5. Backend (Node.js + Express):                │
│     - Creates PaymentIntent on Stripe          │
│     - Confirms payment with paymentMethod      │
│     - Returns clientSecret to frontend         │
└────────────────┬────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────┐
│  6. Stripe processes payment                    │
│     - Contacts payment network                 │
│     - Returns result to backend                │
└────────────────┬────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────┐
│  7. Payment status returned to frontend         │
│  8. Order saved to database                     │
│  9. User redirected to success               │
└─────────────────────────────────────────────────┘
```

## Key Features

✅ **PCI Compliance**: Card data never touches your server  
✅ **Secure**: Uses Stripe Elements with tokenization  
✅ **Error Handling**: Catches and displays payment errors  
✅ **Webhooks**: Listen for Stripe events  
✅ **Test Mode**: Built-in test card numbers  

## Troubleshooting

### "Missing Stripe publishable key"
- Check `.env` file has `VITE_STRIPE_PUBLISHABLE_KEY`
- Restart the dev server after updating `.env`

### "Cannot POST /api/create-payment-intent"
- Make sure backend is running (`npm run server`)
- Check that `STRIPE_SECRET_KEY` is set in `.env`
- Verify the backend port is 3001 or updated in the code

### Card validation errors
- Make sure you're using a valid test card number
- Test cards: https://stripe.com/docs/testing

### Payment declined
- Check the payment method is correctly created
- Review Stripe Dashboard for detailed error messages
- Verify amount is in correct currency (PHP in this case)

## Next Steps

1. Replace test keys with production keys when ready to go live
2. Implement order storage in Supabase
3. Add webhook handling to update order statuses
4. Set up email notifications for orders
5. Add refund functionality
6. Implement subscription support (if needed)

## Resources

- [Stripe React Integration](https://stripe.com/docs/stripe-js/react)
- [Payment Intents API](https://stripe.com/docs/payments/payment-intents)
- [Testing Cards](https://stripe.com/docs/testing)
- [Webhooks Guide](https://stripe.com/docs/webhooks)
