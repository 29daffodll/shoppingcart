import React, { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  ComposedChart,
  Area,
  Line,
} from 'recharts'
import { supabase } from '../../utils/supabase'
import { formatSupabaseTimestamp } from '../../utils/formatDate'

const DEFAULT_CART_METRICS = {
  totalCarts: 0,
  totalItems: 0,
  totalCartValue: '0.00',
  avgCartValue: '0.00',
}

const CHART_COLORS = ['#186bb5', '#20c997', '#ffc107', '#6f42c1', '#fd7e14', '#e83e8c', '#6c757d']

/** Products at or below this stock count count as “limited” on Analytics. */
const LOW_STOCK_MAX = 10

/** No transitions on chart geometry or tooltip when hovering (analytics tab). */
const chartMotionOff = { isAnimationActive: false, animationDuration: 0 }

const tooltipBoxStyle = {
  background: '#fff',
  border: '1px solid #ddd',
  borderRadius: 8,
  padding: '10px 14px',
  fontSize: 13,
  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
}

function OrderStatusTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const entry = payload[0]
  const name = entry.name
  const value = entry.value
  const total = entry.payload && typeof entry.payload.total === 'number' ? entry.payload.total : null
  const pct = total && total > 0 ? Math.round((value / total) * 100) : null
  return (
    <div style={tooltipBoxStyle}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{name}</div>
      <div style={{ color: '#444' }}>
        {value} order{value === 1 ? '' : 's'}
        {pct != null ? ` (${pct}%)` : ''}
      </div>
    </div>
  )
}

function OrdersTrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const rev = payload.find((p) => p.dataKey === 'revenue')
  const ord = payload.find((p) => p.dataKey === 'orders')
  return (
    <div style={tooltipBoxStyle}>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>{label}</div>
      {rev != null && (
        <div style={{ margin: 0, color: rev.color ?? '#186bb5' }}>
          Revenue: ${Number(rev.value).toFixed(2)}
        </div>
      )}
      {ord != null && (
        <div style={{ marginTop: 4, color: ord.color ?? '#20c997' }}>
          Orders: {ord.value}
        </div>
      )}
    </div>
  )
}

