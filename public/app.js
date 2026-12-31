
const API_URL = "/api";

const app = document.getElementById("app");
const cartCount = document.getElementById("cartCount");

let products = [];
let cart = JSON.parse(localStorage.getItem("shopsphereCart") || "[]");
let currentUser = null;

const formatPrice = price =>
    "₹" + Number(price).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function saveCart() {
    localStorage.setItem("shopsphereCart", JSON.stringify(cart));
    updateCartCount();
}

function updateCartCount() {
    cartCount.textContent = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );
}

// API request helper
async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        credentials: "same-origin",
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...options.headers
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
    }

    return data;
}

// Authentication
async function checkAuth() {
    try {
        const data = await apiRequest(`${API_URL}/auth/me`);
        currentUser = data.user;
    } catch {
        currentUser = null;
    }

    updateAuthNav();
}

function updateAuthNav() {
    const loginNav = document.getElementById("loginNav");
    const registerNav = document.getElementById("registerNav");
    const logoutNav = document.getElementById("logoutNav");

    if (loginNav) loginNav.hidden = !!currentUser;
    if (registerNav) registerNav.hidden = !!currentUser;
    if (logoutNav) logoutNav.hidden = !currentUser;
}

function showAuth(mode) {
    const isRegister = mode === "register";

    app.innerHTML = `
        <section class="page-container">
            <div class="checkout-form">
                <h1>${isRegister ? "Create Account" : "Welcome Back"}</h1>

                <p class="message">
                    ${isRegister
                        ? "Register to start shopping with ShopSphere."
                        : "Login to continue shopping."}
                </p>

                <form id="authForm">
                    ${isRegister ? `
                        <label>
                            Full Name
                            <input
                                type="text"
                                name="fullName"
                                required
                                maxlength="150"
                                placeholder="Enter your full name">
                        </label>
                    ` : ""}

                    <label>
                        Email Address
                        <input
                            type="email"
                            name="email"
                            required
                            maxlength="150"
                            placeholder="Enter your email">
                    </label>

                    <label>
                        Password
                        <input
                            type="password"
                            name="password"
                            required
                            minlength="8"
                            placeholder="Enter password">
                    </label>

                    <button type="submit" class="primary-btn" id="authButton">
                        ${isRegister ? "Register" : "Login"}
                    </button>

                    <div id="authMessage" aria-live="polite"></div>
                </form>

                <p class="message">
                    ${isRegister
                        ? 'Already have an account? <a href="#login">Login</a>'
                        : 'New to ShopSphere? <a href="#register">Create an account</a>'}
                </p>
            </div>
        </section>
    `;

    document.getElementById("authForm")
        .addEventListener("submit", async event => {
            event.preventDefault();

            const form = event.currentTarget;
            const button = document.getElementById("authButton");
            const message = document.getElementById("authMessage");
            const formData = new FormData(form);

            const userData = {
                email: formData.get("email").trim(),
                password: formData.get("password")
            };

            if (isRegister) {
                userData.fullName = formData.get("fullName").trim();
            }

            button.disabled = true;
            button.textContent = "Please wait...";
            message.textContent = "";

            try {
                const endpoint = isRegister ? "register" : "login";

                const result = await apiRequest(
                    `${API_URL}/auth/${endpoint}`,
                    {
                        method: "POST",
                        body: JSON.stringify(userData)
                    }
                );

                currentUser = result.user;
                updateAuthNav();

                app.innerHTML = `
                    <section class="page-container">
                        <div class="cart-summary">
                            <h1>${isRegister ? "Registration Successful!" : "Login Successful!"}</h1>
                            <p class="status-message">
                                Welcome, ${escapeHTML(currentUser.fullName)}!
                            </p>
                            <p>You can now continue shopping.</p>
                            <a href="#home" class="primary-btn">
                                Continue to ShopSphere
                            </a>
                        </div>
                    </section>
                `;

                if (!isRegister && cart.length > 0) {
                    // User can proceed to checkout after login.
                    const checkoutLink = document.createElement("a");
                    checkoutLink.href = "#checkout";
                    checkoutLink.className = "primary-btn";
                    checkoutLink.textContent = "Proceed to Checkout";
                    app.querySelector(".cart-summary").appendChild(checkoutLink);
                }

            } catch (error) {
                message.innerHTML = `
                    <p class="error-message">${escapeHTML(error.message)}</p>
                `;

                button.disabled = false;
                button.textContent = isRegister ? "Register" : "Login";
            }
        });
}

