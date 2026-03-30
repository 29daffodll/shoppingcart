# Shopping Cart with Stripe Payment Gateway

A modern e-commerce shopping cart application built with React, Vite, and integrated with Stripe for secure payment processing.

## Features

✨ **Product Catalog** - Browse instruments (pianos, drums, guitars, speakers)  
🛒 **Shopping Cart** - Add/remove items with real-time total calculation  
💳 **Secure Payments** - Stripe integration with PCI compliance  
👤 **User Authentication** - Login system  
📱 **Responsive Design** - Works on desktop and mobile  
🗄️ **Database Integration** - Supabase for product and order storage  

## Tech Stack

- **Frontend**: React 19, Vite, CSS3
- **Backend**: Node.js, Express
- **Payments**: Stripe API
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Custom login system

## Getting Started

### Prerequisites

- Node.js (v16+)
- npm or yarn
- Stripe account (https://stripe.com)

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up Stripe keys in `.env`:
```env
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY
STRIPE_SECRET_KEY=sk_test_YOUR_SECRET_KEY
```

See [STRIPE_SETUP.md](STRIPE_SETUP.md) for detailed instructions.

### Development

Run frontend and backend together:
```bash
npm run dev-all
```

Or run separately:
```bash
npm run dev        # Frontend only (port 5173)
npm run server     # Backend only (port 3001)
```

### Build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

## Project Structure

```
├── api/                    # Backend server
│   └── server.js          # Express API with Stripe handling
├── src/
│   ├── components/        # React components
│   │   ├── cart.jsx
│   │   ├── header.jsx
│   │   ├── itemcard.jsx
│   │   ├── paymentform.jsx
│   │   └── footer.jsx
│   ├── pages/             # Page components
│   │   ├── checkout.jsx
│   │   ├── login.jsx
│   │   └── admin.jsx
│   ├── assets/            # Images and media
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── utils/
│   └── supabase.ts        # Supabase client
├── .env                   # Environment variables
├── vite.config.js         # Vite configuration
└── package.json
```

## Payment Flow

1. User adds items to cart
2. Proceeds to checkout
3. Enters card details (securely tokenized by Stripe)
4. Payment processed via Stripe Payment Intents API
5. Order saved to database
6. Confirmation displayed

**Test Card**: `4242 4242 4242 4242` (expires: any future date, CVC: any 3 digits)

## API Endpoints

### POST /api/create-payment-intent
Creates a Stripe PaymentIntent and processes the payment.

**Request:**
```json
{
  "amount": 5000,
  "paymentMethodId": "pm_xxxxx"
}
```

**Response:**
```json
{
  "clientSecret": "pi_xxxxx_secret_xxxxx",
  "paymentIntentId": "pi_xxxxx"
}
```

### POST /api/webhooks/stripe
Webhook endpoint for Stripe events (payment_intent.succeeded, payment_intent.payment_failed)

## Configuration

### Environment Variables

```env
# Supabase
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY=your_key

# Stripe
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_YOUR_KEY
STRIPE_SECRET_KEY=sk_test_YOUR_SECRET_KEY
STRIPE_WEBHOOK_SECRET=whsec_YOUR_SECRET

# Server
PORT=3001
```

## Deployment

### Frontend (Vercel/Netlify)
```bash
npm run build
```
Deploy the `dist` folder.

### Backend (Heroku/Railway/etc)
Set environment variables and run:
```bash
npm run server
```

### Production Checklist
- [ ] Update Stripe keys to production keys (pk_live_*, sk_live_*)
- [ ] Set up webhook signing secret for production
- [ ] Enable HTTPS
- [ ] Configure CORS for production domain
- [ ] Set up database backups
- [ ] Add SSL certificate

## Troubleshooting

**"Cannot POST /api/create-payment-intent"**
- Ensure backend is running (`npm run server`)
- Check backend port is 3001
- Verify STRIPE_SECRET_KEY is set

**"Missing Stripe publishable key"**
- Rebuild frontend after updating .env: `npm run dev`

**Card payment declined**
- Use test card: `4242 4242 4242 4242`
- Check Stripe Dashboard for detailed error messages

## Resources

- [Stripe Documentation](https://stripe.com/docs)
- [React Stripe Documentation](https://stripe.com/docs/stripe-js/react)
- [Vite Guide](https://vitejs.dev)
- [Supabase Documentation](https://supabase.com/docs)

## License

MIT

## Support

For issues or questions, please check:
1. [STRIPE_SETUP.md](STRIPE_SETUP.md) - Stripe configuration guide
2. Stripe Dashboard for payment details
3. Browser console for error messages
