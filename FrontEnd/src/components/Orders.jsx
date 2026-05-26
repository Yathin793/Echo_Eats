import React, { useEffect, useState, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import './CSS/Orders.css'
import { GlobalStateContext } from '../context/GlobalStateContext'

const OrdersPage = () => {
    const { isLoggedIn, user } = useContext(GlobalStateContext)
    const [orders, setOrders]   = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError]     = useState(null)
    const navigate = useNavigate()

    useEffect(() => {
        if (!isLoggedIn) {
            navigate('/login', { state: { from: { pathname: '/orders' } } })
            return
        }
        fetchOrders()
        // Refresh every 15 seconds so status updates appear automatically
        const id = setInterval(fetchOrders, 15000)
        return () => clearInterval(id)
    }, [isLoggedIn])

    const fetchOrders = async () => {
        try {
            const resp = await fetch(`http://localhost:3000/user-orders/${user.user_id}/`)
            if (!resp.ok) throw new Error(`Server error ${resp.status}`)
            const data = await resp.json()
            // Sort newest first (the backend already does this, but be safe)
            setOrders(Array.isArray(data) ? data : [])
            setError(null)
        } catch (err) {
            console.error('Error fetching orders:', err)
            setError('Could not load orders. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    const getStatusClass = (status) => {
        switch (status) {
            case 'placed':           return 'status-placed'
            case 'confirmed':        return 'status-confirmed'
            case 'preparing':        return 'status-preparing'
            case 'out-for-delivery': return 'status-out-for-delivery'
            case 'delivered':        return 'status-delivered'
            case 'completed':        return 'status-delivered'
            default:                 return ''
        }
    }

    const getStatusIcon = (status) => {
        switch (status) {
            case 'placed':           return '📝'
            case 'confirmed':        return '✅'
            case 'preparing':        return '👨‍🍳'
            case 'out-for-delivery': return '🛵'
            case 'delivered':
            case 'completed':        return '🍽️'
            default:                 return '📦'
        }
    }

    const formatDate = (dateStr) => {
        if (!dateStr) return '—'
        const d = new Date(dateStr)
        return isNaN(d)
            ? dateStr
            : d.toLocaleDateString('en-IN', {
                day: 'numeric', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
              })
    }

    const formatPayment = (method) => {
        switch (method) {
            case 'COD':  return '💵 Cash on Delivery'
            case 'UPI':  return '📱 UPI'
            case 'CARD': return '💳 Card / Net Banking'
            default:     return method || 'Online'
        }
    }

    if (!isLoggedIn) return null

    return (
        <div className="orders-container">
            <h1>My Orders</h1>

            {loading ? (
                <div className="orders-loading">
                    <div className="loading-spinner"></div>
                    <p>Loading your orders...</p>
                </div>
            ) : error ? (
                <div className="no-orders">
                    <h2>⚠️ Something went wrong</h2>
                    <p>{error}</p>
                    <button onClick={fetchOrders}>Retry</button>
                </div>
            ) : orders.length === 0 ? (
                <div className="no-orders">
                    <h2>No orders yet</h2>
                    <p>Hungry? Order some delicious food!</p>
                    <button onClick={() => navigate('/#items')}>Browse Menu</button>
                </div>
            ) : (
                <div className="orders-list">
                    {orders.map((order, idx) => (
                        <div key={order.order_id || idx} className="order-card">

                            {/* ── Header ───────────────────────────────── */}
                            <div className="order-header">
                                <div className="order-id">
                                    🧾 Order #{order.order_id || `ORD-${idx + 1}`}
                                </div>
                                <div className="order-date">
                                    {formatDate(order.order_date)}
                                </div>
                            </div>

                            {/* ── Items ────────────────────────────────── */}
                            <div className="order-items">
                                {order.items && order.items.length > 0
                                    ? order.items.map((item, i) => (
                                        <div key={i} className="order-item">
                                            <span className="item-name">{item.name}</span>
                                            <span className="item-quantity">× {item.quantity}</span>
                                            <span className="item-price">₹{parseFloat(item.price).toFixed(2)}</span>
                                        </div>
                                    ))
                                    : <p className="no-items">No item details available</p>
                                }
                            </div>

                            {/* ── Footer ───────────────────────────────── */}
                            <div className="order-footer">
                                <div className="order-total">
                                    Total: <span>₹{parseFloat(order.total_amount || 0).toFixed(2)}</span>
                                </div>
                                <div className="order-payment">
                                    {formatPayment(order.payment_method)}
                                </div>
                                <div className={`order-status ${getStatusClass(order.order_status)}`}>
                                    {getStatusIcon(order.order_status)}{' '}
                                    {(order.order_status || 'pending').replace(/-/g, ' ')}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default OrdersPage