async function logout() {
    try {
        await apiRequest(`${API_URL}/auth/logout`, {
            method: "POST"
        });

        currentUser = null;
        updateAuthNav();
        location.hash = "#home";

    } catch (error) {
        alert(error.message);
    }
}

// Load products
async function loadProducts() {
    const grid = document.getElementById("productGrid");

    if (!grid) return;

    try {
        products = await apiRequest(`${API_URL}/products`);
        displayProducts(products);
    } catch {
        grid.innerHTML = `
            <p class="error-message">
                Unable to load products. Please check your connection
                and try refreshing the page.
            </p>
        `;
    }
}

// Display product cards
function displayProducts(list) {
    const grid = document.getElementById("productGrid");

    if (!grid) return;

    if (list.length === 0) {
        grid.innerHTML = `<p class="message">No products found.</p>`;
        return;
    }

    grid.innerHTML = list.map(product => `
        <article class="product-card">
            <a href="#product/${product.id}" class="product-image">
                <img
                    src="${escapeHTML(product.image)}"
                    alt="${escapeHTML(product.name)}"
                    loading="lazy"
                    decoding="async">
            </a>

            <div class="product-info">
                <span class="product-category">
                    ${escapeHTML(product.category)}
                </span>

                <h3>
                    <a href="#product/${product.id}">
                        ${escapeHTML(product.name)}
                    </a>
                </h3>

                <div class="rating">
                    ★ ${Number(product.rating).toFixed(1)}
                </div>

                <div class="product-bottom">
                    <span class="price">
                        ${formatPrice(product.price)}
                    </span>

                    <button
                        class="small-btn"
                        data-add="${product.id}"
                        ${Number(product.stock) <= 0 ? "disabled" : ""}>
                        ${Number(product.stock) <= 0 ? "Out of stock" : "Add to Cart"}
                    </button>
                </div>
            </div>
        </article>
    `).join("");
}

