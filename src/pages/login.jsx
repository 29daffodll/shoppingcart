import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react'
import { AiOutlineEye, AiOutlineEyeInvisible } from 'react-icons/ai'
import { supabase } from '../../utils/supabase'

export default function LoginPage({ onLoginSuccess }) {
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  const [signUpName, setSignUpName] = useState('')
  const [signUpEmail, setSignUpEmail] = useState('')
  const [signUpPassword, setSignUpPassword] = useState('')
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [showSignUpPassword, setShowSignUpPassword] = useState(false)

  const [statusMessage, setStatusMessage] = useState('')
  const [statusTone, setStatusTone] = useState('info') // 'info' | 'error' | 'success'
  const statusClearTimerRef = useRef(null)

  const statusStyle = useMemo(() => {
    const base = { marginTop: 10, fontWeight: 600 }
    if (statusTone === 'error') return { ...base, color: '#b42318' }
    if (statusTone === 'success') return { ...base, color: '#067647' }
    return { ...base, color: '#186bb5' }
  }, [statusTone])

  const setMessage = useCallback((msg, tone = 'info') => {
    if (statusClearTimerRef.current) {
      clearTimeout(statusClearTimerRef.current)
      statusClearTimerRef.current = null
    }
    setStatusMessage(msg)
    setStatusTone(tone)
    if (msg) {
      statusClearTimerRef.current = setTimeout(() => {
        setStatusMessage('')
        statusClearTimerRef.current = null
      }, 5000)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (statusClearTimerRef.current) clearTimeout(statusClearTimerRef.current)
    }
  }, [])

  const handleLoginSubmit = async (e) => {
    e.preventDefault()

    if (!loginEmail.trim() || !loginPassword.trim()) {
      setMessage('Please enter your email and password.', 'error')
      return
    }

    const email = loginEmail.trim()
    const password = loginPassword

    // Query the users table for this email
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single()

    if (error || !data) {
      setMessage('Invalid login credentials', 'error')
      return
    }

    // Check if password matches
    if (data.password_hash !== password) {
      setMessage('Invalid login credentials', 'error')
      return
    }

    // Login successful - store user in localStorage
    localStorage.setItem('user', JSON.stringify(data))
    setMessage('Login successful!', 'success')
    
    // Call the callback to update App state
    if (onLoginSuccess) {
      onLoginSuccess(data)
    }
    
    // Redirect to admin page after a short delay
    setTimeout(() => {
      window.location.href = '/admin'
    }, 1000)
  }

  const handleSignUpSubmit = async (e) => {
    e.preventDefault()

    if (!signUpName.trim()) {
      setMessage('Please enter your name.', 'error')
      return
    }
    if (!signUpEmail.trim() || !signUpPassword.trim()) {
      setMessage('Please enter your email and password.', 'error')
      return
    }

    const email = signUpEmail.trim()
    const password = signUpPassword
    const username = signUpName.trim()

    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('email')
      .eq('email', email)
      .single()

    if (existingUser) {
      setMessage('Email already registered.', 'error')
      return
    }

    // Insert new user into users table
    const { data, error } = await supabase
      .from('users')
      .insert([
        {
          username,
          email,
          password_hash: password,
          role: 'Customer',
        },
      ])
      .select()

    if (error) {
      setMessage(error.message || 'Sign up failed. Please try again.', 'error')
      return
    }

    setMessage('Account created! You can now log in.', 'success')
    setSignUpName('')
    setSignUpEmail('')
    setSignUpPassword('')
  }

  return (
    <main
      style={{
        padding: '40px 20px',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: 900,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 30,
          alignItems: 'start',
        }}
      >
        <div
          style={{
            background: 'rgb(204, 228, 238)',
            padding: 25,
            borderRadius: 10,
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          }}
        >
          <h2 style={{ textAlign: 'center', marginBottom: 20 }}>Login</h2>
          <form
            onSubmit={handleLoginSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <label style={{ fontWeight: 600 }}>
              Email
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                required
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid rgba(0,0,0,0.15)',
                  outline: 'none',
                }}
              />
            </label>

            <label style={{ fontWeight: 600 }}>
              Password
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginTop: 6 }}>
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    paddingRight: 40,
                    borderRadius: 6,
                    border: '1px solid rgba(0,0,0,0.15)',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                    color: '#666'
                  }}
                >
                  {showLoginPassword ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="add-to-cart-btn"
              style={{ marginTop: 0 }}
            >
              Log In
            </button>

            <div aria-live="polite" style={statusStyle}>
              {statusMessage}
            </div>
          </form>
        </div>

        <div
          style={{
            background: 'rgb(204, 228, 238)',
            padding: 25,
            borderRadius: 10,
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          }}
        >
          <h2 style={{ textAlign: 'center', marginBottom: 20 }}>Sign Up</h2>
          <form
            onSubmit={handleSignUpSubmit}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <label style={{ fontWeight: 600 }}>
              Name
              <input
                type="text"
                value={signUpName}
                onChange={(e) => setSignUpName(e.target.value)}
                placeholder="Your name"
                required
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid rgba(0,0,0,0.15)',
                  outline: 'none',
                }}
              />
            </label>

            <label style={{ fontWeight: 600 }}>
              Email
              <input
                type="email"
                value={signUpEmail}
                onChange={(e) => setSignUpEmail(e.target.value)}
                placeholder="you@example.com"
                required
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: '10px 12px',
                  borderRadius: 6,
                  border: '1px solid rgba(0,0,0,0.15)',
                  outline: 'none',
                }}
              />
            </label>

            <label style={{ fontWeight: 600 }}>
              Password
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginTop: 6 }}>
                <input
                  type={showSignUpPassword ? 'text' : 'password'}
                  value={signUpPassword}
                  onChange={(e) => setSignUpPassword(e.target.value)}
                  placeholder="Create a password"
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    paddingRight: 40,
                    borderRadius: 6,
                    border: '1px solid rgba(0,0,0,0.15)',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                    color: '#666'
                  }}
                >
                  {showSignUpPassword ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="add-to-cart-btn"
              style={{ marginTop: 0 }}
            >
              Create Account
            </button>

            <div aria-live="polite" style={statusStyle}>
              {statusMessage}
            </div>
          </form>
        </div>
      </section>
    </main>
  )
}