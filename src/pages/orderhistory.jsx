import React, { useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'
import { formatSupabaseTimestamp } from '../../utils/formatDate'

const orderHistoryThumbPlaceholder = 'https://via.placeholder.com/44x44/e8e8e8/999999?text=+'

export default function OrderHistoryPage() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [orders, setOrders] = useState([])
  const [orderItems, setOrderItems] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (stored) {
      const userData = JSON.parse(stored)
      setUser(userData)
      loadOrders(userData.user_id)
    } else {
      setLoading(false)
    }
  }, [])

  const loadOrders = async (userId) => {
    setError('')
    setLoading(true)
    const { data, error: e } = await supabase
      .from('Order')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (e) {
      setError(e.message || 'Failed to load orders.')
      setOrders([])
    } else {
      setOrders(data ?? [])
      await loadOrderItems(data ?? [])
    }
    setLoading(false)
  }

  const loadOrderItems = async (ordersData) => {
    const orderItemsMap = {}

    for (const order of ordersData) {
      const { data, error: e } = await supabase
        .from('order_item')
        .select('*, product(name, price, image_path)')
        .eq('order_id', order.order_id)

      if (!e) {
        orderItemsMap[order.order_id] = data ?? []
      }
    }
    setOrderItems(orderItemsMap)
  }

  if (!user) {
    return (
      <main style={{ padding: 24, maxWidth: 1200, margin: '0 auto' }}>
        <h2>Order History</h2>
        <p>Please log in to view your orders.</p>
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

  return (
    <main style={{ padding: 24, maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: '0 0 8px 0' }}>Order History</h2>
        <p style={{ margin: 0, opacity: 0.7 }}>View all your past orders</p>
      </div>

      {error && (
        <div style={{ marginBottom: 16, color: '#b42318', fontWeight: 600, background: '#ffe6e6', padding: 12, borderRadius: 6 }}>
          {error}
        </div>
      )}

      {loading ? (
        <p>Loading your orders…</p>
      ) : orders.length === 0 ? (
        <div style={{ background: '#f5f5f5', padding: 32, borderRadius: 8, textAlign: 'center' }}>
          <p style={{ margin: 0, opacity: 0.7 }}>You haven't placed any orders yet.</p>
          <button
            onClick={() => { window.location.hash = '#PIANOS' }}
            style={{
              display: 'inline-block',
              marginTop: 12,
              color: 'white',
              background: '#186bb5',
              padding: '10px 20px',
              borderRadius: 6,
              textDecoration: 'none',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <>
          {orders.map((order) => (
            <div key={order.order_id} style={{
              marginBottom: 20,
              background: '#f5f5f5',
              borderRadius: 8,
              padding: 16,
              border: '1px solid #e0e0e0'
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12
              }}>
                <div>
                  <h4 style={{ margin: '0 0 8px 0' }}>Order #{order.order_id}</h4>
                  <span style={{
                    fontSize: 12,
                    opacity: 0.7
                  }}>
                    Placed: {formatSupabaseTimestamp(order.created_at, 'date')}
                  </span>
                </div>
                <div style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'center'
                }}>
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
                  <span style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: '#186bb5'
                  }}>
                    ${typeof order.total_amount === 'number' ? order.total_amount.toFixed(2) : order.total_amount}
                  </span>
                </div>
              </div>

              {orderItems[order.order_id] && orderItems[order.order_id].length > 0 ? (
                <div style={{ marginTop: 12 }}>
                  <h5 style={{ margin: '0 0 8px 0', fontSize: 13, opacity: 0.7 }}>Items:</h5>
                  <div style={{ background: 'white', borderRadius: 6, padding: 12 }}>
                    {orderItems[order.order_id].map((item, idx) => (
                      <div
                        key={item.order_item_id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                          paddingBottom: 8,
                          paddingTop: 8,
                          borderBottom: idx < orderItems[order.order_id].length - 1 ? '1px solid #e0e0e0' : 'none'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                          <img
                            src={(item.product?.image_path && String(item.product.image_path).trim()) || orderHistoryThumbPlaceholder}
                            alt=""
                            loading="lazy"
                            style={{
                              width: 44,
                              height: 44,
                              objectFit: 'cover',
                              borderRadius: 6,
                              flexShrink: 0,
                              background: '#eee'
                            }}
                            onError={(e) => {
                              e.currentTarget.onerror = null
                              e.currentTarget.src = orderHistoryThumbPlaceholder
                            }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <p style={{ margin: 0, fontWeight: 500 }}>{item.product?.name}</p>
                            <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>Qty: {item.quantity}</p>
                          </div>
                        </div>
                        <p style={{ margin: 0, fontWeight: 600 }}>${(item.item_price * item.quantity).toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p style={{ marginTop: 12, fontSize: 12, opacity: 0.7 }}>No items in this order</p>
              )}

              <button
                onClick={() => { window.location.hash = `#order-details/${order.order_id}` }}
                style={{
                  display: 'inline-block',
                  marginTop: 12,
                  padding: '8px 16px',
                  background: '#186bb5',
                  color: 'white',
                  borderRadius: 6,
                  textDecoration: 'none',
                  fontSize: 13,
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                View Details
              </button>
            </div>
          ))}
        </>
      )}
    </main>
  )
}