/** BarChart defaults to axis tooltips (wide band cursor). Item tooltips + shared={false} fix hover. */
function CartBarTooltipCount({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const title = row?.name ?? payload[0].name ?? 'Item'
  const val = payload[0].value
  return (
    <div style={tooltipBoxStyle}>
      <div style={{ fontWeight: 600 }}>{title}</div>
      <div style={{ marginTop: 4, color: '#444' }}>Count: {val}</div>
    </div>
  )
}

function CartBarTooltipValue({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const title = row?.name ?? payload[0].name ?? 'Item'
  const val = payload[0].value
  return (
    <div style={tooltipBoxStyle}>
      <div style={{ fontWeight: 600 }}>{title}</div>
      <div style={{ marginTop: 4, color: '#444' }}>
        ${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>
  )
}

function productStockQty(p) {
  const q = p?.stock_quantity
  if (q == null || q === '') return null
  const n = Number(q)
  return Number.isNaN(n) ? null : n
}

function isLimitedStockProduct(p) {
  const n = productStockQty(p)
  if (n == null) return false
  return n >= 0 && n <= LOW_STOCK_MAX
}

function AnalyticsKpiCard({
  label,
  value,
  sublabel,
  background,
  borderColor,
  valueColor,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${value}. Go to related admin section.`}
      style={{
        background,
        padding: 20,
        borderRadius: 8,
        border: `1px solid ${borderColor}`,
        textAlign: 'left',
        cursor: 'pointer',
        width: '100%',
        fontFamily: 'inherit',
        boxSizing: 'border-box',
      }}
    >
      <p style={{ margin: '0 0 8px 0', opacity: 0.7, fontSize: 12 }}>{label}</p>
      <h3 style={{ margin: 0, fontSize: 28, color: valueColor }}>{value}</h3>
      {sublabel ? (
        <p style={{ margin: '8px 0 0', opacity: 0.55, fontSize: 11 }}>{sublabel}</p>
      ) : null}
    </button>
  )
}

const emptyDraft = {
  name: '',
  description: '',
  price: '',
  brand: '',
  type: '',
  stock_quantity: '',
  image_path: '',
}

export default function AdminPage() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [activeTab, setActiveTab] = useState('orders')
  const [products, setProducts] = useState([])
  const [draft, setDraft] = useState(emptyDraft)
  const [editing, setEditing] = useState({}) // id -> partial fields
  const [searchTerm, setSearchTerm] = useState('')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [carts, setCarts] = useState([])
  const [cartsLoading, setCartsLoading] = useState(false)
  const [cartItems, setCartItems] = useState({})
  const [cartItemsLoading, setCartItemsLoading] = useState(false)
  const [cartAnalytics, setCartAnalytics] = useState(null)
  const [orderItems, setOrderItems] = useState({})
  const [orderItemsLoading, setOrderItemsLoading] = useState(false)
  const [lowStockOnly, setLowStockOnly] = useState(false)

  const isAdmin = user?.role === 'Admin'

  const goToTab = (id) => {
    if (id === 'products') setLowStockOnly(false)
    setActiveTab(id)
  }

  const openLowStockProducts = () => {
    setLowStockOnly(true)
    setActiveTab('products')
  }

  const loadProducts = async () => {
    setError('')
    setLoading(true)
    const { data, error: e } = await supabase
      .from('product')
      .select('*')
      .order('created_at', { ascending: false })

    if (e) {
      setError(e.message || 'Failed to load products.')
      setProducts([])
    } else {
      setProducts(data ?? [])
    }
    setLoading(false)
  }

  const loadOrders = async () => {
    setError('')
    setOrdersLoading(true)
    const { data, error: e } = await supabase
      .from('Order')
      .select('*')
      .order('created_at', { ascending: false })

    if (e) {
      setError(e.message || 'Failed to load orders.')
      setOrders([])
    } else {
      setOrders(data ?? [])
      // Load order items for each order
      await loadOrderItems(data ?? [])
    }
    setOrdersLoading(false)
  }

  const loadOrderItems = async (ordersData) => {
    setError('')
    setOrderItemsLoading(true)
    const orderItemsMap = {}

    for (const order of ordersData) {
      const { data, error: e } = await supabase
        .from('order_item')
        .select('*, product(name, price)')
        .eq('order_id', order.order_id)

      if (!e) {
        orderItemsMap[order.order_id] = data ?? []
      }
    }
    setOrderItems(orderItemsMap)
    setOrderItemsLoading(false)
  }

  const loadUsers = async () => {
    setError('')
    setUsersLoading(true)
    const { data, error: e } = await supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false })

    if (e) {
      setError(e.message || 'Failed to load users.')
      setUsers([])
    } else {
      setUsers(data ?? [])
    }
    setUsersLoading(false)
  }

  const loadCarts = async () => {
    setError('')
    setCartsLoading(true)
    const { data, error: e } = await supabase
      .from('cart')
      .select('*')
      .order('created_at', { ascending: false })

    if (e) {
      setError(e.message || 'Failed to load carts.')
      setCarts([])
      setCartItems({})
      calculateCartAnalytics([], {})
    } else {
      setCarts(data ?? [])
      // Load cart items for each cart
      await loadCartItems(data ?? [])
    }
    setCartsLoading(false)
  }

  const loadCartItems = async (cartsData) => {
    setError('')
    setCartItemsLoading(true)
    const cartItemsMap = {}

    for (const cart of cartsData) {
      const { data, error: e } = await supabase
        .from('cart_item')
        .select('*, product(name, price)')
        .eq('cart_id', cart.cart_id)

      if (!e) {
        cartItemsMap[cart.cart_id] = data ?? []
      }
    }
    setCartItems(cartItemsMap)
    calculateCartAnalytics(cartsData, cartItemsMap)
    setCartItemsLoading(false)
  }

  const calculateCartAnalytics = (cartsData, cartItemsMap) => {
    let totalCarts = cartsData.length
    let totalCartValue = 0
    let totalItems = 0
    let avgCartValue = 0

    Object.values(cartItemsMap).forEach((items) => {
      items.forEach((item) => {
        totalItems += item.quantity
        if (item.product?.price) {
          totalCartValue += item.product.price * item.quantity
        }
      })
    })

    avgCartValue = totalCarts > 0 ? (totalCartValue / totalCarts).toFixed(2) : 0

    setCartAnalytics({
      totalCarts,
      totalItems,
      totalCartValue: totalCartValue.toFixed(2),
      avgCartValue
    })
  }

  useEffect(() => {
    // Check if user is logged in from localStorage
    const stored = localStorage.getItem('user')
    if (stored) {
      setUser(JSON.parse(stored))
      loadProducts()
      loadOrders()
      loadUsers()
      loadCarts()
    } else {
      setLoading(false)
    }
  }, [])

  const cartMetrics = cartAnalytics ?? DEFAULT_CART_METRICS

  const orderStatusChartData = useMemo(() => {
    const counts = {}
    orders.forEach((o) => {
      const key = (o.status && String(o.status).trim()) || 'Unknown'
      counts[key] = (counts[key] || 0) + 1
    })
    const entries = Object.entries(counts).map(([name, value]) => ({ name, value }))
    const total = entries.reduce((s, e) => s + e.value, 0)
    return entries.map((e) => ({ ...e, total }))
  }, [orders])

  const ordersTrendChartData = useMemo(() => {
    const map = new Map()
    orders.forEach((o) => {
      if (o.created_at == null || o.created_at === '') return
      const t = new Date(o.created_at).getTime()
      if (Number.isNaN(t)) return
      const key = new Date(o.created_at).toISOString().slice(0, 10)
      const cur = map.get(key) || { revenue: 0, orderCount: 0 }
      cur.revenue += Number(o.total_amount) || 0
      cur.orderCount += 1
      map.set(key, cur)
    })
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-30)
      .map(([iso, { revenue, orderCount }]) => ({
        label: new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        revenue: Math.round(revenue * 100) / 100,
        orders: orderCount,
      }))
  }, [orders])

  const cartCountBarData = useMemo(
    () => [
      { name: 'Carts', value: cartMetrics.totalCarts },
      { name: 'Line items', value: cartMetrics.totalItems },
    ],
    [cartMetrics]
  )

  const cartValueBarData = useMemo(
    () => [
      {
        name: 'Total value',
        value: parseFloat(cartMetrics.totalCartValue) || 0,
      },
      {
        name: 'Avg / cart',
        value: parseFloat(cartMetrics.avgCartValue) || 0,
      },
    ],
    [cartMetrics]
  )

  const limitedStockCount = useMemo(
    () => products.filter(isLimitedStockProduct).length,
    [products]
  )

  const filteredProductsCount = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        searchTerm === '' ||
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.brand && p.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.description && p.description.toLowerCase().includes(searchTerm.toLowerCase()))
      const matchesStock = !lowStockOnly || isLimitedStockProduct(p)
      return matchesSearch && matchesStock
    }).length
  }, [products, searchTerm, lowStockOnly])

  const onDraftChange = (key) => (e) => {
    setDraft((d) => ({ ...d, [key]: e.target.value }))
  }

  const onEditChange = (id, key) => (e) => {
    const value = e.target.value
    setEditing((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), [key]: value },
    }))
  }

  const createProduct = async (e) => {
    e.preventDefault()
    setError('')

    if (!draft.name.trim()) {
      setError('Name is required.')
      return
    }
    if (!draft.price.trim()) {
      setError('Price is required.')
      return
    }

    setSaving(true)
    const payload = {
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      price: Number(draft.price),
      brand: draft.brand.trim() || null,
      type: draft.type.trim() || null,
      stock_quantity: draft.stock_quantity ? Number(draft.stock_quantity) : 0,
      image_path: draft.image_path.trim() || null,
    }

    const { error: e1 } = await supabase.from('product').insert(payload)
    if (e1) {
      setError(e1.message || 'Failed to create product.')
      setSaving(false)
      return
    }

    setDraft(emptyDraft)
    await loadProducts()
    setSaving(false)
  }

  const saveRow = async (row) => {
    setError('')
    const patch = editing[row.product_id]
    if (!patch || Object.keys(patch).length === 0) return

    setSaving(true)
    const payload = {
      ...patch,
    }

    if (payload.name != null) payload.name = String(payload.name).trim()
    if (payload.description != null) payload.description = String(payload.description).trim() || null
    if (payload.price != null) payload.price = Number(payload.price)
    if (payload.brand != null) payload.brand = String(payload.brand).trim() || null
    if (payload.type != null) payload.type = String(payload.type).trim() || null
    if (payload.stock_quantity != null) payload.stock_quantity = Number(payload.stock_quantity)
    if (payload.image_path != null) {
      const v = String(payload.image_path).trim()
      payload.image_path = v ? v : null
    }

    const { error: e1 } = await supabase
      .from('product')
      .update(payload)
      .eq('product_id', row.product_id)

    if (e1) {
      setError(e1.message || 'Failed to update product.')
      setSaving(false)
      return
    }

    setEditing((prev) => {
      const next = { ...prev }
      delete next[row.product_id]
      return next
    })

    await loadProducts()
    setSaving(false)
  }

  const deleteRow = async (row) => {
    setError('')
    // basic confirmation without blocking dialogs
    const ok = window.confirm(`Delete "${row.name}"?`)
    if (!ok) return

    setSaving(true)
    const { error: e1 } = await supabase.from('product').delete().eq('product_id', row.product_id)
    if (e1) {
      setError(e1.message || 'Failed to delete product.')
      setSaving(false)
      return
    }
    await loadProducts()
    setSaving(false)
  }

  if (!user) {
    return (
      <main style={{ padding: 24 }}>
        <h2>Admin</h2>
        <p>Please log in first.</p>
      </main>
    )
  }

  if (!isAdmin) {
    return (
      <main style={{ padding: 24 }}>
        <h2>Admin</h2>
        <p>Your account is not marked as an admin. You are logged in as "{user.role}".</p>
      </main>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Sidebar Navigation */}
      <nav style={{
        width: '100%',
        background: '#186bb5',
        padding: '12px 0',
        boxShadow: '0 -2px 8px rgba(0,0,0,0.1)',
        position: 'fixed',
        bottom: 0,
        left: 0,
        zIndex: 50,
        display: 'flex',
        gap: 0
      }}>
        <div style={{ paddingLeft: 20, marginBottom: 0, display: 'none' }}>
          <h3 style={{ margin: 0, color: 'white', fontSize: 18 }}>Admin</h3>
        </div>
        
        {[
          { id: 'orders', label: 'Orders' },
          { id: 'products', label: 'Products' },
          { id: 'carts', label: 'Carts' },
          { id: 'users', label: 'Users' },
          { id: 'analytics', label: 'Analytics' }
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => goToTab(item.id)}
            style={{
              display: 'inline-block',
              padding: '12px 20px',
              background: activeTab === item.id ? 'rgba(255,255,255,0.2)' : 'transparent',
              color: 'white',
              border: 'none',
              textAlign: 'left',
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: activeTab === item.id ? 600 : 400,
              borderTop: activeTab === item.id ? '3px solid white' : '3px solid transparent',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              if (activeTab !== item.id) {
                e.target.style.background = 'rgba(255,255,255,0.1)'
              }
            }}
            onMouseLeave={(e) => {
              if (activeTab !== item.id) {
                e.target.style.background = 'transparent'
              }
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main style={{ padding: 24, flex: 1, width: '100%', overflowY: 'auto', minHeight: '100vh', paddingBottom: 100, position: 'relative', zIndex: 1 }}>
        {error && (
          <div style={{ marginBottom: 16, color: '#b42318', fontWeight: 600, background: '#ffe6e6', padding: 12, borderRadius: 6 }}>
            {error}
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 24 }}>
              <h2 style={{ margin: 0 }}>Orders</h2>
              <span style={{ opacity: 0.75, fontSize: 14 }}>
                View and manage customer orders with itemized details
              </span>
            </div>

            <div style={{ marginBottom: 12 }}>
              <button
                className="add-to-cart-btn"
                type="button"
                onClick={loadOrders}
                disabled={ordersLoading || saving}
              >
                Refresh Orders
              </button>
            </div>

            {ordersLoading ? (
              <p style={{ marginTop: 12 }}>Loading orders…</p>
            ) : orders.length === 0 ? (
              <p style={{ marginTop: 12, opacity: 0.8 }}>
                No orders found.
              </p>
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
                        <h4 style={{ margin: '0 0 8px 0' }}>Order #{order.order_id} - User #{order.user_id}</h4>
                        <span style={{
                          fontSize: 12,
                          opacity: 0.7
                        }}>
                          Created: {formatSupabaseTimestamp(order.created_at, 'datetime')}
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
                          fontWeight: 500
                        }}>
                          {order.status}
                        </span>
                        <span style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: '#186bb5'
                        }}>
                          Total: ${typeof order.total_amount === 'number' ? order.total_amount.toFixed(2) : order.total_amount}
                        </span>
                      </div>
                    </div>

                    {orderItems[order.order_id] && orderItems[order.order_id].length > 0 ? (
                      <div style={{ marginTop: 12, overflowX: 'auto' }}>
                        <table className="cart-table" style={{
                          background: 'white',
                          borderRadius: 6,
                          width: '100%',
                          fontSize: 13
                        }}>
                          <thead>
                            <tr>
                              <th>Item ID</th>
                              <th>Product Name</th>
                              <th>Quantity</th>
                              <th>Item Price</th>
                              <th>Subtotal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {orderItems[order.order_id].map((item) => (
                              <tr key={item.order_item_id}>
                                <td>{item.order_item_id}</td>
                                <td>{item.product?.name || 'N/A'}</td>
                                <td>{item.quantity}</td>
                                <td>${item.item_price?.toFixed(2) || '0.00'}</td>
                                <td>${(item.item_price * item.quantity).toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p style={{ marginTop: 12, fontSize: 12, opacity: 0.7 }}>No items in this order</p>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <h2 style={{ margin: 0 }}>Admin Products</h2>
              <span style={{ opacity: 0.75, fontSize: 14 }}>
                CRUD on <code>product</code> table
              </span>
            </div>

      <section
        style={{
          marginTop: 16,
          background: 'rgb(204, 228, 238)',
          padding: 16,
          borderRadius: 12,
        }}
      >
        <h3 style={{ marginTop: 0 }}>Create product</h3>
        <form
          onSubmit={createProduct}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 10,
            alignItems: 'end',
          }}
        >
          <label style={{ fontWeight: 600 }}>
            Name
            <input
              value={draft.name}
              onChange={onDraftChange('name')}
              style={{ width: '100%', marginTop: 6, padding: 10, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
            />
          </label>
          <label style={{ fontWeight: 600 }}>
            Description
            <input
              value={draft.description}
              onChange={onDraftChange('description')}
              placeholder="Product description"
              style={{ width: '100%', marginTop: 6, padding: 10, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
            />
          </label>
          <label style={{ fontWeight: 600 }}>
            Price
            <input
              inputMode="decimal"
              value={draft.price}
              onChange={onDraftChange('price')}
              placeholder="0.00"
              style={{ width: '100%', marginTop: 6, padding: 10, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
            />
          </label>
          <label style={{ fontWeight: 600 }}>
            Brand
            <input
              value={draft.brand}
              onChange={onDraftChange('brand')}
              placeholder="Brand name"
              style={{ width: '100%', marginTop: 6, padding: 10, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
            />
          </label>
          <label style={{ fontWeight: 600 }}>
            Type
            <input
              value={draft.type}
              onChange={onDraftChange('type')}
              placeholder="Product type"
              style={{ width: '100%', marginTop: 6, padding: 10, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
            />
          </label>
          <label style={{ fontWeight: 600 }}>
            Stock Quantity
            <input
              inputMode="numeric"
              value={draft.stock_quantity}
              onChange={onDraftChange('stock_quantity')}
              placeholder="0"
              style={{ width: '100%', marginTop: 6, padding: 10, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
            />
          </label>
          <label style={{ fontWeight: 600 }}>
            Image Path
            <input
              value={draft.image_path}
              onChange={onDraftChange('image_path')}
              placeholder="/images/..."
              style={{ width: '100%', marginTop: 6, padding: 10, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
            />
          </label>
          <button className="add-to-cart-btn" type="submit" disabled={saving} style={{ marginTop: 0, height: 42 }}>
            {saving ? 'Saving…' : 'Create'}
          </button>
        </form>
      </section>

      <section style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Products by Category</h3>
          <button className="cart-remove-btn" type="button" onClick={loadProducts} disabled={loading || saving}>
            Refresh
          </button>
        </div>
        {lowStockOnly && (
          <div style={{
            marginBottom: 16,
            padding: '12px 14px',
            background: '#fff8e6',
            border: '1px solid #ffe082',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap'
          }}>
            <span style={{ fontSize: 14, color: '#5d4037' }}>
              Showing products with stock ≤ {LOW_STOCK_MAX}{' '}
              <span style={{ opacity: 0.8 }}>(opened from Analytics)</span>
            </span>
            <button type="button" className="cart-remove-btn" onClick={() => setLowStockOnly(false)}>
              Show all products
            </button>
          </div>
        )}
        <div style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Search products by name, brand, or type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              maxWidth: 400,
              padding: 10,
              borderRadius: 6,
              border: '1px solid rgba(0,0,0,0.15)',
              fontSize: 14,
              fontFamily: 'inherit'
            }}
          />
        </div>

        {loading ? (
          <p style={{ marginTop: 12 }}>Loading…</p>
        ) : products.length === 0 ? (
          <p style={{ marginTop: 12, opacity: 0.8 }}>
            No products found. (If you get a 404 here, create a <code>product</code> table in Supabase.)
          </p>
        ) : (
          <>
            {Array.from(new Set(products.map(p => p.type))).sort().map((type) => {
              const filteredProducts = products.filter(p => {
                const matchesType = p.type === type
                const matchesSearch = searchTerm === '' ||
                  p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  (p.brand && p.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
                  (p.description && p.description.toLowerCase().includes(searchTerm.toLowerCase()))
                const matchesStock = !lowStockOnly || isLimitedStockProduct(p)
                return matchesType && matchesSearch && matchesStock
              })
              
              if (filteredProducts.length === 0) return null
              
              return (
                <div key={type} style={{ marginTop: 24, padding: 16, background: '#f5f5f5', borderRadius: 8 }}>
                  <h4 style={{ margin: '0 0 12px 0', textTransform: 'uppercase', fontSize: 14, fontWeight: 600, color: '#186bb5' }}>
                    {type || 'Uncategorized'} ({filteredProducts.length})
                  </h4>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="cart-table" style={{ background: 'white', borderRadius: 10 }}>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Description</th>
                          <th style={{ width: 120 }}>Price</th>
                          <th>Brand</th>
                          <th style={{ width: 100 }}>Stock Qty</th>
                          <th>Image Path</th>
                          <th style={{ width: 220 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.map((p) => {
                          const patch = editing[p.product_id] ?? {}
                          return (
                            <tr key={p.product_id}>
                              <td>
                                <input
                                  value={patch.name ?? p.name ?? ''}
                                  onChange={onEditChange(p.product_id, 'name')}
                                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
                                />
                              </td>
                              <td>
                                <input
                                  value={patch.description ?? p.description ?? ''}
                                  onChange={onEditChange(p.product_id, 'description')}
                                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
                                />
                              </td>
                              <td>
                                <input
                                  inputMode="decimal"
                                  value={patch.price ?? p.price ?? ''}
                                  onChange={onEditChange(p.product_id, 'price')}
                                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
                                />
                              </td>
                              <td>
                                <input
                                  value={patch.brand ?? p.brand ?? ''}
                                  onChange={onEditChange(p.product_id, 'brand')}
                                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
                                />
                              </td>
                              <td>
                                <input
                                  inputMode="numeric"
                                  value={patch.stock_quantity ?? p.stock_quantity ?? ''}
                                  onChange={onEditChange(p.product_id, 'stock_quantity')}
                                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
                                />
                              </td>
                              <td>
                                <input
                                  value={patch.image_path ?? p.image_path ?? ''}
                                  onChange={onEditChange(p.product_id, 'image_path')}
                                  placeholder="/images/..."
                                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid rgba(0,0,0,0.15)' }}
                                />
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                                  <button
                                    className="cart-remove-btn"
                                    type="button"
                                    onClick={() => saveRow(p)}
                                    disabled={saving || !editing[p.product_id]}
                                  >
                                    Save
                                  </button>
                                  <button
                                    className="cart-remove-btn"
                                    type="button"
                                    onClick={() => deleteRow(p)}
                                    disabled={saving}
                                    style={{ background: '#b42318' }}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })}
            {filteredProductsCount === 0 && (
              <p style={{ marginTop: 20, opacity: 0.85 }}>
                No products match the current filters
                {lowStockOnly ? ` (stock ≤ ${LOW_STOCK_MAX})` : ''}
                {searchTerm ? ' and search' : ''}. Try adjusting search or use “Show all products”.
              </p>
            )}
              </>
            )}
          </section>
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 24 }}>
              <h2 style={{ margin: 0 }}>Users</h2>
              <span style={{ opacity: 0.75, fontSize: 14 }}>
                View all registered users
              </span>
            </div>

            <div style={{ marginBottom: 12 }}>
              <button
                className="add-to-cart-btn"
                type="button"
                onClick={loadUsers}
                disabled={usersLoading || saving}
              >
                Refresh Users
              </button>
            </div>

            {usersLoading ? (
              <p style={{ marginTop: 12 }}>Loading users…</p>
            ) : users.length === 0 ? (
              <p style={{ marginTop: 12, opacity: 0.8 }}>
                No users found.
              </p>
            ) : (
              <div style={{ overflowX: 'auto', background: '#f5f5f5', borderRadius: 8, padding: 16 }}>
                <table className="cart-table" style={{ background: 'white', borderRadius: 10, width: '100%' }}>
                  <thead>
                    <tr>
                      <th>User ID</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Created At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.user_id}>
                        <td>{u.user_id}</td>
                        <td>{u.email}</td>
                        <td>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: 4,
                            background: u.role === 'Admin' ? '#d1ecf1' : '#e2e3e5',
                            color: u.role === 'Admin' ? '#0c5460' : '#383d41',
                            fontSize: 12,
                            fontWeight: 500
                          }}>
                            {u.role || 'User'}
                          </span>
                        </td>
                        <td>{formatSupabaseTimestamp(u.created_at, 'datetime')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0 }}>Analytics</h2>
              <span style={{ opacity: 0.75, fontSize: 14 }}>
                Charts, cards, and revenue trends
              </span>
            </div>
            {cartsLoading && cartAnalytics === null && (
              <p style={{ margin: '0 0 16px', opacity: 0.65, fontSize: 13 }}>Loading cart metrics…</p>
            )}

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 16,
              marginBottom: 24
            }}>
              <AnalyticsKpiCard
                label="Total Carts"
                value={cartMetrics.totalCarts}
                sublabel="Open Carts tab"
                background="#d1ecf1"
                borderColor="#bee5eb"
                valueColor="#0c5460"
                onClick={() => goToTab('carts')}
              />
              <AnalyticsKpiCard
                label="Items in Carts"
                value={cartMetrics.totalItems}
                sublabel="Open Carts tab"
                background="#d4edda"
                borderColor="#c3e6cb"
                valueColor="#155724"
                onClick={() => goToTab('carts')}
              />
              <AnalyticsKpiCard
                label="Total Cart Value"
                value={`$${cartMetrics.totalCartValue}`}
                sublabel="Open Carts tab"
                background="#fff3cd"
                borderColor="#ffeeba"
                valueColor="#856404"
                onClick={() => goToTab('carts')}
              />
              <AnalyticsKpiCard
                label="Avg Cart Value"
                value={`$${cartMetrics.avgCartValue}`}
                sublabel="Open Carts tab"
                background="#e7d4f5"
                borderColor="#d8c5e6"
                valueColor="#5a0f5f"
                onClick={() => goToTab('carts')}
              />
              <AnalyticsKpiCard
                label="Limited stocks"
                value={limitedStockCount}
                sublabel={`Products with stock ≤ ${LOW_STOCK_MAX} · Open Products`}
                background="#fdecea"
                borderColor="#f5c6cb"
                valueColor="#b42318"
                onClick={openLowStockProducts}
              />
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
              gap: 20,
              marginBottom: 24
            }}>
              <div style={{
                background: 'white',
                border: '1px solid #e0e0e0',
                borderRadius: 10,
                padding: '16px 12px 8px',
                minHeight: 300
              }}>
                <h3 style={{ margin: '0 0 4px 12px', fontSize: 16, color: '#050202' }}>Orders by status</h3>
                <p style={{ margin: '0 0 12px 12px', fontSize: 12, opacity: 0.65 }}>Share of all orders</p>
                {orderStatusChartData.length === 0 ? (
                  <p style={{ padding: 24, textAlign: 'center', opacity: 0.6, fontSize: 14 }}>No orders yet</p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart {...chartMotionOff}>
                      <Pie
                        data={orderStatusChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={88}
                        paddingAngle={2}
                        label={false}
                        {...chartMotionOff}
                      >
                        {orderStatusChartData.map((_, i) => (
                          <Cell key={`status-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<OrderStatusTooltip />} {...chartMotionOff} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div style={{
                background: 'white',
                border: '1px solid #e0e0e0',
                borderRadius: 10,
                padding: '16px 12px 8px',
                minHeight: 300
              }}>
                <h3 style={{ margin: '0 0 4px 12px', fontSize: 16, color: '#050202' }}>Revenue & order volume</h3>
                <p style={{ margin: '0 0 12px 12px', fontSize: 12, opacity: 0.65 }}>By day (last {Math.min(ordersTrendChartData.length, 30)} days with sales)</p>
                {ordersTrendChartData.length === 0 ? (
                  <p style={{ padding: 24, textAlign: 'center', opacity: 0.6, fontSize: 14 }}>No dated orders to chart</p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={ordersTrendChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} {...chartMotionOff}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                      <YAxis yAxisId="left" tick={{ fontSize: 11 }} width={44} tickFormatter={(v) => `$${v}`} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} width={36} allowDecimals={false} />
                      <Tooltip content={<OrdersTrendTooltip />} cursor={{ stroke: '#186bb5', strokeWidth: 1, strokeDasharray: '4 4' }} {...chartMotionOff} />
                      <Legend />
                      <Area yAxisId="left" type="monotone" dataKey="revenue" name="Revenue" fill="#186bb5" fillOpacity={0.2} stroke="#186bb5" strokeWidth={2} {...chartMotionOff} />
                      <Line yAxisId="right" type="monotone" dataKey="orders" name="Orders" stroke="#20c997" strokeWidth={2} dot={{ r: 3 }} {...chartMotionOff} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
              gap: 20
            }}>
              <div style={{
                background: 'white',
                border: '1px solid #e0e0e0',
                borderRadius: 10,
                padding: 16,
                minHeight: 260
              }}>
                <h3 style={{ margin: '0 0 4px 0', fontSize: 16, color: '#050202' }}>Cart activity</h3>
                <p style={{ margin: '0 0 12px 0', fontSize: 12, opacity: 0.65 }}>Carts and line items</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={cartCountBarData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} {...chartMotionOff}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} width={36} allowDecimals={false} />
                    <Tooltip content={<CartBarTooltipCount />} shared={false} cursor={false} {...chartMotionOff} />
                    <Bar dataKey="value" name="Count" fill="#186bb5" radius={[6, 6, 0, 0]} {...chartMotionOff} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div style={{
                background: 'white',
                border: '1px solid #e0e0e0',
                borderRadius: 10,
                padding: 16,
                minHeight: 260
              }}>
                <h3 style={{ margin: '0 0 4px 0', fontSize: 16, color: '#050202' }}>Cart value</h3>
                <p style={{ margin: '0 0 12px 0', fontSize: 12, opacity: 0.65 }}>Totals in dollars</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={cartValueBarData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} {...chartMotionOff}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} width={44} tickFormatter={(v) => `$${v}`} />
                    <Tooltip content={<CartBarTooltipValue />} shared={false} cursor={false} {...chartMotionOff} />
                    <Bar dataKey="value" name="Amount" fill="#6f42c1" radius={[6, 6, 0, 0]} {...chartMotionOff} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Carts Tab */}
        {activeTab === 'carts' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 24 }}>
              <h2 style={{ margin: 0 }}>Shopping Carts</h2>
              <span style={{ opacity: 0.75, fontSize: 14 }}>
                View customer carts and cart history
              </span>
            </div>

            <div style={{ marginBottom: 12 }}>
              <button
                className="add-to-cart-btn"
                type="button"
                onClick={loadCarts}
                disabled={cartsLoading || saving}
              >
                Refresh Carts
              </button>
            </div>

            {cartsLoading ? (
              <p style={{ marginTop: 12 }}>Loading carts…</p>
            ) : carts.length === 0 ? (
              <p style={{ marginTop: 12, opacity: 0.8 }}>
                No carts found.
              </p>
            ) : (
              <>
                {carts.map((cart) => (
                  <div key={cart.cart_id} style={{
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
                      <h4 style={{ margin: 0 }}>Cart #{cart.cart_id} - User #{cart.user_id}</h4>
                      <span style={{
                        fontSize: 12,
                        opacity: 0.7
                      }}>
                        Created: {formatSupabaseTimestamp(cart.created_at, 'datetime')}
                      </span>
                    </div>
                    <span style={{
                      fontSize: 12,
                      opacity: 0.7
                    }}>
                      Updated: {formatSupabaseTimestamp(cart.updated_at, 'datetime')}
                    </span>

                    {cartItems[cart.cart_id] && cartItems[cart.cart_id].length > 0 ? (
                      <div style={{ marginTop: 12, overflowX: 'auto' }}>
                        <table className="cart-table" style={{
                          background: 'white',
                          borderRadius: 6,
                          width: '100%',
                          fontSize: 13
                        }}>
                          <thead>
                            <tr>
                              <th>Item ID</th>
                              <th>Product Name</th>
                              <th>Product Price</th>
                              <th>Quantity</th>
                              <th>Subtotal</th>
                              <th>Added At</th>
                            </tr>
                          </thead>
                          <tbody>
                            {cartItems[cart.cart_id].map((item) => (
                              <tr key={item.cart_item_id}>
                                <td>{item.cart_item_id}</td>
                                <td>{item.product?.name || 'N/A'}</td>
                                <td>${item.product?.price?.toFixed(2) || '0.00'}</td>
                                <td>{item.quantity}</td>
                                <td>${((item.product?.price || 0) * item.quantity).toFixed(2)}</td>
                                <td>{formatSupabaseTimestamp(item.added_at, 'datetime')}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p style={{ marginTop: 12, fontSize: 12, opacity: 0.7 }}>No items in this cart</p>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  )
}



