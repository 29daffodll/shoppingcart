import React, { useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'
import { formatSupabaseTimestamp } from '../../utils/formatDate'

export default function OrderDetailsPage({ orderId }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [order, setOrder] = useState(null)
  const [orderItems, setOrderItems] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (stored) {
      setUser(JSON.parse(stored))
    }
    if (orderId) {
      loadOrderDetails(orderId)
    }
  }, [orderId])

  const loadOrderDetails = async (id) => {
    setError('')
    setLoading(true)
    const { data, error: e } = await supabase
      .from('Order')
      .select('*')
      .eq('order_id', id)
      .single()

    if (e) {
      setError(e.message || 'Failed to load order.')
      setOrder(null)
    } else {
      setOrder(data)
      await loadOrderItems(data.order_id)
    }
    setLoading(false)
  }

  const loadOrderItems = async (id) => {
    const { data, error: e } = await supabase
      .from('order_item')
      .select('*, product(name, description, price, image_path)')
      .eq('order_id', id)

    if (!e) {
      setOrderItems(data ?? [])
    }
  }

  const calculateSubtotal = () => {
    return orderItems.reduce((sum, item) => sum + (item.item_price * item.quantity), 0)
  }

  if (!user) {
    return (
      <main style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
        <h2>Order Details</h2>
        <p>Please log in to view order details.</p>
        <button
          onClick={() => { window.location.hash = '#login' }}
          style={{
            color: '#186bb5',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            textDecoration: 'underline',
            fontWeight: 600
          }}
        >
          Go to Login
        </button>
      </main>
    )
  }

  if (loading) {
    return (
      <main style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
        <p>Loading order details…</p>
      </main>
    )
  }

  if (error || !order) {
    return (
      <main style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
        <h2>Order Details</h2>
        <p style={{ color: '#b42318', fontWeight: 600 }}>{error || 'Order not found.'}</p>
        <button
          onClick={() => { window.location.hash = '#order-history' }}
          style={{
            color: '#186bb5',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            textDecoration: 'underline',
            fontWeight: 600
          }}
        >
          Back to Orders
        </button>
      </main>
    )
  }

  const subtotal = calculateSubtotal()

  return (
    <main style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: '0 0 8px 0' }}>Order Receipt</h2>
          <p style={{ margin: 0, opacity: 0.7 }}>Order #{order.order_id}</p>
        </div>
        <button
          onClick={() => { window.location.hash = '#order-history' }}
          style={{
            color: '#186bb5',
            background: 'white',
            border: '1px solid #186bb5',
            padding: '8px 16px',
            borderRadius: 6,
            cursor: 'pointer',
            fontWeight: 600
          }}
        >
          Back to Orders
        </button>
      </div>

      {/* Order Status and Summary */}
      <div style={{
        background: '#f5f5f5',
        padding: 16,
        borderRadius: 8,
        marginBottom: 24,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: 16
      }}>
        <div>
          <p style={{ margin: '0 0 4px 0', opacity: 0.7, fontSize: 12 }}>Status</p>
          <span style={{
            padding: '4px 12px',
            borderRadius: 4,
            background: order.status === 'paid' ? '#d4edda' : order.status === 'pending' ? '#fff3cd' : order.status === 'shipped' ? '#d1ecf1' : '#e2e3e5',
            color: order.status === 'paid' ? '#155724' : order.status === 'pending' ? '#856404' : order.status === 'shipped' ? '#0c5460' : '#383d41',
            fontSize: 12,
            fontWeight: 500,
            textTransform: 'capitalize'
          }}>
            {order.status}
          </span>
        </div>
        <div>
          <p style={{ margin: '0 0 4px 0', opacity: 0.7, fontSize: 12 }}>Order Date</p>
          <p style={{ margin: 0, fontWeight: 600 }}>{formatSupabaseTimestamp(order.created_at, 'date')}</p>
        </div>
        <div>
          <p style={{ margin: '0 0 4px 0', opacity: 0.7, fontSize: 12 }}>Total Amount</p>
          <p style={{ margin: 0, fontWeight: 600, fontSize: 16, color: '#186bb5' }}>
            ${typeof order.total_amount === 'number' ? order.total_amount.toFixed(2) : order.total_amount}
          </p>
        </div>
      </div>

      {/* Order Items */}
      <div style={{ background: 'white', border: '1px solid #e0e0e0', borderRadius: 8, overflow: 'hidden', marginBottom: 24 }}>
        <div style={{ background: '#186bb5', color: 'white', padding: 16 }}>
          <h3 style={{ margin: 0 }}>Order Items</h3>
        </div>

        {orderItems.length > 0 ? (
          <div>
            {orderItems.map((item, idx) => (
              <div
                key={item.order_item_id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '80px 1fr 100px 100px',
                  gap: 16,
                  alignItems: 'center',
                  padding: 16,
                  borderBottom: idx < orderItems.length - 1 ? '1px solid #e0e0e0' : 'none'
                }}
              >
                {item.product?.image_path ? (
                  <img
                    src={item.product.image_path}
                    alt={item.product.name}
                    style={{
                      width: 80,
                      height: 80,
                      objectFit: 'cover',
                      borderRadius: 6
                    }}
                  />
                ) : (
                  <div style={{
                    width: 80,
                    height: 80,
                    background: '#e0e0e0',
                    borderRadius: 6,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    opacity: 0.5
                  }}>
                    No image
                  </div>
                )}
                <div>
                  <h5 style={{ margin: '0 0 4px 0' }}>{item.product?.name}</h5>
                  <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>
                    {item.product?.description}
                  </p>
                </div>
                <div>
                  <p style={{ margin: '0 0 4px 0', opacity: 0.7, fontSize: 12 }}>Qty</p>
                  <p style={{ margin: 0, fontWeight: 600 }}>{item.quantity}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: '0 0 4px 0', opacity: 0.7, fontSize: 12 }}>Subtotal</p>
                  <p style={{ margin: 0, fontWeight: 600, fontSize: 14 }}>
                    ${(item.item_price * item.quantity).toFixed(2)}
                  </p>
                </div>
              </div>
            ))}

            {/* Summary */}
            <div style={{
              background: '#f5f5f5',
              padding: 16,
              borderTop: '1px solid #e0e0e0'
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 40,
                maxWidth: '400px',
                marginLeft: 'auto'
              }}>
                <div>
                  <p style={{ margin: 0, opacity: 0.7 }}>Subtotal:</p>
                  <p style={{ margin: 0, fontWeight: 600 }}>${subtotal.toFixed(2)}</p>
                </div>
                <div>
                  <p style={{ margin: 0, opacity: 0.7 }}>Total:</p>
                  <p style={{ margin: 0, fontWeight: 600, fontSize: 16, color: '#186bb5' }}>
                    ${typeof order.total_amount === 'number' ? order.total_amount.toFixed(2) : order.total_amount}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: 24, textAlign: 'center', opacity: 0.7 }}>
            <p>No items found in this order.</p>
          </div>
        )}
      </div>

      {/* Print Button */}
      <div style={{ textAlign: 'center' }}>
        <button
          onClick={() => window.print()}
          style={{
            padding: '10px 20px',
            background: '#186bb5',
            color: 'white',
            border: 'none',
            borderRadius: 6,
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: 14
          }}
        >
          Print Receipt
        </button>
      </div>
    </main>
  )
}
