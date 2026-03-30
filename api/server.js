import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import Stripe from 'stripe'

dotenv.config()

const app = express()

// Initialize Stripe with error checking
const stripeKey = process.env.STRIPE_SECRET_KEY
if (!stripeKey) {
  console.error('⚠️ WARNING: STRIPE_SECRET_KEY is not set in environment variables')
}

const stripe = stripeKey ? new Stripe(stripeKey) : null

// Enable CORS and JSON parsing
app.use(cors())
app.use(express.json())

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK' })
})

// Create payment intent endpoint
app.post('/api/create-payment-intent', async (req, res) => {
  try {
    console.log('📨 Payment request received')

    // Validate Stripe is initialized
    if (!stripe) {
      console.error('❌ Stripe client not initialized - STRIPE_SECRET_KEY is missing')
      return res.status(500).json({
        error: 'Payment service is not configured. Please contact support.',
      })
    }

    const { amount, paymentMethodId } = req.body

    console.log('💳 Payment details:', { amount, paymentMethodId: paymentMethodId ? '***' : 'missing' })

    if (!amount || amount <= 0) {
      console.warn('⚠️ Invalid amount:', amount)
      return res.status(400).json({
        error: 'Invalid amount. Amount must be greater than 0.',
      })
    }

    if (!paymentMethodId) {
      console.warn('⚠️ Missing payment method ID')
      return res.status(400).json({
        error: 'Missing payment method ID',
      })
    }

    // Create PaymentIntent with payment method
    console.log('🔄 Creating Stripe payment intent...')
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount), // Amount should be in cents
      currency: 'php', // Philippine Peso
      payment_method: paymentMethodId,
      confirm: true,
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never', // Disable redirect-based payment methods
      },
    })

    console.log('✅ Payment intent created:', paymentIntent.id)

    if (!paymentIntent || !paymentIntent.id) {
      console.error('❌ Invalid payment intent response')
      return res.status(500).json({
        error: 'Failed to create payment intent',
      })
    }

    return res.json({
      clientSecret: paymentIntent.client_secret || '',
      paymentIntentId: paymentIntent.id,
      status: paymentIntent.status,
    })
  } catch (error) {
    console.error('❌ Payment endpoint error:', error)
    
    // Log detailed error information
    console.error('Error type:', error.type)
    console.error('Error message:', error.message)
    console.error('Error code:', error.code)
    
    // Return more specific error messages
    let statusCode = 500
    let errorMessage = error.message || 'An error occurred while processing payment'

    // Handle specific Stripe errors
    if (error.type === 'StripeInvalidRequestError') {
      statusCode = 400
      console.error('Invalid request to Stripe')
    } else if (error.type === 'StripeAuthenticationError') {
      statusCode = 401
      errorMessage = 'Payment service authentication failed'
      console.error('Stripe authentication failed')
    } else if (error.type === 'StripePermissionError') {
      console.error('Stripe permission denied')
    } else if (error.type === 'StripeRateLimitError') {
      statusCode = 429
      errorMessage = 'Too many requests. Please try again later.'
    } else if (error.type === 'StripeConnectionError') {
      statusCode = 503
      errorMessage = 'Unable to connect to payment service. Please try again.'
    }

    return res.status(statusCode).json({
      error: errorMessage,
    })
  }
})

// Webhook endpoint for Stripe events
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature']

  let event

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    )
  } catch (err) {
    console.error('Webhook signature verification failed:', err)
    return res.sendStatus(400)
  }

  // Handle the event
  switch (event.type) {
    case 'payment_intent.succeeded':
      console.log('Payment succeeded:', event.data.object)
      // Update order status in database
      break
    case 'payment_intent.payment_failed':
      console.log('Payment failed:', event.data.object)
      // Update order status in database
      break
    default:
      console.log(`Unhandled event type ${event.type}`)
  }

  // Return a 200 response to acknowledge receipt of the event
  res.sendStatus(200)
})

// Start server
const PORT = process.env.PORT || 3001
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`)
})
