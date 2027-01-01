import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login, errorMessage } from '../api/auth'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault() //stops the form from doing a full page reload 
    setError('')
    try {
      await login(email, password) // function pulled from src/api/auth.js
      navigate('/')
    } catch (err) {
      setError(errorMessage(err, 'Login failed. Check your connection and try again.'))
    }
  }

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>Kitchen Worktop Experts</h1>
        <h2>CRM Login</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <input
              type="email"
              aria-label="Email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              required
            />
          </div>
          <div className="form-group">
            <input
              type="password"
              aria-label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
            />
          </div>
          {error && <p className="error">{error}</p>}
          <button type="submit">Log In</button>
        </form>
        <p className="auth-links">
          <Link to="/forgot-password">Forgot password?</Link>
        </p>
      </div>
    </div>
  )
}