
import { useState, useEffect } from "react";
import "./App.css";

const API_URL = "http://localhost:5000";
const USER_ID = 1;

function App() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartLoading, setCartLoading] = useState(false);
  const [addingProduct, setAddingProduct] = useState(null);
  const [updatingCartId, setUpdatingCartId] = useState(null);
  const [removingCartId, setRemovingCartId] = useState(null);

  // Load products and cart
  useEffect(() => {
    loadProducts();
    loadCart();
  }, []);

  // Fetch products from Flask
  const loadProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/api/products`);

      if (!response.ok) {
        throw new Error("Unable to fetch products");
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Invalid products response");
      }

      setProducts(data);
    } catch (err) {
      console.error("Products error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch cart from MySQL
  const loadCart = async () => {
    try {
      setCartLoading(true);

      const response = await fetch(
        `${API_URL}/api/cart/${USER_ID}`
      );

      if (!response.ok) {
        throw new Error("Unable to fetch cart");
      }

      const data = await response.json();
      setCart(data.items || []);
    } catch (err) {
      console.error("Cart error:", err);
    } finally {
      setCartLoading(false);
    }
  };

  // Add product to cart
  const addToCart = async (product) => {
    try {
      setAddingProduct(product.id);

      const response = await fetch(`${API_URL}/api/cart`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: USER_ID,
          product_id: product.id,
          quantity: 1,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to add product");
      }

      await loadCart();
      alert(`${product.name} added to cart successfully!`);

    } catch (err) {
      console.error("Add to cart error:", err);
      alert(err.message || "Unable to add product");
    } finally {
      setAddingProduct(null);
    }
  };

  // Update cart quantity
  const updateQuantity = async (item, newQuantity) => {
    if (newQuantity < 1) return;

    try {
      setUpdatingCartId(item.cart_id);

      const response = await fetch(
        `${API_URL}/api/cart/${item.cart_id}?user_id=${USER_ID}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quantity: newQuantity,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update quantity");
      }

      await loadCart();

    } catch (err) {
      console.error("Update quantity error:", err);
      alert(err.message);
    } finally {
      setUpdatingCartId(null);
    }
  };

  // Remove product from cart
  const removeFromCart = async (item) => {
    const confirmed = window.confirm(
      `Remove ${item.name} from your cart?`
    );

    if (!confirmed) return;

    try {
      setRemovingCartId(item.cart_id);

      const response = await fetch(
        `${API_URL}/api/cart/${item.cart_id}?user_id=${USER_ID}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to remove product");
      }

      await loadCart();
      alert(`${item.name} removed from cart`);

    } catch (err) {
      console.error("Remove cart error:", err);
      alert(err.message);
    } finally {
      setRemovingCartId(null);
    }
  };

  // Calculate cart count
  const cartCount = cart.reduce(
    (total, item) => total + Number(item.quantity),
    0
  );

  // Calculate cart total
  const cartTotal = cart.reduce(
    (total, item) =>
      total +
      Number(
        item.subtotal ??
        Number(item.price) * Number(item.quantity)
      ),
    0
  );

  return (
    <div className="app">

      {/* NAVBAR */}
      <header className="navbar">
        <h2>ShopSphere</h2>

        <nav>
          <a href="#home">Home</a>
          <a href="#products">Products</a>
          <a href="#cart" className="cart">
            Cart ({cartCount})
          </a>
        </nav>
      </header>

      {/* HERO SECTION */}
      <section className="hero" id="home">
        <div>
          <span className="eyebrow">
            WELCOME TO SHOPSPHERE
          </span>

          <h2>Welcome to ShopSphere</h2>

          <p>
            Discover amazing products at great prices.
            Shop your favourite products today!
          </p>

          <a href="#products" className="shop-button">
            Shop Now
          </a>
        </div>
      </section>

      {/* PRODUCTS SECTION */}
      <main id="products">
        <div className="section-heading">
          <div>
            <span>OUR COLLECTION</span>
            <h2>Our Products</h2>
          </div>

          <span>{products.length} Products Available</span>
        </div>

        {loading && <p>Loading products...</p>}

        {error && (
          <div className="error">
            {error}
            <button onClick={loadProducts}>Retry</button>
          </div>
        )}

        {!loading && !error && products.length === 0 && (
          <p>No products available.</p>
        )}

        <div className="product-grid">
          {products.map((product) => (
            <div className="product-card" key={product.id}>

              <div className="product-image">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                  />
                ) : (
                  <span>🛍️</span>
                )}
              </div>

              <p className="category">
                {product.category || "General"}
              </p>

              <h3>{product.name}</h3>

              <p className="description">
                {product.description}
              </p>

              <div className="product-footer">
                <strong>
                  ₹{Number(product.price).toLocaleString("en-IN")}
                </strong>

                <button
                  onClick={() => addToCart(product)}
                  disabled={
                    Number(product.stock) <= 0 ||
                    addingProduct === product.id
                  }
                >
                  {addingProduct === product.id
                    ? "Adding..."
                    : Number(product.stock) > 0
                    ? "Add to Cart"
                    : "Out of Stock"}
                </button>
              </div>

              <small>Stock: {product.stock}</small>
            </div>
          ))}
        </div>
      </main>

      {/* CART SECTION */}
      <section className="cart-section" id="cart">

        <h2>Your Shopping Cart</h2>

        {cartLoading && <p>Loading cart...</p>}

        {!cartLoading && cart.length === 0 && (
          <p>Your cart is empty.</p>
        )}

        {cart.map((item) => (
          <div className="cart-item" key={item.cart_id}>

            <h3>{item.name}</h3>

            <p>
              Price: ₹{Number(item.price).toLocaleString("en-IN")}
            </p>

            <div className="cart-controls"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                margin: "12px 0",
                flexWrap: "wrap"
              }}
            >
              <span>Quantity:</span>

              <button
                onClick={() =>
                  updateQuantity(item, Number(item.quantity) - 1)
                }
                disabled={
                  Number(item.quantity) <= 1 ||
                  updatingCartId === item.cart_id ||
                  removingCartId === item.cart_id
                }
              >
                −
              </button>

              <strong>{item.quantity}</strong>

              <button
                onClick={() =>
                  updateQuantity(item, Number(item.quantity) + 1)
                }
                disabled={
                  updatingCartId === item.cart_id ||
                  removingCartId === item.cart_id
                }
              >
                +
              </button>

              {updatingCartId === item.cart_id && (
                <small>Updating...</small>
              )}
            </div>

            <p>
              Subtotal: ₹
              {Number(item.subtotal).toLocaleString("en-IN")}
            </p>

            <button
              onClick={() => removeFromCart(item)}
              disabled={
                removingCartId === item.cart_id ||
                updatingCartId === item.cart_id
              }
              style={{
                marginTop: "10px",
                background: "#dc2626",
                color: "#ffffff",
                border: "none",
                padding: "8px 14px",
                borderRadius: "6px",
                cursor: "pointer"
              }}
            >
              {removingCartId === item.cart_id
                ? "Removing..."
                : "Remove"}
            </button>

          </div>
        ))}

        {cart.length > 0 && (
          <div className="cart-total">
            <h3>
              Total: ₹{cartTotal.toLocaleString("en-IN")}
            </h3>
          </div>
        )}

        <button onClick={loadCart} disabled={cartLoading}>
          Refresh Cart
        </button>

      </section>

      {/* FOOTER */}
      <footer>
        <p>© 2026 ShopSphere. All rights reserved.</p>
      </footer>

    </div>
  );
}

export default App;
