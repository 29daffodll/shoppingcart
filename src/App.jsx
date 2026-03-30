import { useEffect, useState } from 'react'
import Footer from './components/footer'
import ItemCard from './components/itemcard'
import Header from './components/header'
import Cart from './components/cart'
import LoginPage from './pages/login'
import AdminPage from './pages/admin'
import CheckoutPage from './pages/checkout'
import OrderHistoryPage from './pages/orderhistory'
import OrderDetailsPage from './pages/orderdetails'
import UserProfile from './components/userprofile'

const routeFromHash = (hash) => {
  if (hash === '#admin') return 'admin'
  if (hash === '#login') return 'login'
  if (hash === '#checkout') return 'checkout'
  if (hash.startsWith('#order-history')) return 'order-history'
  if (hash.startsWith('#order-details/')) return 'order-details'
  if (hash === '#account-profile') return 'account-profile'
  return 'shop'
}

const getOrderIdFromHash = (hash) => {
  const match = hash.match(/#order-details\/(\d+)/)
  return match ? match[1] : null
}

function App() {
  const [cartItems, setCartItems] = useState(() => {
    const stored = localStorage.getItem('cartItems')
    return stored ? JSON.parse(stored) : []
  })
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [notification, setNotification] = useState('')
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('user')
    return stored ? JSON.parse(stored) : null
  })
  // Open login popup only when no hash is set and no user is logged in.
  const [route, setRoute] = useState(() => {
    const stored = localStorage.getItem('user')
    if (stored) return routeFromHash(window.location.hash) || 'shop'
    return window.location.hash ? routeFromHash(window.location.hash) : 'login'
  })

  const showNotification = (msg) => {
    setNotification(msg)
    setTimeout(() => setNotification(''), 2000)
  }

  const addToCart = (item) => {
    setCartItems((prev) => [...prev, item])
    showNotification(`${item.name} added to cart!`)
  }

  const removeFromCart = (index) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index))
  }

  const toggleCart = () => {
    setIsCartOpen((prev) => !prev)
  }

  const goToShop = () => {
    setIsCartOpen(false)
    setRoute('shop')
    window.location.hash = '#PIANOS'
  }

  const goToCheckout = () => {
    setIsCartOpen(false)
    setRoute('checkout')
    window.location.hash = '#checkout'
  }

  const handleOrderComplete = (orderData) => {
    showNotification('Order placed successfully! Thank you for your purchase.')
    setCartItems([])
    goToShop()
  }

  useEffect(() => {
    const onHashChange = () => {
      const nextRoute = routeFromHash(window.location.hash)
      setRoute(nextRoute)
      if (nextRoute !== 'shop') setIsCartOpen(false)
    }

    // Sync route on mount (covers direct loads to #admin).
    onHashChange()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (route !== 'login') return

    const onKeyDown = (e) => {
      if (e.key === 'Escape') goToShop()
    }

    // Prevent background scrolling while the popup is open.
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [route])

  // Save cart items to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('cartItems', JSON.stringify(cartItems))
  }, [cartItems])

  return (
    <>
      <Header onCartClick={toggleCart} user={user} onUserChange={setUser} />

      {/* bubble-style pop-up cart */}
      {route === 'shop' && isCartOpen && (
        <Cart
          items={cartItems}
          onRemove={removeFromCart}
          onClose={() => setIsCartOpen(false)}
          onCheckout={goToCheckout}
        />
      )}

      {/* Keep shop content visible behind the login popup */}
      {route === 'admin' || route === 'checkout' || route === 'order-history' || route === 'order-details' || route === 'account-profile' ? null : <ItemCard onAddToCart={addToCart} />}

      {route === 'checkout' && (
        <CheckoutPage
          cartItems={cartItems}
          onBackToCart={() => {
            setRoute('shop')
            window.location.hash = '#PIANOS'
          }}
          onOrderComplete={handleOrderComplete}
        />
      )}

      {route === 'admin' && <AdminPage />}

      {route === 'order-history' && <OrderHistoryPage />}

      {route === 'order-details' && <OrderDetailsPage orderId={getOrderIdFromHash(window.location.hash)} />}

      {route === 'account-profile' && <UserProfile />}

      {route === 'login' && (
        <div
          className="login-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Login and Sign Up"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) goToShop()
          }}
        >
          <div className="login-modal">
            <button
              type="button"
              className="login-close-btn"
              onClick={goToShop}
              aria-label="Close login"
            >
              ×
            </button>
            <LoginPage onLoginSuccess={(userData) => {
              setUser(userData)
              setTimeout(() => goToShop(), 1000)
            }} />
          </div>
        </div>
      )}

      {/* floating notification bubble */}
      {notification && <div className="notification">{notification}</div>}

      <Footer />
    </>
  )
}

export default App
