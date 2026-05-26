import React, { useEffect, useState, useCallback } from 'react'
import './CSS/AdminOrders.css'

const STATUS_FLOW = ['placed', 'confirmed', 'preparing', 'out-for-delivery', 'delivered']

const STATUS_META = {
    placed:            { icon: '📝', label: 'Placed',            color: '#f59e0b' },
    confirmed:         { icon: '✅', label: 'Confirmed',         color: '#3b82f6' },
    preparing:         { icon: '👨‍🍳', label: 'Preparing',        color: '#8b5cf6' },
    'out-for-delivery':{ icon: '🛵', label: 'Out for Delivery',  color: '#f97316' },
    delivered:         { icon: '🍽️', label: 'Delivered',         color: '#22c55e' },
}

const PAYMENT_LABEL = {
    COD:  '💵 Cash on Delivery',
    UPI:  '📱 UPI',
    CARD: '💳 Card / Net Banking',
}

const AdminOrders = () => {
    const [orders, setOrders]         = useState([])
    const [loading, setLoading]       = useState(true)
    const [error, setError]           = useState(null)
    const [updating, setUpdating]     = useState({})
    const [filter, setFilter]         = useState('all')
    const [search, setSearch]         = useState('')
    const [lastRefresh, setLastRefresh] = useState(null)

    const fetchOrders = useCallback(async () => {
        try {
            const resp = await fetch('http://localhost:3000/all-orders/')
            if (!resp.ok) throw new Error(`Server error ${resp.status}`)
            const data = await resp.json()
            setOrders(Array.isArray(data) ? data : [])
            setError(null)
            setLastRefresh(new Date())
        } catch (err) {
            setError('Could not load orders. Make sure the Django server is running.')
            console.error(err)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchOrders()
        const id = setInterval(fetchOrders, 30000)
        return () => clearInterval(id)
    }, [fetchOrders])

    const updateStatus = async (orderId, newStatus) => {
        setUpdating(prev => ({ ...prev, [orderId]: true }))
        try {
            const resp = await fetch(`http://localhost:3000/update-order-status/${orderId}/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus }),
            })
            if (!resp.ok) throw new Error('Failed to update status')
            setOrders(prev =>
                prev.map(o => o.order_id === orderId ? { ...o, order_status: newStatus } : o)
            )
        } catch (err) {
            alert('Failed to update status: ' + err.message)
        } finally {
            setUpdating(prev => ({ ...prev, [orderId]: false }))
        }
    }

    const nextStatus = (current) => {
        const idx = STATUS_FLOW.indexOf(current)
        return idx >= 0 && idx < STATUS_FLOW.length - 1 ? STATUS_FLOW[idx + 1] : null
    }

    const formatDate = (str) => {
        if (!str) return '—'
        const d = new Date(str)
        return isNaN(d) ? str : d.toLocaleString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        })
    }

    // Stats
    const stats = {
        total:    orders.length,
        placed:   orders.filter(o => o.order_status === 'placed').length,
        active:   orders.filter(o => ['confirmed','preparing','out-for-delivery'].includes(o.order_status)).length,
        delivered:orders.filter(o => o.order_status === 'delivered').length,
        revenue:  orders.filter(o => o.order_status !== 'cancelled')
                        .reduce((s, o) => s + parseFloat(o.total_amount || 0), 0),
    }

    // Filter + Search
    const visible = orders.filter(o => {
        const matchFilter = filter === 'all' || o.order_status === filter
        const q = search.toLowerCase()
        const matchSearch = !q ||
            (o.order_id || '').toLowerCase().includes(q) ||
            (o.customer_details?.user_id || '').toString().includes(q) ||
            (o.items || []).some(i => i.name?.toLowerCase().includes(q))
        return matchFilter && matchSearch
    })

    return (
        <div className="admin-orders-page">
            {/* ── Header ────────────────────────────────────────── */}
            <div className="admin-header">
                <div>
                    <h1>📦 Order Dashboard</h1>
                    {lastRefresh && (
                        <p className="last-refresh">
                            Last updated: {lastRefresh.toLocaleTimeString('en-IN')}
                            <button className="refresh-btn" onClick={fetchOrders}>↻ Refresh</button>
                        </p>
                    )}
                </div>
            </div>

            {/* ── Stats ─────────────────────────────────────────── */}
            <div className="admin-stats">
                <div className="stat-card total">
                    <span className="stat-icon">🧾</span>
                    <span className="stat-value">{stats.total}</span>
                    <span className="stat-label">Total Orders</span>
                </div>
                <div className="stat-card new">
                    <span className="stat-icon">📝</span>
                    <span className="stat-value">{stats.placed}</span>
                    <span className="stat-label">New Orders</span>
                </div>
                <div className="stat-card active">
                    <span className="stat-icon">🔥</span>
                    <span className="stat-value">{stats.active}</span>
                    <span className="stat-label">Active</span>
                </div>
                <div className="stat-card delivered">
                    <span className="stat-icon">✅</span>
                    <span className="stat-value">{stats.delivered}</span>
                    <span className="stat-label">Delivered</span>
                </div>
                <div className="stat-card revenue">
                    <span className="stat-icon">💰</span>
                    <span className="stat-value">₹{stats.revenue.toFixed(0)}</span>
                    <span className="stat-label">Revenue</span>
                </div>
            </div>

            {/* ── Filters ───────────────────────────────────────── */}
            <div className="admin-toolbar">
                <div className="filter-tabs">
                    {['all', ...STATUS_FLOW].map(s => (
                        <button
                            key={s}
                            className={`filter-tab ${filter === s ? 'active' : ''}`}
                            onClick={() => setFilter(s)}
                        >
                            {s === 'all' ? '🗂️ All' : `${STATUS_META[s]?.icon} ${STATUS_META[s]?.label}`}
                            <span className="tab-count">
                                {s === 'all' ? orders.length : orders.filter(o => o.order_status === s).length}
                            </span>
                        </button>
                    ))}
                </div>
                <input
                    className="admin-search"
                    type="text"
                    placeholder="🔍  Search by order ID, customer, or item..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            {/* ── Content ───────────────────────────────────────── */}
            {loading ? (
                <div className="admin-loading">
                    <div className="admin-spinner"></div>
                    <p>Loading orders...</p>
                </div>
            ) : error ? (
                <div className="admin-error">
                    <p>⚠️ {error}</p>
                    <button onClick={fetchOrders}>Retry</button>
                </div>
            ) : visible.length === 0 ? (
                <div className="admin-empty">
                    <p>No orders found{filter !== 'all' ? ` with status "${filter}"` : ''}.</p>
                </div>
            ) : (
                <div className="admin-orders-list">
                    {visible.map(order => {
                        const meta   = STATUS_META[order.order_status] || { icon: '📦', label: order.order_status, color: '#94a3b8' }
                        const next   = nextStatus(order.order_status)
                        const isUpd  = updating[order.order_id]
                        const isNew  = order.order_status === 'placed'

                        return (
                            <div key={order.order_id} className={`admin-order-card ${isNew ? 'is-new' : ''}`}>
                                {isNew && <div className="new-badge">NEW</div>}

                                {/* Card header */}
                                <div className="aoc-header">
                                    <div className="aoc-id">🧾 {order.order_id}</div>
                                    <div className="aoc-date">{formatDate(order.order_date)}</div>
                                    <span className="aoc-status-badge" style={{ background: meta.color + '22', color: meta.color, border: `1.5px solid ${meta.color}55` }}>
                                        {meta.icon} {meta.label}
                                    </span>
                                </div>

                                {/* Items */}
                                <div className="aoc-items">
                                    {(order.items || []).length > 0
                                        ? order.items.map((item, i) => (
                                            <div key={i} className="aoc-item">
                                                <span className="aoc-item-name">{item.name}</span>
                                                <span className="aoc-item-qty">× {item.quantity}</span>
                                                <span className="aoc-item-price">₹{parseFloat(item.price || 0).toFixed(2)}</span>
                                            </div>
                                        ))
                                        : <p className="aoc-no-items">No item details</p>
                                    }
                                </div>

                                {/* Footer */}
                                <div className="aoc-footer">
                                    <div className="aoc-meta">
                                        <span className="aoc-total">₹{parseFloat(order.total_amount || 0).toFixed(2)}</span>
                                        <span className="aoc-payment">{PAYMENT_LABEL[order.payment_method] || order.payment_method}</span>
                                        {order.customer_details?.user_id && (
                                            <span className="aoc-customer">👤 User #{order.customer_details.user_id}</span>
                                        )}
                                    </div>
                                    {next && (
                                        <button
                                            className="aoc-advance-btn"
                                            disabled={isUpd}
                                            onClick={() => updateStatus(order.order_id, next)}
                                            style={{ background: STATUS_META[next]?.color }}
                                        >
                                            {isUpd ? 'Updating…' : `Mark as ${STATUS_META[next]?.icon} ${STATUS_META[next]?.label}`}
                                        </button>
                                    )}
                                    {order.order_status === 'delivered' && (
                                        <span className="aoc-done-tag">✔ Completed</span>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

export default AdminOrders
