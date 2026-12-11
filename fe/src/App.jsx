import React, { useEffect, useMemo, useState } from 'react';
import { apiRequest } from './api.js';

const getSavedUser = () => {
  try {
    return JSON.parse(localStorage.getItem('foodieciousUser'));
  } catch {
    return null;
  }
};

const formatPrice = (price) => `₹${Number(price).toFixed(2)}`;

function App() {
  const [user, setUser] = useState(getSavedUser);
  const [activeTab, setActiveTab] = useState(user?.role === 'admin' ? 'admin' : 'menu');
  const [authError, setAuthError] = useState('');

  const saveSession = (session) => {
    localStorage.setItem('foodieciousToken', session.token);
    localStorage.setItem('foodieciousUser', JSON.stringify(session.user));
    setUser(session.user);
    setActiveTab(session.user.role === 'admin' ? 'admin' : 'menu');
  };

  const logout = () => {
    localStorage.removeItem('foodieciousToken');
    localStorage.removeItem('foodieciousUser');
    setUser(null);
  };

  if (!user) {
    return <AuthScreen onLogin={saveSession} error={authError} setError={setAuthError} />;
  }

  return (
    <Dashboard
      user={user}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      onLogout={logout}
    />
  );
}

function AuthScreen({ onLogin, error, setError }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login'
        ? { email: form.email, password: form.password }
        : form;
      const data = await apiRequest(path, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      onLogin(data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-layout">
      <section className="auth-intro">
        <span className="brand-mark">F</span>
        <p className="eyebrow">Campus food, made simple</p>
        <h1>Skip the queue.<br /><em>Enjoy your break.</em></h1>
        <p className="intro-copy">Pre-order your canteen favourites and collect them when they are ready.</p>
        <div className="food-doodle" aria-hidden="true">🍔 <span>+</span> 🥤 <span>+</span> 🍟</div>
      </section>

      <section className="auth-card">
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Log in</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Create account</button>
        </div>
        <h2>{mode === 'login' ? 'Welcome back' : 'Join Foodiecious'}</h2>
        <p className="muted">{mode === 'login' ? 'Use your student or admin account.' : 'New accounts are created as students.'}</p>

        <form onSubmit={submit} className="stack-form">
          {mode === 'register' && (
            <label>Name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          )}
          <label>Email<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          <label>Password<input required minLength="6" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary-button" disabled={loading}>{loading ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        </form>

        <div className="demo-note">
          <strong>Demo admin</strong>
          <span>admin@example.com · admin12345</span>
        </div>
      </section>
    </main>
  );
}

function Dashboard({ user, activeTab, setActiveTab, onLogout }) {
  const [foods, setFoods] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [cart, setCart] = useState({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const foodData = await apiRequest('/foods');
      setFoods(foodData.foods);

      if (user.role === 'admin') {
        const [orderData, userData] = await Promise.all([
          apiRequest('/orders'),
          apiRequest('/users')
        ]);
        setOrders(orderData.orders);
        setUsers(userData.users);
      } else {
        const orderData = await apiRequest('/orders/my');
        setOrders(orderData.orders);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user.role]);

  const cartItems = useMemo(() => foods
    .filter((food) => cart[food._id])
    .map((food) => ({ ...food, quantity: cart[food._id] })), [foods, cart]);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const updateCart = (food, change) => {
    const nextQuantity = (cart[food._id] || 0) + change;
    setCart({ ...cart, [food._id]: Math.max(nextQuantity, 0) });
  };

  const placeOrder = async () => {
    if (!cartItems.length) return;
    try {
      await apiRequest('/orders', {
        method: 'POST',
        body: JSON.stringify({ items: cartItems.map((item) => ({ food: item._id, quantity: item.quantity })) })
      });
      setCart({});
      setNotice('Order placed successfully.');
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      await apiRequest(`/orders/${orderId}/cancel`, { method: 'PATCH' });
      setNotice('Order cancelled.');
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const updateStatus = async (orderId, status) => {
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setNotice('Order status updated.');
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteFood = async (foodId) => {
    if (!window.confirm('Delete this food item?')) return;
    try {
      await apiRequest(`/foods/${foodId}`, { method: 'DELETE' });
      setNotice('Food item deleted.');
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const updateFood = async (foodId, updates) => {
    try {
      await apiRequest(`/foods/${foodId}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      setNotice('Food item updated.');
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand"><span className="mini-mark">F</span><span>foodiecious</span></div>
        <div className="account-area"><span>{user.name}</span><span className="role-pill">{user.role}</span><button className="text-button" onClick={onLogout}>Log out</button></div>
      </header>

      <div className="dashboard-layout">
        <aside className="sidebar">
          <p className="sidebar-label">Workspace</p>
          <button className={activeTab === 'menu' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('menu')}><span>▦</span> Menu</button>
          <button className={activeTab === 'orders' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('orders')}><span>◷</span> {user.role === 'admin' ? 'All orders' : 'My orders'}</button>
          {user.role === 'admin' && <button className={activeTab === 'admin' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('admin')}><span>✦</span> Admin desk</button>}
          <div className="sidebar-footer"><span className="online-dot" /> API connected<br /><small>Foodiecious canteen</small></div>
        </aside>

        <main className="main-content">
          {notice && <div className="notice success">{notice}<button onClick={() => setNotice('')}>×</button></div>}
          {error && <div className="notice error">{error}<button onClick={() => setError('')}>×</button></div>}
          {activeTab === 'menu' && <MenuView user={user} foods={foods} cartItems={cartItems} cartTotal={cartTotal} updateCart={updateCart} placeOrder={placeOrder} onAddFood={loadData} onUpdateFood={updateFood} onDeleteFood={deleteFood} />}
          {activeTab === 'orders' && <OrdersView user={user} orders={orders} onCancel={cancelOrder} onStatusChange={updateStatus} />}
          {activeTab === 'admin' && <AdminView users={users} foods={foods} orders={orders} onAddFood={loadData} onUpdateFood={updateFood} onDeleteFood={deleteFood} />}
          {loading && <div className="loading">Loading your canteen data...</div>}
        </main>
      </div>
    </div>
  );
}

function MenuView({ user, foods, cartItems, cartTotal, updateCart, placeOrder, onAddFood, onUpdateFood, onDeleteFood }) {
  const [category, setCategory] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const categories = ['All', ...new Set(foods.map((food) => food.category))];
  const visibleFoods = category === 'All' ? foods : foods.filter((food) => food.category === category);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Today at the canteen</p><h1>{user.role === 'admin' ? 'Menu management' : 'What are you craving?'}</h1><p className="muted">Fresh picks, ready when you are.</p></div>
        {user.role === 'admin' && <button className="primary-button compact" onClick={() => setShowAdd(!showAdd)}>+ Add food</button>}
      </div>
      {showAdd && <FoodForm key="new-food" onDone={() => { setShowAdd(false); onAddFood(); }} onCancel={() => setShowAdd(false)} />}
      {editingFood && <FoodForm key={editingFood._id} food={editingFood} onDone={() => { setEditingFood(null); onAddFood(); }} onCancel={() => setEditingFood(null)} onUpdate={onUpdateFood} />}
      <div className="category-row">{categories.map((item) => <button key={item} className={category === item ? 'category active' : 'category'} onClick={() => setCategory(item)}>{item}</button>)}</div>
      <div className="content-grid">
        <section className="food-grid">
          {visibleFoods.map((food) => <FoodCard key={food._id} food={food} user={user} quantity={cartItems.find((item) => item._id === food._id)?.quantity || 0} updateCart={updateCart} onEdit={setEditingFood} onDelete={onDeleteFood} />)}
          {!visibleFoods.length && <div className="empty-state">No food items found.</div>}
        </section>
        {user.role === 'student' && <Cart items={cartItems} total={cartTotal} updateCart={updateCart} placeOrder={placeOrder} />}
      </div>
    </>
  );
}

function FoodCard({ food, user, quantity, updateCart, onEdit, onDelete }) {
  return (
    <article className={food.isAvailable ? 'food-card' : 'food-card unavailable'}>
      <div className="food-emoji">{food.category === 'Beverages' ? '🥤' : food.category === 'South Indian' ? '🥞' : '🥪'}</div>
      <div className="food-card-body"><div className="food-card-top"><span className="category-label">{food.category}</span><strong>{formatPrice(food.price)}</strong></div><h3>{food.name}</h3><p>{food.description || 'A canteen favourite.'}</p></div>
      <div className="food-card-action">{!food.isAvailable ? <span className="unavailable-label">Currently unavailable</span> : user.role === 'student' ? <div className="quantity-control"><button onClick={() => updateCart(food, -1)} disabled={!quantity}>−</button><span>{quantity}</span><button onClick={() => updateCart(food, 1)}>+</button></div> : <span className="available-label">Available</span>}{user.role === 'admin' && <div className="admin-food-actions"><button className="edit-link" onClick={() => onEdit(food)}>Edit</button><button className="delete-link" onClick={() => onDelete(food._id)}>Delete</button></div>}</div>
    </article>
  );
}

function Cart({ items, total, updateCart, placeOrder }) {
  return (
    <aside className="cart-card"><div className="cart-heading"><div><p className="eyebrow">Your order</p><h2>Cart <span>{items.reduce((sum, item) => sum + item.quantity, 0)}</span></h2></div><span className="cart-icon">🛒</span></div>{items.length ? <>{items.map((item) => <div className="cart-line" key={item._id}><div><strong>{item.name}</strong><small>{formatPrice(item.price)} each</small></div><div className="mini-quantity"><button onClick={() => updateCart(item, -1)}>−</button><span>{item.quantity}</span><button onClick={() => updateCart(item, 1)}>+</button></div></div>)}<div className="cart-total"><span>Total</span><strong>{formatPrice(total)}</strong></div><button className="primary-button full" onClick={placeOrder}>Place order</button></> : <div className="empty-cart"><span>🍽️</span><p>Your cart is empty</p><small>Add something tasty from the menu.</small></div>}</aside>
  );
}

function OrdersView({ user, orders, onCancel, onStatusChange }) {
  return (
    <><div className="page-heading"><div><p className="eyebrow">{user.role === 'admin' ? 'Canteen operations' : 'Your activity'}</p><h1>{user.role === 'admin' ? 'All orders' : 'My orders'}</h1><p className="muted">{orders.length} order{orders.length === 1 ? '' : 's'} in the system.</p></div></div><div className="orders-list">{orders.map((order) => <OrderCard key={order._id} order={order} isAdmin={user.role === 'admin'} onCancel={onCancel} onStatusChange={onStatusChange} />)}{!orders.length && <div className="empty-state">No orders yet.</div>}</div></>
  );
}

function OrderCard({ order, isAdmin, onCancel, onStatusChange }) {
  const isFinal = ['completed', 'cancelled'].includes(order.status);
  return <article className="order-card"><div className="order-card-head"><div><span className="order-number">Order #{order._id.slice(-6)}</span>{isAdmin && order.student && <p className="muted">{order.student.name} · {order.student.email}</p>}</div><span className={`status status-${order.status}`}>{order.status}</span></div><div className="order-items">{order.items.map((item) => <div key={`${order._id}-${item.food?._id || item.food}`}><span>{item.name} × {item.quantity}</span><strong>{formatPrice(item.price * item.quantity)}</strong></div>)}</div><div className="order-card-foot"><strong>{formatPrice(order.totalAmount)}</strong>{isAdmin ? <select value={order.status} disabled={isFinal} onChange={(event) => onStatusChange(order._id, event.target.value)}><option>pending</option><option>accepted</option><option>preparing</option><option>ready</option><option>completed</option><option>cancelled</option></select> : ['pending', 'accepted'].includes(order.status) && <button className="cancel-button" onClick={() => onCancel(order._id)}>Cancel order</button>}</div></article>;
}

function FoodForm({ food, onDone, onCancel, onUpdate }) {
  const [form, setForm] = useState(food ? { ...food, price: String(food.price) } : { name: '', description: '', price: '', category: 'Snacks', image: '', isAvailable: true });
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    try {
      const body = { ...form, price: Number(form.price) };
      if (food) {
        delete body._id;
        delete body.id;
        delete body.createdAt;
        delete body.updatedAt;
        await onUpdate(food._id, body);
      } else {
        await apiRequest('/foods', { method: 'POST', body: JSON.stringify(body) });
      }
      onDone();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return <form className="add-food-form" onSubmit={submit}><div className="form-heading"><strong>{food ? `Edit ${food.name}` : 'Add a food item'}</strong><button type="button" className="text-button" onClick={onCancel}>Close</button></div><div className="form-row"><input required placeholder="Food name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /><input required placeholder="Category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /><input required min="0" type="number" placeholder="Price" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></div><input placeholder="Short description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /><label className="availability-check"><input type="checkbox" checked={form.isAvailable} onChange={(event) => setForm({ ...form, isAvailable: event.target.checked })} /> Available for ordering</label><div className="form-actions"><button className="primary-button compact">{food ? 'Update food' : 'Save food'}</button><button type="button" className="secondary-button" onClick={onCancel}>Cancel</button></div>{error && <span className="form-error">{error}</span>}</form>;
}

function AdminView({ users, foods, orders, onAddFood, onUpdateFood, onDeleteFood }) {
  const [editingFood, setEditingFood] = useState(null);
  return <><div className="page-heading"><div><p className="eyebrow">Overview</p><h1>Admin desk</h1><p className="muted">A quick view of today’s canteen activity.</p></div></div><div className="stats-grid"><div className="stat-card"><span>Menu items</span><strong>{foods.length}</strong><small>{foods.filter((food) => food.isAvailable).length} available</small></div><div className="stat-card"><span>Total orders</span><strong>{orders.length}</strong><small>All time in this database</small></div><div className="stat-card"><span>Users</span><strong>{users.length}</strong><small>Students and admins</small></div></div>{editingFood && <FoodForm key={editingFood._id} food={editingFood} onUpdate={onUpdateFood} onDone={() => { setEditingFood(null); onAddFood(); }} onCancel={() => setEditingFood(null)} />}<div className="admin-columns"><section className="panel"><div className="panel-heading"><h2>Users</h2><span>{users.length}</span></div>{users.map((item) => <div className="user-row" key={item._id}><div className="avatar">{item.name.charAt(0)}</div><div><strong>{item.name}</strong><small>{item.email}</small></div><span className="role-pill">{item.role}</span></div>)}</section><section className="panel"><div className="panel-heading"><h2>Menu items</h2><button className="text-button" onClick={onAddFood}>Refresh</button></div>{foods.map((food) => <div className="admin-food-row" key={food._id}><div><strong>{food.name}</strong><small>{formatPrice(food.price)} · {food.category} · {food.isAvailable ? 'available' : 'unavailable'}</small></div><button className="edit-link" onClick={() => setEditingFood(food)}>Edit</button><button className="delete-link" onClick={() => onDeleteFood(food._id)}>Delete</button></div>)}</section></div></>;
}

export default App;
