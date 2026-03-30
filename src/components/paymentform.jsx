import React, { useState } from 'react'
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js'

const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      fontSize: '16px',
      color: '#424770',
      '::placeholder': {
        color: '#aab7c4',
      },
    },
    invalid: {
      color: '#9e2146',
    },
  },
}

export default function PaymentForm({ totalAmount, onPaymentSuccess, onPaymentError }) {
  const stripe = useStripe()
  const elements = useElements()
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsProcessing(true)

    // Validate amount
    if (!totalAmount || totalAmount <= 0) {
      setError('Cart is empty. Please add items before paying.')
      setIsProcessing(false)
      onPaymentError?.('Cart is empty. Please add items before paying.')
      return
    }

    if (!stripe || !elements) {
      setError('Stripe is not loaded. Please try again.')
      setIsProcessing(false)
      return
    }

    const cardElement = elements.getElement(CardElement)

    try {
      // Validate card
      if (!cardElement) {
        setError('Card element not found')
        setIsProcessing(false)
        onPaymentError?.('Card element not found')
        return
      }

      // Create payment method
      const { error: stripeError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardElement,
      })

      if (stripeError) {
        setError(stripeError.message)
        setIsProcessing(false)
        onPaymentError?.(stripeError.message)
        return
      }

      if (!paymentMethod) {
        setError('Failed to create payment method')
        setIsProcessing(false)
        onPaymentError?.('Failed to create payment method')
        return
      }

      // Call your backend to create the payment intent and confirm payment
      console.log('🔗 Calling /api/create-payment-intent')
      
      const response = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Math.round(totalAmount * 100), // Convert to cents
          paymentMethodId: paymentMethod.id,
        }),
      }).catch((fetchErr) => {
        console.error('Fetch error:', fetchErr)
        throw new Error('Failed to connect to payment service. Make sure the backend server is running: npm run server')
      })

      if (!response.ok) {
        let errorMessage = `HTTP Error: ${response.status}`
        try {
          const errorData = await response.json()
          errorMessage = errorData.error || errorMessage
        } catch (e) {
          // Failed to parse error response
          if (response.status === 404) {
            errorMessage = 'Payment API endpoint not found. Make sure backend server is running.'
          } else if (response.status === 500) {
            errorMessage = 'Payment server error. Please check that STRIPE_SECRET_KEY is configured.'
          }
        }
        console.error('❌ Payment API error:', errorMessage)
        setError(errorMessage)
        setIsProcessing(false)
        onPaymentError?.(errorMessage)
        return
      }

      let data
      try {
        data = await response.json()
      } catch (parseErr) {
        setError('Invalid response from payment service')
        setIsProcessing(false)
        onPaymentError?.('Invalid response from payment service')
        return
      }

      if (data.error) {
        setError(data.error)
        setIsProcessing(false)
        onPaymentError?.(data.error)
        return
      }

      if (data.paymentIntentId) {
        // Payment was successful on the backend
        console.log('✅ Payment successful! ID:', data.paymentIntentId)
        
        const mockPaymentIntent = {
          id: data.paymentIntentId,
          status: 'succeeded',
        }
        
        // Clear card element safely (element might not exist if component unmounting)
        try {
          if (cardElement) {
            cardElement.clear()
          }
        } catch (e) {
          console.warn('Could not clear card element:', e)
        }
        
        // Call success callback AFTER clearing to avoid unmount issues
        setIsProcessing(false)
        onPaymentSuccess?.(mockPaymentIntent)
        return
      } else {
        // For backward compatibility, try to confirm the payment client-side
        const { paymentIntent, error: confirmError } = await stripe.confirmCardPayment(
          data.clientSecret
        )

        if (confirmError) {
          setError(confirmError.message)
          setIsProcessing(false)
          onPaymentError?.(confirmError.message)
          return
        }

        if (paymentIntent && paymentIntent.status === 'succeeded') {
          console.log('✅ Payment successful! ID:', paymentIntent.id)
          
          // Clear card element safely
          try {
            if (cardElement) {
              cardElement.clear()
            }
          } catch (e) {
            console.warn('Could not clear card element:', e)
          }
          
          setIsProcessing(false)
          onPaymentSuccess?.(paymentIntent)
          return
        } else {
          setError('Payment was not completed successfully')
          setIsProcessing(false)
          onPaymentError?.('Payment was not completed successfully')
        }
      }
    } catch (err) {
      console.error('Payment error:', err)
      const errorMessage = err.message || 'An error occurred during payment processing'
      setError(errorMessage)
      setIsProcessing(false)
      onPaymentError?.(errorMessage)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="payment-form">
      <div className="form-group">
        <label htmlFor="card-element">Card Details</label>
        <CardElement id="card-element" options={CARD_ELEMENT_OPTIONS} />
      </div>

      {error && <div className="payment-error">{error}</div>}

      <button
        type="submit"
        disabled={!stripe || isProcessing}
        className="payment-btn"
      >
        {isProcessing ? 'Processing...' : `Pay ₱${totalAmount.toFixed(2)}`}
      </button>
    </form>
  )
}
