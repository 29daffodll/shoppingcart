import React, { useState, useEffect } from 'react'
import { supabase } from '../../utils/supabase'

export default function ItemCard({ onAddToCart }) {
  const [pianos, setPianos] = useState([])
  const [drums, setDrums] = useState([])
  const [guitars, setGuitars] = useState([])
  const [speakers, setSpeakers] = useState([])
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [priceFilter, setPriceFilter] = useState({ min: 0, max: 1000000 })
  const [inStockOnly, setInStockOnly] = useState(false)
  const [sortBy, setSortBy] = useState('name') // name, price-low, price-high

  useEffect(() => {
    loadPianos()
    loadDrums()
    loadGuitars()
    loadSpeakers()
  }, [])

  const loadPianos = async () => {
    const { data, error } = await supabase
      .from('product')
      .select('*')
      .eq('type', 'piano')

    if (error) {
      console.error('Error loading pianos:', error)
    } else {
      setPianos(data || [])
    }
  }

  const loadDrums = async () => {
    const { data, error } = await supabase
      .from('product')
      .select('*')
      .eq('type', 'drums')

    if (error) {
      console.error('Error loading drums:', error)
    } else {
      setDrums(data || [])
    }
  }

  const loadGuitars = async () => {
    const { data, error } = await supabase
      .from('product')
      .select('*')
      .eq('type', 'guitar')

    if (error) {
      console.error('Error loading guitars:', error)
    } else {
      setGuitars(data || [])
    }
  }

  const loadSpeakers = async () => {
    const { data, error } = await supabase
      .from('product')
      .select('*')
      .eq('type', 'speakers')

    if (error) {
      console.error('Error loading speakers:', error)
    } else {
      setSpeakers(data || [])
    }
  }

  const filterAndSortProducts = (products) => {
    let filtered = products.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (item.brand && item.brand.toLowerCase().includes(searchTerm.toLowerCase()))
      const matchesPrice = item.price >= priceFilter.min && item.price <= priceFilter.max
      const matchesStock = !inStockOnly || item.stock_quantity > 0
      return matchesSearch && matchesPrice && matchesStock
    })

    // Sort
    if (sortBy === 'price-low') {
      filtered.sort((a, b) => a.price - b.price)
    } else if (sortBy === 'price-high') {
      filtered.sort((a, b) => b.price - a.price)
    } else {
      filtered.sort((a, b) => a.name.localeCompare(b.name))
    }

    return filtered
  }

  const handleAddToCart = (item) => {
    if (item.stock_quantity <= 0) {
      alert('This item is out of stock')
      return
    }
    onAddToCart(item)
  }

  const ProductCard = ({ item }) => (
    <div key={item.product_id} className='item-card' onClick={() => setSelectedProduct(item)} style={{ position: 'relative' }}>
      <img src={item.image_path || 'https://via.placeholder.com/180'} alt={item.name} />
      {item.stock_quantity <= 0 && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontSize: 18,
          fontWeight: 'bold',
          borderRadius: 8
        }}>
          OUT OF STOCK
        </div>
      )}
      {item.stock_quantity <= 5 && item.stock_quantity > 0 && (
        <div style={{
          position: 'absolute',
          top: 8,
          right: 8,
          background: '#ff6b6b',
          color: 'white',
          padding: '4px 8px',
          borderRadius: 4,
          fontSize: 12,
          fontWeight: 'bold'
        }}>
          Only {item.stock_quantity} left
        </div>
      )}
      <h3>{item.name}</h3>
      <p>Price: ₱{item.price}</p>
      <button 
        className='add-to-cart-btn' 
        disabled={item.stock_quantity <= 0}
        style={{ opacity: item.stock_quantity <= 0 ? 0.5 : 1, cursor: item.stock_quantity <= 0 ? 'not-allowed' : 'pointer' }}
        onClick={(e) => { e.stopPropagation(); handleAddToCart(item); }}
      >
        {item.stock_quantity <= 0 ? 'Out of Stock' : 'Add to Cart'}
      </button>
    </div>
  )

  return (
    <>
      {/* Search and Filter Section */}
      <section style={{ padding: '20px', background: '#f9f9f9', borderBottom: '1px solid #e0e0e0' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <h3 style={{ margin: '0 0 16px 0' }}>Search & Filter</h3>
          
          {/* Search Bar */}
          <div style={{ marginBottom: 16 }}>
            <input
              type="text"
              placeholder="Search by product name or brand..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                maxWidth: 400,
                padding: '10px 12px',
                borderRadius: 6,
                border: '1px solid #ccc',
                fontSize: 14,
                fontFamily: 'inherit'
              }}
            />
          </div>

          {/* Filter Controls */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 16
          }}>
            {/* Price Range */}
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 13 }}>Price Range</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="number"
                  placeholder="Min"
                  value={priceFilter.min}
                  onChange={(e) => setPriceFilter({ ...priceFilter, min: Number(e.target.value) })}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: 4,
                    border: '1px solid #ccc',
                    fontSize: 12
                  }}
                />
                <span>-</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={priceFilter.max}
                  onChange={(e) => setPriceFilter({ ...priceFilter, max: Number(e.target.value) })}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: 4,
                    border: '1px solid #ccc',
                    fontSize: 12
                  }}
                />
              </div>
            </div>

            {/* Sort By */}
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 13 }}>Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  borderRadius: 4,
                  border: '1px solid #ccc',
                  fontSize: 12,
                  fontFamily: 'inherit'
                }}
              >
                <option value="name">Name (A-Z)</option>
                <option value="price-low">Price (Low to High)</option>
                <option value="price-high">Price (High to Low)</option>
              </select>
            </div>

            {/* In Stock Only */}
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  style={{ cursor: 'pointer' }}
                />
                <span style={{ fontSize: 13 }}>In Stock Only</span>
              </label>
            </div>
          </div>
        </div>
      </section>

      <section id="PIANOS" className='item'>
        <h2>PIANOS</h2>
        <div className="itemgrid">
          {filterAndSortProducts(pianos).length > 0 ? (
            filterAndSortProducts(pianos).map((item) => <ProductCard item={item} key={item.product_id} />)
          ) : (
            <p style={{ gridColumn: '1/-1', textAlign: 'center', opacity: 0.7 }}>No pianos match your filters</p>
          )}
        </div>
      </section>

      <section id="DRUMS" className='item'>
        <h2>DRUMS</h2>
        <div className="itemgrid">
          {filterAndSortProducts(drums).length > 0 ? (
            filterAndSortProducts(drums).map((item) => <ProductCard item={item} key={item.product_id} />)
          ) : (
            <p style={{ gridColumn: '1/-1', textAlign: 'center', opacity: 0.7 }}>No drums match your filters</p>
          )}
        </div>
      </section>

      <section id="GUITARS" className='item'>
        <h2>GUITARS</h2>
        <div className="itemgrid">
          {filterAndSortProducts(guitars).length > 0 ? (
            filterAndSortProducts(guitars).map((item) => <ProductCard item={item} key={item.product_id} />)
          ) : (
            <p style={{ gridColumn: '1/-1', textAlign: 'center', opacity: 0.7 }}>No guitars match your filters</p>
          )}
        </div>
      </section>

      <section id="SPEAKERS" className='item'>
        <h2>SPEAKERS</h2>
        <div className="itemgrid">
          {filterAndSortProducts(speakers).length > 0 ? (
            filterAndSortProducts(speakers).map((item) => <ProductCard item={item} key={item.product_id} />)
          ) : (
            <p style={{ gridColumn: '1/-1', textAlign: 'center', opacity: 0.7 }}>No speakers match your filters</p>
          )}
        </div>
      </section>

      {selectedProduct && (
        <div className="product-detail-overlay" onClick={() => setSelectedProduct(null)}>
          <div className="product-detail-modal" onClick={(e) => e.stopPropagation()}>
            <button className='product-detail-close-btn' onClick={() => setSelectedProduct(null)}>×</button>
            <div className="product-detail-container">
              <div className="product-detail-image">
                <img src={selectedProduct.image_path || 'https://via.placeholder.com/300'} alt={selectedProduct.name} />
              </div>
              <div className="product-detail-info">
                <h2>{selectedProduct.name}</h2>
                <p className="product-brand"><strong>Brand:</strong> {selectedProduct.brand}</p>
                <p className="product-price"><strong>Price:</strong> ₱{selectedProduct.price}</p>
                <p className="product-stock" style={{
                  padding: '10px',
                  borderRadius: 6,
                  background: selectedProduct.stock_quantity > 10 ? '#d4edda' : selectedProduct.stock_quantity > 0 ? '#fff3cd' : '#f8d7da',
                  color: selectedProduct.stock_quantity > 10 ? '#155724' : selectedProduct.stock_quantity > 0 ? '#856404' : '#721c24',
                  fontWeight: 600
                }}>
                  <strong>Stock:</strong> {selectedProduct.stock_quantity > 0 ? `${selectedProduct.stock_quantity} available` : 'OUT OF STOCK'}
                </p>
                <p className="product-description"><strong>Description:</strong> {selectedProduct.description}</p>
                <button 
                  className='add-to-cart-btn' 
                  disabled={selectedProduct.stock_quantity <= 0}
                  style={{ opacity: selectedProduct.stock_quantity <= 0 ? 0.5 : 1, cursor: selectedProduct.stock_quantity <= 0 ? 'not-allowed' : 'pointer' }}
                  onClick={() => { handleAddToCart(selectedProduct); setSelectedProduct(null); }}
                >
                  {selectedProduct.stock_quantity <= 0 ? 'Out of Stock' : 'Add to Cart'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
