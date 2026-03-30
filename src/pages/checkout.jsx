import React, { useState, useEffect, useRef } from 'react'
import { Elements } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { supabase } from '../../utils/supabase'
import PaymentForm from '../components/paymentform'

const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
const stripePromise = stripeKey ? loadStripe(stripeKey) : Promise.resolve(null)

const checkoutThumbPlaceholder = 'https://via.placeholder.com/48x48/e8e8e8/999999?text=+'

export default function CheckoutPage({ cartItems, onBackToCart, onOrderComplete }) {
  const [address, setAddress] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [orderError, setOrderError] = useState('')
  const orderErrorTimerRef = useRef(null)

  const setOrderErrorTimed = (msg) => {
    if (orderErrorTimerRef.current) {
      clearTimeout(orderErrorTimerRef.current)
      orderErrorTimerRef.current = null
    }
    setOrderError(msg || '')
    if (msg) {
      orderErrorTimerRef.current = setTimeout(() => {
        setOrderError('')
        orderErrorTimerRef.current = null
      }, 8000)
    }
  }

  useEffect(() => {
    return () => {
      if (orderErrorTimerRef.current) clearTimeout(orderErrorTimerRef.current)
    }
  }, [])

  // Safely parse price to number
  const parsePrice = (price) => {
    if (!price) return 0
    if (typeof price === 'number') return price
    const num = parseFloat(String(price).replace(/[^0-9.-]+/g, ''))
    return isNaN(num) ? 0 : num
  }

  // Calculate total
  const total = cartItems.reduce((sum, item) => {
    return sum + parsePrice(item.price)
  }, 0)

  const handlePaymentSuccess = async (paymentIntent) => {
    if (!address.trim()) {
      setOrderErrorTimed('Please enter a delivery address before completing payment')
      return
    }

    setIsProcessing(true)
    setOrderError('')

    try {
      // Get user from localStorage
      const storedUser = localStorage.getItem('user')
      if (!storedUser) {
        setOrderErrorTimed('User not found. Please log in again.')
        setIsProcessing(false)
        return
      }

      const user = JSON.parse(storedUser)

      // Create order — matches public."Order" (order_id, user_id, total_amount, status, created_at)
      const { data: orderData, error: createOrderError } = await supabase
        .from('Order')
        .insert([{
          user_id: user.user_id,
          total_amount: total,
          status: 'paid',
          created_at: new Date().toISOString(),
        }])
        .select()

      if (createOrderError) {
        throw new Error(createOrderError.message || 'Failed to create order')
      }

      if (!orderData || orderData.length === 0) {
        throw new Error('Order creation failed - no data returned')
      }

      const orderId = orderData[0].order_id

      // Insert order items
      const orderItems = cartItems.map((item) => ({
        order_id: orderId,
        product_id: item.product_id,
        quantity: 1,
        item_price: parsePrice(item.price),
      }))

      const { error: itemsError } = await supabase
        .from('order_item')
        .insert(orderItems)

      if (itemsError) {
        throw new Error(itemsError.message || 'Failed to save order items')
      }

      console.log('✅ Order saved successfully! Order ID:', orderId)
      onOrderComplete?.({ ...orderData[0], items: cartItems })
    } catch (err) {
      console.error('Order error:', err)
      setOrderErrorTimed(err.message || 'Failed to process order')
    }

    setIsProcessing(false)
  }

  const handlePaymentError = (error) => {
    setOrderErrorTimed(error)
  }

  // Check if Stripe is configured
  const isStripeConfigured = !!stripeKey

  return (
    <div className="checkout-container">
      <div className="checkout-header">
        <h2>Checkout</h2>
        <button className="back-btn" onClick={onBackToCart}>
          ← Back to Cart
        </button>
      </div>

      <div className="checkout-content">
        <div className="checkout-items">
          <h3>Delivery Address</h3>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: 8 }}>Delivery Address *</label>
            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter your full delivery address (street, city, postal code, etc.)"
              rows="4"
              required
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '6px',
                border: '1px solid #ccc',
                fontSize: '14px',
                fontFamily: 'inherit',
                boxSizing: 'border-box',
              }}
            />
            {!address.trim() && isProcessing && (
              <p style={{ color: '#dc3545', fontSize: '12px', marginTop: 4 }}>Address is required</p>
            )}
          </div>

          <h3>Order Summary</h3>
          <div className="order-items">
            {cartItems.map((item, index) => (
              <div key={index} className="order-item">
                <div className="order-item-main">
                  <img
                    className="order-item-thumb"
                    src={(item.image_path && String(item.image_path).trim()) || (item.image && String(item.image).trim()) || checkoutThumbPlaceholder}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null
                      e.currentTarget.src = checkoutThumbPlaceholder
                    }}
                  />
                  <div className="item-info">
                    <span className="item-name">{item.name}</span>
                    <span className="item-brand">{item.brand}</span>
                  </div>
                </div>
                <span className="item-price">₱{item.price}</span>
              </div>
            ))}
          </div>
          <div className="order-total">
            <strong>Total:</strong>
            <strong>₱{total.toFixed(2)}</strong>
          </div>
        </div>

        <div className="checkout-payment">
          <h3>Payment Information</h3>
          {orderError && (
            <div style={{
              padding: '12px',
              marginBottom: '16px',
              background: '#f8d7da',
              color: '#721c24',
              borderRadius: '6px',
              border: '1px solid #f5c6cb'
            }}>
              {orderError}
            </div>
          )}

          {!isStripeConfigured ? (
            <div style={{
              padding: '16px',
              background: '#fff3cd',
              color: '#856404',
              borderRadius: '6px',
              border: '1px solid #ffeaa7'
            }}>
              <strong>Payment Configuration Error:</strong> Stripe is not properly configured. Please contact support or try again later.
            </div>
          ) : (
            <Elements stripe={stripePromise}>
              <PaymentForm
                totalAmount={total}
                onPaymentSuccess={handlePaymentSuccess}
                onPaymentError={handlePaymentError}
              />
            </Elements>
          )}
        </div>
      </div>
    </div>
  )
}
