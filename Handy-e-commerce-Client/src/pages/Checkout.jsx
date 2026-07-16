import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, ArrowLeft, MapPin, Lock, Calendar, User } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { ordersAPI } from '../services/api';
import toast from 'react-hot-toast';
import './Checkout.css';

const Checkout = () => {
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    shipping_address: '',
    shipping_city: '',
    shipping_state: '',
    shipping_zip: '',
    shipping_country: 'US',
    payment_method: 'card',
    card_name: '',
    card_number: '',
    card_expiry: '',
    card_cvv: '',
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const orderData = {
        shipping_address: formData.shipping_address,
        shipping_city: `${formData.shipping_city}${formData.shipping_state ? ', ' + formData.shipping_state : ''}`,
        shipping_postal_code: formData.shipping_zip,
        shipping_country: formData.shipping_country,
      };
      const { data } = await ordersAPI.create(orderData);
      await clearCart();
      toast.success('Order placed successfully!');
      navigate(`/orders/${data.order.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    navigate('/cart');
    return null;
  }

  const shipping = total >= 50 ? 0 : 5.99;

  return (
    <div className="page">
      <div className="container">
        <button className="btn btn-outline btn-sm back-btn" onClick={() => navigate('/cart')}>
          <ArrowLeft size={16} /> Back to Cart
        </button>

        <div className="page-header">
          <h1>Checkout</h1>
        </div>

        <div className="checkout-layout">
          <form onSubmit={handleSubmit} className="checkout-form">
            <div className="checkout-section">
              <h2><MapPin size={20} /> Shipping Information</h2>

              <div className="form-group">
                <label htmlFor="shipping_address">Street Address</label>
                <input
                  id="shipping_address"
                  name="shipping_address"
                  value={formData.shipping_address}
                  onChange={handleChange}
                  placeholder="123 Main Street"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="shipping_city">City</label>
                  <input
                    id="shipping_city"
                    name="shipping_city"
                    value={formData.shipping_city}
                    onChange={handleChange}
                    placeholder="New York"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="shipping_state">State</label>
                  <input
                    id="shipping_state"
                    name="shipping_state"
                    value={formData.shipping_state}
                    onChange={handleChange}
                    placeholder="NY"
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="shipping_zip">ZIP Code</label>
                  <input
                    id="shipping_zip"
                    name="shipping_zip"
                    value={formData.shipping_zip}
                    onChange={handleChange}
                    placeholder="10001"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="shipping_country">Country</label>
                  <select
                    id="shipping_country"
                    name="shipping_country"
                    value={formData.shipping_country}
                    onChange={handleChange}
                  >
                    <option value="US">United States</option>
                    <option value="CA">Canada</option>
                    <option value="UK">United Kingdom</option>
                    <option value="AU">Australia</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="checkout-section payment-section">
              <div className="section-title-row">
                <h2><CreditCard size={20} /> Payment Method</h2>
                <span className="payment-secure-badge">Secure checkout</span>
              </div>

              <div className="payment-methods" role="radiogroup" aria-label="Payment method">
                <label className={`payment-method ${formData.payment_method === 'card' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="payment_method"
                    value="card"
                    checked={formData.payment_method === 'card'}
                    onChange={handleChange}
                  />
                  <CreditCard size={20} />
                  <span>
                    <strong>Credit / Debit Card</strong>
                    <small>Visa, Mastercard, and bank cards</small>
                  </span>
                </label>
                <label className={`payment-method ${formData.payment_method === 'wallet' ? 'active' : ''}`}>
                  <input
                    type="radio"
                    name="payment_method"
                    value="wallet"
                    checked={formData.payment_method === 'wallet'}
                    onChange={handleChange}
                  />
                  <Lock size={20} />
                  <span>
                    <strong>MartHub Pay</strong>
                    <small>Fast wallet checkout</small>
                  </span>
                </label>
              </div>

              <div className="payment-note">
                Your payment information is handled through a secure checkout experience.
              </div>

              {formData.payment_method === 'card' && (
                <div className="card-fields">
                  <div className="form-group input-with-icon">
                    <label htmlFor="card_name">Name on Card</label>
                    <div className="input-shell">
                      <User size={18} />
                      <input
                        id="card_name"
                        name="card_name"
                        value={formData.card_name}
                        onChange={handleChange}
                        placeholder="Alex Morgan"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group input-with-icon">
                    <label htmlFor="card_number">Card Number</label>
                    <div className="input-shell">
                      <CreditCard size={18} />
                      <input
                        id="card_number"
                        name="card_number"
                        value={formData.card_number}
                        onChange={handleChange}
                        placeholder="0000 0000 0000 0000"
                        inputMode="numeric"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group input-with-icon">
                      <label htmlFor="card_expiry">Expiry Date</label>
                      <div className="input-shell">
                        <Calendar size={18} />
                        <input
                          id="card_expiry"
                          name="card_expiry"
                          value={formData.card_expiry}
                          onChange={handleChange}
                          placeholder="12/28"
                          required
                        />
                      </div>
                    </div>
                    <div className="form-group input-with-icon">
                      <label htmlFor="card_cvv">CVV</label>
                      <div className="input-shell">
                        <Lock size={18} />
                        <input
                          id="card_cvv"
                          name="card_cvv"
                          value={formData.card_cvv}
                          onChange={handleChange}
                          placeholder="123"
                          inputMode="numeric"
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {formData.payment_method === 'wallet' && (
                <div className="wallet-panel">
                  <Lock size={20} />
                  <div>
                    <strong>Wallet payment selected</strong>
                    <p>Continue to confirm your MartHub Pay payment and place the order.</p>
                  </div>
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
              {loading ? 'Processing Payment...' : `Pay & Place Order - $${(total + shipping).toFixed(2)}`}
            </button>
          </form>

          <div className="checkout-summary">
            <h3>Order Summary</h3>
            <div className="checkout-items">
              {items.map((item) => (
                <div key={item.product_id} className="checkout-item">
                  <img src={item.image_url || 'https://via.placeholder.com/50'} alt={item.name} />
                  <div>
                    <p className="checkout-item-name">{item.name}</p>
                    <p className="checkout-item-qty">Qty: {item.quantity}</p>
                  </div>
                  <span>${(parseFloat(item.price) * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
            <div className="summary-row">
              <span>Subtotal</span>
              <span>${total.toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping</span>
              <span>{shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}</span>
            </div>
            <div className="summary-row summary-total">
              <span>Total</span>
              <span>${(total + shipping).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