// Search and category filters
function filterProducts() {
    const search = document.getElementById("searchInput");
    const category = document.getElementById("categoryFilter");

    if (!search || !category) return;

    const searchText = search.value.trim().toLowerCase();
    const selectedCategory = category.value;

    const filtered = products.filter(product => {
        const matchesSearch =
            product.name.toLowerCase().includes(searchText) ||
            product.category.toLowerCase().includes(searchText);

        const matchesCategory =
            selectedCategory === "all" ||
            product.category === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    displayProducts(filtered);
}

// Add product to cart
function addToCart(productId) {
    const product = products.find(
        item => Number(item.id) === Number(productId)
    );

    if (!product) return;

    const existingItem = cart.find(
        item => Number(item.productId) === Number(productId)
    );

    if (existingItem) {
        if (existingItem.quantity >= Number(product.stock)) {
            alert("You have reached the available stock limit.");
            return;
        }

        existingItem.quantity++;
    } else {
        cart.push({
            productId: Number(productId),
            quantity: 1
        });
    }

    saveCart();
    alert(`${product.name} added to cart!`);
}

// Product details
async function showProductDetails(id) {
    app.innerHTML = `
        <section class="page-container">
            <p class="message">Loading product details...</p>
        </section>
    `;

    try {
        const product = await apiRequest(`${API_URL}/products/${id}`);

        app.innerHTML = `
            <section class="page-container">
                <a href="#products" class="back-link">
                    ← Back to Products
                </a>

                <div class="detail-layout">
                    <img
                        src="${escapeHTML(product.image)}"
                        alt="${escapeHTML(product.name)}">

                    <div class="detail-content">
                        <span class="product-category">
                            ${escapeHTML(product.category)}
                        </span>

                        <h1>${escapeHTML(product.name)}</h1>

                        <div class="rating">
                            ★ ${Number(product.rating).toFixed(1)} / 5
                        </div>

                        <p>${escapeHTML(product.description)}</p>

                        <div class="detail-price">
                            ${formatPrice(product.price)}
                        </div>

                        <p>Available stock: ${product.stock}</p>

                        <button
                            class="primary-btn"
                            id="detailAddButton"
                            ${Number(product.stock) <= 0 ? "disabled" : ""}>
                            Add to Cart
                        </button>
                    </div>
                </div>
            </section>
        `;

        document.getElementById("detailAddButton")
            ?.addEventListener("click", () => addToCart(product.id));

    } catch (error) {
        app.innerHTML = `
            <section class="page-container">
                <p class="error-message">${escapeHTML(error.message)}</p>
                <a href="#products" class="back-link">← Back to Products</a>
            </section>
        `;
    }
}

// Shopping cart
function showCart() {
    if (cart.length === 0) {
        app.innerHTML = `
            <section class="page-container">
                <h1>Your Shopping Cart</h1>
                <p class="message">Your cart is currently empty.</p>
                <a href="#products" class="primary-btn">Explore Products</a>
            </section>
        `;
        return;
    }

    const cartProducts = cart.map(item => {
        const product = products.find(
            product => Number(product.id) === Number(item.productId)
        );

        return product ? { ...product, quantity: item.quantity } : null;
    }).filter(Boolean);

    const total = cartProducts.reduce(
        (sum, item) => sum + Number(item.price) * item.quantity,
        0
    );

    app.innerHTML = `
        <section class="page-container">
            <h1>Your Shopping Cart</h1>
            <p class="message">Review your selected products.</p>

            ${cartProducts.map(item => `
                <article class="cart-item">
                    <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}">

                    <div class="cart-item-info">
                        <h3>${escapeHTML(item.name)}</h3>
                        <p>${formatPrice(item.price)}</p>
                    </div>

                    <div class="quantity-controls">
                        <button data-decrease="${item.id}" aria-label="Decrease quantity">−</button>
                        <span>${item.quantity}</span>
                        <button data-increase="${item.id}" aria-label="Increase quantity">+</button>
                    </div>

                    <button class="remove-btn" data-remove="${item.id}">
                        Remove
                    </button>
                </article>
            `).join("")}

            <div class="cart-summary">
                <h2>Order Summary</h2>

                <p>
                    Items:
                    ${cartProducts.reduce((sum, item) => sum + item.quantity, 0)}
                </p>

                <div class="cart-total">
                    Total: ${formatPrice(total)}
                </div>

                <a href="#checkout" class="primary-btn">
                    Proceed to Checkout →
                </a>
            </div>
        </section>
    `;
}

// Change quantity
function changeQuantity(productId, amount) {
    const item = cart.find(
        item => Number(item.productId) === Number(productId)
    );

    const product = products.find(
        product => Number(product.id) === Number(productId)
    );

    if (!item || !product) return;

    const nextQuantity = item.quantity + amount;

    if (nextQuantity <= 0) {
        cart = cart.filter(
            item => Number(item.productId) !== Number(productId)
        );
    } else if (nextQuantity <= Number(product.stock)) {
        item.quantity = nextQuantity;
    } else {
        alert("Available stock limit reached.");
    }

    saveCart();
    showCart();
}

function removeFromCart(productId) {
    cart = cart.filter(
        item => Number(item.productId) !== Number(productId)
    );

    saveCart();
    showCart();
}

// Checkout
function showCheckout() {
    if (!currentUser) {
        app.innerHTML = `
            <section class="page-container">
                <h1>Login Required</h1>
                <p class="message">
                    Please login before placing your order.
                </p>
                <a href="#login" class="primary-btn">Login</a>
            </section>
        `;
        return;
    }

    if (cart.length === 0) {
        location.hash = "#cart";
        return;
    }

    const total = cart.reduce((sum, item) => {
        const product = products.find(
            product => Number(product.id) === Number(item.productId)
        );

        return sum + (product ? Number(product.price) * item.quantity : 0);
    }, 0);

    app.innerHTML = `
        <section class="page-container">
            <a href="#cart" class="back-link">← Back to Cart</a>

            <h1>Checkout</h1>

            <p class="message">
                Logged in as ${escapeHTML(currentUser.fullName)}
                (${escapeHTML(currentUser.email)})
            </p>

            <div class="cart-summary">
                <h2>Total Amount: ${formatPrice(total)}</h2>
            </div>

            <form class="checkout-form" id="checkoutForm">
                <label>
                    Delivery Address
                    <textarea
                        name="address"
                        required
                        maxlength="1000"
                        placeholder="Enter your complete delivery address"></textarea>
                </label>

                <button type="submit" class="primary-btn" id="placeOrderButton">
                    Place Order
                </button>

                <div id="checkoutMessage" aria-live="polite"></div>
            </form>
        </section>
    `;

    document.getElementById("checkoutForm")
        .addEventListener("submit", placeOrder);
}

// Place order
async function placeOrder(event) {
    event.preventDefault();

    const button = document.getElementById("placeOrderButton");
    const message = document.getElementById("checkoutMessage");
    const formData = new FormData(event.currentTarget);

    const orderData = {
        address: formData.get("address"),
        items: cart.map(item => ({
            productId: item.productId,
            quantity: item.quantity
        }))
    };

    button.disabled = true;
    button.textContent = "Placing Order...";

    try {
        const result = await apiRequest(`${API_URL}/orders`, {
            method: "POST",
            body: JSON.stringify(orderData)
        });

        cart = [];
        saveCart();

        app.innerHTML = `
            <section class="page-container">
                <div class="cart-summary">
                    <h1>Order Successful! 🎉</h1>

                    <p class="status-message">
                        ${escapeHTML(result.message)}
                    </p>

                    <h3>Order Number: #${result.orderId}</h3>
                    <h2>Total: ${formatPrice(result.total)}</h2>

                    <p class="message">
                        Thank you for shopping with ShopSphere.
                    </p>

                    <a href="#orders" class="primary-btn">View My Orders</a>
                    <a href="#products" class="primary-btn">Continue Shopping</a>
                </div>
            </section>
        `;

    } catch (error) {
        message.innerHTML = `
            <p class="error-message">${escapeHTML(error.message)}</p>
        `;

        button.disabled = false;
        button.textContent = "Place Order";
    }
}

// My Orders - requires login
async function showOrders() {
    if (!currentUser) {
        app.innerHTML = `
            <section class="page-container">
                <h1>Login Required</h1>
                <p class="message">
                    Please login to view your orders.
                </p>
                <a href="#login" class="primary-btn">Login</a>
            </section>
        `;
        return;
    }

    app.innerHTML = `
        <section class="page-container">
            <h1>My Orders</h1>
            <p class="message">
                Your orders, ${escapeHTML(currentUser.fullName)}.
            </p>
            <div id="ordersList">
                <p class="message">Loading your orders...</p>
            </div>
        </section>
    `;

    const ordersList = document.getElementById("ordersList");

    try {
        const orders = await apiRequest(`${API_URL}/orders`);

        if (!orders.length) {
            ordersList.innerHTML = `
                <p class="message">
                    You haven't placed any orders yet.
                </p>
                <a href="#products" class="primary-btn">Explore Products</a>
            `;
            return;
        }

        ordersList.innerHTML = orders.map(order => `
            <article class="cart-summary">
                <h2>Order #${escapeHTML(order.orderId)}</h2>

                <p>
                    <strong>Date:</strong>
                    ${escapeHTML(
                        order.createdAt
                            ? new Date(order.createdAt).toLocaleString("en-IN")
                            : "Not available"
                    )}
                </p>

                <p>
                    <strong>Status:</strong>
                    ${escapeHTML(order.status)}
                </p>

                <h3>Products</h3>

                ${(order.items || []).map(item => `
                    <div class="cart-item">
                        <img
                            src="${escapeHTML(item.productImage)}"
                            alt="${escapeHTML(item.productName)}">

                        <div class="cart-item-info">
                            <h3>${escapeHTML(item.productName)}</h3>
                            <p>Quantity: ${Number(item.quantity)}</p>
                            <p>Price: ${formatPrice(item.price)}</p>
                        </div>
                    </div>
                `).join("")}

                <h3>Total: ${formatPrice(order.total)}</h3>
            </article>
        `).join("");

    } catch (error) {
        ordersList.innerHTML = `
            <p class="error-message">${escapeHTML(error.message)}</p>
        `;
    }
}

// Client-side routing
function handleRoute() {
    const route = location.hash.slice(1) || "home";

    if (route.startsWith("product/")) {
        const id = Number(route.split("/")[1]);

        if (Number.isInteger(id) && id > 0) {
            showProductDetails(id);
        } else {
            location.hash = "#products";
        }
        return;
    }

    if (route === "cart") {
        showCart();
        return;
    }

    if (route === "checkout") {
        showCheckout();
        return;
    }

    if (route === "orders") {
        showOrders();
        return;
    }

    if (route === "login" || route === "register") {
        if (currentUser) {
            location.hash = "#home";
            return;
        }

        showAuth(route);
        return;
    }

    // Home and product catalog
    app.innerHTML = `
        <section class="hero" id="home">
            <div class="hero-content">
                <span class="eyebrow">YOUR EVERYDAY SHOPPING DESTINATION</span>

                <h1>
                    Discover products.<br>
                    <span>Love every purchase.</span>
                </h1>

                <p>
                    Explore our collection of everyday essentials,
                    technology, fashion and accessories.
                </p>

                <a href="#products" class="primary-btn">
                    Explore Products →
                </a>
            </div>

            <div class="hero-image">
                <img
                    src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=900&auto=format&fit=crop&q=75"
                    alt="Modern shopping store"
                    loading="lazy">
            </div>
        </section>

        <section class="benefits">
            <div>📦 <span>Easy Shopping</span></div>
            <div>✨ <span>Quality Products</span></div>
            <div>🔒 <span>Simple Checkout</span></div>
        </section>

        <section class="products-section" id="products">
            <div class="section-heading">
                <div>
                    <span class="eyebrow">OUR COLLECTION</span>
                    <h2>Explore Products</h2>
                    <p>Find something you'll love.</p>
                </div>
            </div>

            <div class="filter-bar">
                <input
                    type="search"
                    id="searchInput"
                    placeholder="Search products..."
                    aria-label="Search products">

                <select id="categoryFilter" aria-label="Filter by category">
                    <option value="all">All Categories</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Fashion">Fashion</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Home">Home</option>
                </select>
            </div>

            <div id="productGrid" class="product-grid">
                <p class="message">Loading products...</p>
            </div>
        </section>

        <section class="about-section" id="about">
            <span class="eyebrow">ABOUT SHOPSPHERE</span>
            <h2>A simpler way to discover what you need.</h2>
            <p>
                ShopSphere is a demonstration e-commerce application
                designed to make product discovery and online shopping
                simple and convenient.
            </p>
        </section>
    `;

    loadProducts();

    document.getElementById("searchInput")
        ?.addEventListener("input", filterProducts);

    document.getElementById("categoryFilter")
        ?.addEventListener("change", filterProducts);

    if (route === "products") {
        document.getElementById("products")
            ?.scrollIntoView({ behavior: "smooth" });
    } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }
}

// Event delegation
document.addEventListener("click", event => {
    const addButton = event.target.closest("[data-add]");
    const increaseButton = event.target.closest("[data-increase]");
    const decreaseButton = event.target.closest("[data-decrease]");
    const removeButton = event.target.closest("[data-remove]");
    const logoutButton = event.target.closest("#logoutNav");

    if (logoutButton) {
        event.preventDefault();
        logout();
        return;
    }

    if (addButton) {
        addToCart(Number(addButton.dataset.add));
    }

    if (increaseButton) {
        changeQuantity(Number(increaseButton.dataset.increase), 1);
    }

    if (decreaseButton) {
        changeQuantity(Number(decreaseButton.dataset.decrease), -1);
    }

    if (removeButton) {
        removeFromCart(Number(removeButton.dataset.remove));
    }
});

// Start application
updateCartCount();
window.addEventListener("hashchange", handleRoute);

checkAuth().finally(() => {
    updateAuthNav();
    handleRoute();
});
