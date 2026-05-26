import React, { useEffect, useState, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import './CSS/Cart.css'
import { GlobalStateContext } from '../context/GlobalStateContext'

// ── Change this to your actual UPI ID ────────────────────────────────────────
const MERCHANT_UPI_ID = '7204321953@ybl'
const MERCHANT_NAME   = 'Yathin N R'

const CartPage = () => {
    const { isLoggedIn, user, foodData, updateQuantity } = useContext(GlobalStateContext)
    const [cartItems, setCartItems]           = useState([])
    const [total, setTotal]                   = useState(0)
    const [loading, setLoading]               = useState(false)
    const [showPaymentModal, setShowPaymentModal] = useState(false)
    const [showUpiModal, setShowUpiModal]     = useState(false)
    const [upiConfirming, setUpiConfirming]   = useState(false)
    const [showOrderPopup, setShowOrderPopup] = useState(false)
    const [orderMessage, setOrderMessage]     = useState('')
    const navigate = useNavigate()

    useEffect(() => {
        const itemsInCart = foodData.filter(item => item.Quantity > 0)
        setCartItems(itemsInCart)
        const totalPrice = itemsInCart.reduce((sum, item) =>
            sum + (parseFloat(item.Price) * item.Quantity), 0)
        setTotal(totalPrice)
    }, [foodData])

    const handleCheckout = () => {
        if (!isLoggedIn) {
            navigate('/login', { state: { from: { pathname: '/cart' } } })
            return
        }
        setShowPaymentModal(true)
    }

    // ── Shared: save order to Django after payment ────────────────────────────
    const saveOrder = async (paymentMethod, paymentId = null) => {
        const resp = await fetch('http://localhost:3000/create-order/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: user.user_id,
                amount: total,
                items: cartItems,
                paymentMethod,
                paymentId,
            })
        })
        if (!resp.ok) throw new Error(`Server error ${resp.status}`)
        return resp.json()
    }

    // ── Clear cart items ──────────────────────────────────────────────────────
    const clearCart = async () => {
        for (const item of cartItems) {
            await updateQuantity(item.FoodID, -item.Quantity)
        }
    }

    // ── Cash on Delivery ─────────────────────────────────────────────────────
    const handleCOD = async () => {
        setShowPaymentModal(false)
        setLoading(true)
        try {
            await saveOrder('COD')
            setOrderMessage('Order placed! Your food is on the way 🛵')
            setShowOrderPopup(true)
            await clearCart()
            setTimeout(() => { setShowOrderPopup(false); navigate('/orders') }, 3000)
        } catch (error) {
            console.error('COD error:', error)
            alert('Failed to place order: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    // ── UPI QR ────────────────────────────────────────────────────────────────
    const handleUPI = () => {
        setShowPaymentModal(false)
        setShowUpiModal(true)
    }

    const handleUpiConfirm = async () => {
        setUpiConfirming(true)
        try {
            const fakePaymentId = 'UPI_' + Date.now()
            await saveOrder('UPI', fakePaymentId)
            setShowUpiModal(false)
            setOrderMessage('Payment successful! Order placed! 🍕')
            setShowOrderPopup(true)
            await clearCart()
            setTimeout(() => { setShowOrderPopup(false); navigate('/orders') }, 3000)
        } catch (err) {
            alert('Failed to place order: ' + err.message)
        } finally {
            setUpiConfirming(false)
        }
    }

    // ── Card / NetBanking via Razorpay ────────────────────────────────────────
    const handleCard = async () => {
        setShowPaymentModal(false)
        setLoading(true)
        try {
            if (!window.Razorpay) {
                await new Promise((resolve, reject) => {
                    const s = document.createElement('script')
                    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
                    s.async = true
                    s.onload = resolve
                    s.onerror = () => reject(new Error('Razorpay SDK failed to load'))
                    document.body.appendChild(s)
                })
            }

            const resp = await fetch('http://localhost:3000/create-order/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.user_id, amount: total, items: cartItems, paymentMethod: 'CARD' })
            })
            if (!resp.ok) throw new Error(`Server error ${resp.status}`)
            const orderData = await resp.json()
            if (!orderData.success) throw new Error(orderData.error || 'Order creation failed')

            const options = {
                key: 'rzp_test_SjyUehzEmBqrwC',
                amount: total * 100,
                currency: 'INR',
                name: 'EchoEats',
                description: 'Food Order',
                order_id: orderData.razorpayOrderId,
                handler: async (response) => {
                    try {
                        await fetch('http://localhost:3000/verify-payment/', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_order_id:   response.razorpay_order_id,
                                razorpay_signature:  response.razorpay_signature,
                                orderId: orderData.orderId,
                            })
                        })
                        setOrderMessage('Payment successful! Order placed! 🍕')
                        setShowOrderPopup(true)
                        await clearCart()
                        setTimeout(() => { setShowOrderPopup(false); navigate('/orders') }, 3000)
                    } catch (err) {
                        alert('Failed to save order: ' + err.message)
                    }
                },
                prefill: { name: user.name, email: user.email },
                theme: { color: '#a75e3d' },
                modal: { ondismiss: () => setLoading(false) }
            }
            new window.Razorpay(options).open()
        } catch (error) {
            console.error('Card error:', error)
            alert('Payment failed: ' + error.message)
            setLoading(false)
        }
    }

    // ── UPI URL & QR ─────────────────────────────────────────────────────────
    const upiUrl = `upi://pay?pa=${MERCHANT_UPI_ID}&pn=${encodeURIComponent(MERCHANT_NAME)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('EchoEats Food Order')}`
    const qrUrl  = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(upiUrl)}&ecc=M`

    return (
        <div className="cart-container">
            {showOrderPopup && (
                <div className="order-popup"><p>{orderMessage}</p></div>
            )}

            {/* ── Payment method picker ───────────────────────────────── */}
            {showPaymentModal && (
                <div className="payment-modal" id="payment-modal">
                    <div className="payment-modal-content">
                        <h3>Select Payment Method</h3>
                        <button className="payment-option cod"  onClick={handleCOD}  disabled={loading}>💵 Cash on Delivery</button>
                        <button className="payment-option upi"  onClick={handleUPI}  disabled={loading}>📱 UPI (QR Code)</button>
                        <button className="payment-option card" onClick={handleCard} disabled={loading}>💳 Card / Net Banking</button>
                        <button className="payment-option cancel" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                    </div>
                </div>
            )}

            {/* ── Custom UPI QR modal ─────────────────────────────────── */}
            {showUpiModal && (
                <div className="payment-modal">
                    <div className="upi-modal-content">
                        <button className="upi-close-btn" onClick={() => setShowUpiModal(false)}>×</button>

                        <div className="upi-header">
                            <span className="upi-logo">📱</span>
                            <h3>Pay via UPI</h3>
                            <p className="upi-amount">₹{total.toFixed(2)}</p>
                        </div>

                        <div className="upi-qr-wrapper">
                            <img
                                src={qrUrl}
                                alt="UPI QR Code"
                                className="upi-qr-img"
                            />
                            <p className="upi-scan-hint">Scan with GPay, PhonePe, Paytm or any UPI app</p>
                        </div>

                        <div className="upi-divider"><span>or pay using UPI ID</span></div>

                        <div className="upi-id-box">
                            <span className="upi-id-label">UPI ID</span>
                            <span className="upi-id-value">{MERCHANT_UPI_ID}</span>
                            <button
                                className="upi-copy-btn"
                                onClick={() => {
                                    navigator.clipboard.writeText(MERCHANT_UPI_ID)
                                    alert('UPI ID copied!')
                                }}
                            >Copy</button>
                        </div>

                        <p className="upi-instruction">
                            After completing payment in your UPI app, tap <strong>Confirm Payment</strong> below.
                        </p>

                        <button
                            className="upi-confirm-btn"
                            onClick={handleUpiConfirm}
                            disabled={upiConfirming}
                        >
                            {upiConfirming ? 'Placing Order...' : '✅ Confirm Payment'}
                        </button>
                    </div>
                </div>
            )}

            <h1>Your Cart</h1>
            {cartItems.length === 0 ? (
                <div className="empty-cart">
                    <h2>Your cart is empty</h2>
                    <p>Add some delicious items from our menu!</p>
                    <button onClick={() => navigate('/')}>Browse Menu</button>
                </div>
            ) : (
                <>
                    <div className="cart-items">
                        {cartItems.map((item) => (
                            <div key={item.FoodID} className="cart-item">
                                <img src={item.ImageName} alt={item.FoodName} />
                                <div className="cart-item-details">
                                    <h3>{item.FoodName}</h3>
                                    <p>₹{parseFloat(item.Price).toFixed(2)}</p>
                                </div>
                                <div className="cart-item-quantity">
                                    <button onClick={() => updateQuantity(item.FoodID, item.Quantity > 1 ? -1 : -item.Quantity)}>-</button>
                                    <span>{item.Quantity}</span>
                                    <button onClick={() => updateQuantity(item.FoodID, 1)}>+</button>
                                </div>
                                <div className="cart-item-total">
                                    ₹{(parseFloat(item.Price) * item.Quantity).toFixed(2)}
                                </div>
                                <button className="remove-btn" onClick={() => updateQuantity(item.FoodID, -item.Quantity)}>
                                    Remove
                                </button>
                            </div>
                        ))}
                    </div>
                    <div className="cart-total">
                        <h3>Total: ₹{total.toFixed(2)}</h3>
                        <button className="checkout-btn" onClick={handleCheckout} disabled={loading}>
                            {loading ? 'Processing...' : 'Proceed to Checkout'}
                        </button>
                    </div>
                </>
            )}
        </div>
    )
}

export default CartPage