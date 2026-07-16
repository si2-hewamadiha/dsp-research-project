import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Package, ShoppingBag, Plus, Edit, Trash2, X, Eye } from 'lucide-react';
import { productsAPI, categoriesAPI, ordersAPI, predictionAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import './Admin.css';
import './Prediction.css';

const money = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? `$${amount.toFixed(2)}` : '$0.00';
};

const Admin = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '', description: '', price: '', stock: '', category_id: '', image_url: '', featured: false,
  });

  const [forecastForm, setForecastForm] = useState({
    start_date: new Date().toISOString().slice(0, 10),
    days: 30,
  });
  const [forecastResult, setForecastResult] = useState(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastMetric, setForecastMetric] = useState('revenue');

  const handleForecastSubmit = async (e) => {
    e.preventDefault();
    setForecastLoading(true);
    setForecastResult(null);

    try {
      const payload = {
        start_date: forecastForm.start_date,
        days: Number(forecastForm.days),
      };
      const { data } = await predictionAPI.forecastCategories(payload);
      setForecastResult(data);
      toast.success('Forecast created successfully');
    } catch (error) {
      toast.error(error.response?.data?.error || error.message || 'Forecast failed');
    } finally {
      setForecastLoading(false);
    }
  };

  const tryToUsdRate = Number(import.meta.env.VITE_TRY_TO_USD_RATE) || 0.021;

  const formatCurrency = (valueInTry) => (Number(valueInTry) * tryToUsdRate).toLocaleString(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  });

  const formatNumber = (value) => Number(value).toLocaleString(undefined, {
    maximumFractionDigits: 0,
  });

  useEffect(() => {
    fetchData();
  }, [user?.id, user?.email]);

  const isCurrentUserOrder = (order) => {
    if (!user) return false;
    return order.user_id === user.id
      || order.user_email === user.email
      || order.customer_email === user.email;
  };

  const hydrateItemCounts = async (orderList) => {
    return Promise.all(orderList.map(async (order) => {
      const itemCount = Number(order.item_count ?? order.items?.length ?? 0);
      if (itemCount > 0) return order;

      try {
        const { data } = await ordersAPI.getById(order.id);
        return {
          ...order,
          item_count: data.order?.items?.length ?? itemCount,
        };
      } catch {
        return order;
      }
    }));
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [productsRes, ordersRes, categoriesRes] = await Promise.all([
        productsAPI.getAll({ limit: 100 }),
        ordersAPI.getAll(),
        categoriesAPI.getAll(),
      ]);
      const myOrdersRes = await ordersAPI.getAll({ scope: 'mine' });
      const hydratedOrders = await hydrateItemCounts(ordersRes.data.orders || []);
      const hydratedMyOrders = await hydrateItemCounts(myOrdersRes.data.orders || []);
      const scopedMyOrders = hydratedMyOrders.filter(isCurrentUserOrder);
      const fallbackMyOrders = hydratedOrders.filter(isCurrentUserOrder);

      setProducts(productsRes.data.products || []);
      setOrders(hydratedOrders);
      setMyOrders(scopedMyOrders.length > 0 ? scopedMyOrders : fallbackMyOrders);
      setCategories(categoriesRes.data.categories || []);
    } catch (error) {
      console.error('Failed to fetch admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      setProductForm({
        name: product.name,
        description: product.description || '',
        price: product.price,
        stock: product.stock,
        category_id: product.category_id || '',
        image_url: product.image_url || '',
        featured: product.featured || false,
      });
    } else {
      setEditingProduct(null);
      setProductForm({ name: '', description: '', price: '', stock: '', category_id: '', image_url: '', featured: false });
    }
    setShowModal(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      const data = {
        ...productForm,
        price: parseFloat(productForm.price),
        stock: parseInt(productForm.stock),
        category_id: productForm.category_id ? parseInt(productForm.category_id) : null,
      };
      if (editingProduct) {
        await productsAPI.update(editingProduct.id, data);
        toast.success('Product updated');
      } else {
        await productsAPI.create(data);
        toast.success('Product created');
      }
      setShowModal(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save product');
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    try {
      await productsAPI.delete(id);
      toast.success('Product deleted');
      fetchData();
    } catch (error) {
      toast.error('Failed to delete product');
    }
  };

  const handleUpdateOrderStatus = async (orderId, status) => {
    try {
      await ordersAPI.updateStatus(orderId, status);
      toast.success('Order status updated');
      fetchData();
    } catch (error) {
      toast.error('Failed to update order status');
    }
  };

  const forecastCategories = forecastResult?.categories || [];
  const displayedForecastCategories = [...forecastCategories].sort((a, b) => {
    const aValue = forecastMetric === 'revenue' ? a.predicted_revenue : a.predicted_quantity;
    const bValue = forecastMetric === 'revenue' ? b.predicted_revenue : b.predicted_quantity;
    return bValue - aValue;
  });
  const maxForecastValue = Math.max(
    ...displayedForecastCategories.map((item) => (
      forecastMetric === 'revenue' ? item.predicted_revenue : item.predicted_quantity
    )),
    1
  );
  const topForecastCategory = forecastCategories[0];
  const highPriorityCount = forecastCategories.filter((item) => item.stock_priority === 'High').length;

  if (loading) return <div className="loading"><div className="spinner"></div></div>;

  return (
    <div className="page">
      <div className="container">
        <div className="page-header">
          <h1>Admin Dashboard</h1>
        </div>

        {/* Stats */}
        <div className="admin-stats">
          <div className="stat-card">
            <Package size={24} />
            <div>
              <h3>{products.length}</h3>
              <p>Products</p>
            </div>
          </div>
          <div className="stat-card">
            <ShoppingBag size={24} />
            <div>
              <h3>{orders.length}</h3>
              <p>Customer Orders</p>
            </div>
          </div>
          <div className="stat-card">
            <ShoppingBag size={24} />
            <div>
              <h3>{myOrders.length}</h3>
              <p>My Orders</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="admin-tabs">
          <button className={`admin-tab ${activeTab === 'products' ? 'active' : ''}`} onClick={() => setActiveTab('products')}>
            Products
          </button>
          <button className={`admin-tab ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => setActiveTab('orders')}>
            Customer Orders
          </button>
          <button className={`admin-tab ${activeTab === 'my-orders' ? 'active' : ''}`} onClick={() => setActiveTab('my-orders')}>
            My Orders
          </button>
          <button className={`admin-tab ${activeTab === 'predictions' ? 'active' : ''}`} onClick={() => setActiveTab('predictions')}>
            Predictions
          </button>
        </div>

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
              <button className="btn btn-primary" onClick={() => openModal()}>
                <Plus size={16} /> Add Product
              </button>
            </div>
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Featured</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <img src={product.image_url || 'https://via.placeholder.com/40'} alt="" style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover' }} />
                          <span style={{ fontWeight: 500 }}>{product.name}</span>
                        </div>
                      </td>
                      <td>{product.category_name || '-'}</td>
                      <td>${parseFloat(product.price).toFixed(2)}</td>
                      <td>{product.stock}</td>
                      <td>{product.featured ? '⭐' : '-'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn btn-outline btn-sm" onClick={() => openModal(product)}>
                            <Edit size={14} />
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDeleteProduct(product.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <div>
            <div className="admin-section-heading">
              <div>
                <h2>Customer Orders</h2>
                <p>Review customer purchases and update fulfillment status.</p>
              </div>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Update Status</th>
                    <th>View</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td style={{ fontWeight: 500 }}>#{order.id.slice(0, 8)}</td>
                      <td>
                        <div className="admin-customer-cell">
                          <strong>{order.user_name || order.customer_name || 'Customer'}</strong>
                          <span>{order.user_email || order.customer_email || 'N/A'}</span>
                        </div>
                      </td>
                      <td>{order.item_count ?? order.items?.length ?? 0}</td>
                      <td>{money(order.total ?? order.total_amount)}</td>
                      <td>
                        <span className={`badge badge-${order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'danger' : order.status === 'shipped' || order.status === 'processing' ? 'info' : 'warning'}`}>
                          {order.status}
                        </span>
                      </td>
                      <td>{new Date(order.created_at).toLocaleDateString()}</td>
                      <td>
                        <select
                          className="admin-status-select"
                          value={order.status}
                          onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                        >
                          <option value="pending">Pending</option>
                          <option value="processing">Processing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td>
                        <Link to={`/orders/${order.id}`} className="btn btn-outline btn-sm">
                          <Eye size={14} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {orders.length === 0 && (
                <div className="admin-empty-state">No customer orders yet.</div>
              )}
            </div>
          </div>
        )}

        {/* My Orders Tab */}
        {activeTab === 'my-orders' && (
          <div>
            <div className="admin-section-heading">
              <div>
                <h2>My Orders</h2>
                <p>Orders placed from this admin account as a shopper.</p>
              </div>
            </div>

            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>View</th>
                  </tr>
                </thead>
                <tbody>
                  {myOrders.map((order) => (
                    <tr key={order.id}>
                      <td style={{ fontWeight: 500 }}>#{order.id.slice(0, 8)}</td>
                      <td>{order.item_count ?? order.items?.length ?? 0}</td>
                      <td>{money(order.total ?? order.total_amount)}</td>
                      <td>
                        <span className={`badge badge-${order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'danger' : order.status === 'shipped' || order.status === 'processing' ? 'info' : 'warning'}`}>
                          {order.status}
                        </span>
                      </td>
                      <td>{new Date(order.created_at).toLocaleDateString()}</td>
                      <td>
                        <Link to={`/orders/${order.id}`} className="btn btn-outline btn-sm">
                          <Eye size={14} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {myOrders.length === 0 && (
                <div className="admin-empty-state">You have not placed any orders from this admin account.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'predictions' && (
          <div className="prediction-grid">
            <div className="prediction-panel">
              <div className="prediction-header">
                <h2>Category Forecast</h2>
                <p>Forecast category demand and revenue for stock planning.</p>
              </div>
              <form onSubmit={handleForecastSubmit} className="prediction-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>Start Date</label>
                    <input
                      type="date"
                      value={forecastForm.start_date}
                      onChange={(e) => setForecastForm({ ...forecastForm, start_date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Forecast Days</label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={forecastForm.days}
                      onChange={(e) => setForecastForm({ ...forecastForm, days: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="forecast-actions">
                  <button type="submit" className="btn btn-primary" disabled={forecastLoading}>
                    {forecastLoading ? 'Forecasting...' : 'Run Forecast'}
                  </button>
                </div>
              </form>

              {forecastResult && (
                <div className="forecast-mini-grid">
                  <div className="forecast-mini-card">
                    <span>Top Category</span>
                    <strong>{topForecastCategory?.category || '-'}</strong>
                  </div>
                  <div className="forecast-mini-card">
                    <span>High Priority</span>
                    <strong>{highPriorityCount}</strong>
                  </div>
                </div>
              )}
            </div>

            <div className="prediction-summary">
              <div className="prediction-card">
                <h3>Total Forecast</h3>
                <p className="prediction-value">
                  {forecastResult ? formatCurrency(forecastResult.totals.predicted_revenue) : 'No forecast yet'}
                </p>
                {forecastResult && (
                  <p className="prediction-subvalue">
                    {formatNumber(forecastResult.totals.predicted_quantity)} units over {forecastResult.days} days
                  </p>
                )}
              </div>

              <div className="prediction-history">
                <div className="prediction-history-header">
                  <h4>Category Bar Chart</h4>
                  <div className="metric-toggle">
                    <button
                      type="button"
                      className={forecastMetric === 'revenue' ? 'active' : ''}
                      onClick={() => setForecastMetric('revenue')}
                    >
                      Revenue
                    </button>
                    <button
                      type="button"
                      className={forecastMetric === 'quantity' ? 'active' : ''}
                      onClick={() => setForecastMetric('quantity')}
                    >
                      Units
                    </button>
                  </div>
                </div>

                {forecastCategories.length > 0 ? (
                  <>
                    <div className="forecast-chart">
                      {displayedForecastCategories.map((item) => {
                        const value = forecastMetric === 'revenue' ? item.predicted_revenue : item.predicted_quantity;
                        const height = `${Math.max(8, (value / maxForecastValue) * 100)}%`;
                        return (
                          <div key={item.category} className="chart-bar">
                            <div className="chart-track">
                              <div className={`chart-fill priority-${item.stock_priority.toLowerCase()}`} style={{ height }} />
                            </div>
                            <span className="chart-label">{item.category}</span>
                            <span className="chart-value">
                              {forecastMetric === 'revenue' ? formatCurrency(value) : formatNumber(value)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="prediction-history-table-wrapper">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th>Units</th>
                            <th>Revenue (USD)</th>
                            <th>Stock Priority</th>
                          </tr>
                        </thead>
                        <tbody>
                          {forecastCategories.map((item) => (
                            <tr key={item.category}>
                              <td>{item.category}</td>
                              <td>{formatNumber(item.predicted_quantity)}</td>
                              <td>{formatCurrency(item.predicted_revenue)}</td>
                              <td>
                                <span className={`badge badge-${item.stock_priority === 'High' ? 'danger' : item.stock_priority === 'Medium' ? 'warning' : 'success'}`}>
                                  {item.stock_priority}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p className="empty-message">Run the forecast to compare expected demand by category.</p>
                )}
              </div>
            </div>

            {forecastResult && topForecastCategory && (
              <div className="forecast-insight">
                <h3>Stock Planning Insight</h3>
                <p>
                  Highest forecast category is <strong>{topForecastCategory.category}</strong> with{' '}
                  <strong>{formatNumber(topForecastCategory.predicted_quantity)}</strong> expected units and{' '}
                  <strong>{formatCurrency(topForecastCategory.predicted_revenue)}</strong> expected revenue.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Product Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>{editingProduct ? 'Edit Product' : 'Add Product'}</h2>
                <button className="modal-close" onClick={() => setShowModal(false)}>
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleSaveProduct} className="modal-body">
                <div className="form-group">
                  <label>Name</label>
                  <input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} rows={3} />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Price ($)</label>
                    <input type="number" step="0.01" min="0" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Stock</label>
                    <input type="number" min="0" value={productForm.stock} onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })} required />
                  </div>
                </div>
                <div className="form-group">
                  <label>Category</label>
                  <select value={productForm.category_id} onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}>
                    <option value="">Select category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Image URL</label>
                  <input value={productForm.image_url} onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })} placeholder="https://..." />
                </div>
                <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input type="checkbox" id="featured" checked={productForm.featured} onChange={(e) => setProductForm({ ...productForm, featured: e.target.checked })} />
                  <label htmlFor="featured" style={{ marginBottom: 0 }}>Featured Product</label>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">
                    {editingProduct ? 'Update' : 'Create'} Product
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Admin;
