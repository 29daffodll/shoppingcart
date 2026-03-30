import React from 'react'

const thumbPlaceholder = 'https://via.placeholder.com/48x48/e8e8e8/999999?text=+'

function itemThumbSrc(item) {
  const u = item?.image_path || item?.image
  return u && String(u).trim() ? String(u).trim() : thumbPlaceholder
}

export default function Cart({ items = [], onRemove, onClose, onCheckout }) {
  // compute numeric total from price (handles both numbers and strings)
  const total = items.reduce((sum, item) => {
    let num = 0
    if (!item || item.price == null) {
      num = 0
    } else if (typeof item.price === 'number') {
      num = item.price
    } else if (typeof item.price === 'string') {
      const cleaned = String(item.price).replace(/[^0-9.-]+/g, '')
      num = parseFloat(cleaned) || 0
    } else {
      num = 0
    }
    return sum + (isNaN(num) ? 0 : num)
  }, 0)

  return (
    <div className="cart">
      {onClose && (
        <button className="cart-close-btn" onClick={onClose}>&times;</button>
      )}
      <h2>Shopping Cart</h2>
      {items.length === 0 ? (
        <p>Your cart is empty.</p>
      ) : (
        <>
          <table className="cart-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Price</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index} className="cart-item">
                  <td className="cart-item-info">
                    <img
                      className="cart-item-thumb"
                      src={itemThumbSrc(item)}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null
                        e.currentTarget.src = thumbPlaceholder
                      }}
                    />
                    <span>{item.name}</span>
                  </td>
                  <td className="cart-item-price">{item.price}</td>
                  <td>
                    {onRemove && (
                      <button
                        className="cart-remove-btn"
                        onClick={() => onRemove(index)}
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="cart-total">
            Total: ₱{total.toFixed(2)}
          </div>
          {onCheckout && items.length > 0 && (
            <button className="checkout-btn" onClick={onCheckout}>
              Proceed to Checkout
            </button>
          )}
        </>
      )}
    </div>
  )
}
