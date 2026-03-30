import React from 'react'
import { IoCartOutline } from "react-icons/io5";

export default function Header({ onCartClick, user, onUserChange }) {
  const handleLogout = () => {
    localStorage.removeItem('user')
    onUserChange(null)
    window.location.href = '#PIANOS'
  }

  return (
    <header>
        <section>
            <div className='container'>
                <h1>
                    <a className='logo' href="#PIANOS">musiCart</a>
                </h1>
                <nav className="main-nav">
                    <ul>
                        <li><a href="#PIANOS">PIANOS</a></li>
                        <li><a href="#DRUMS">DRUMS</a></li>
                        <li><a href="#GUITARS">GUITARS</a></li>
                        <li><a href="#SPEAKERS">SPEAKERS</a></li>
                    </ul>
                </nav>
            </div>
            <nav className="right-nav">
                <ul>
                  {user ? (
                    <>
                      <li style={{ color: '#186bb5', fontWeight: 600 }}>
                        Welcome, {user.username || user.email}
                      </li>
                      <li><a href="#order-history">ORDERS</a></li>
                      <li><a href="#account-profile">PROFILE</a></li>
                      {user.role === 'Admin' && (
                        <li><a href="#admin">ADMIN</a></li>
                      )}
                      <li>
                        <a href="#" onClick={(e) => {
                          e.preventDefault()
                          handleLogout()
                        }}>
                          LOGOUT
                        </a>
                      </li>
                    </>
                  ) : (
                    <>
                      <li><a href="#login">LOGIN</a></li>
                    </>
                  )}
                </ul>
            </nav>
            <div className='cart-icon' onClick={onCartClick}>
                <IoCartOutline />
            </div>

        </section>
    </header>
  )
}
