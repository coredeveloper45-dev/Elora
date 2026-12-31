
require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");

const app = express();

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from .env");
}

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    allowPublicKeyRetrieval: true
});

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
};

function createToken(user) {
    return jwt.sign(
        {
            id: user.id,
            fullName: user.full_name,
            email: user.email
        },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
    );
}

// Authentication middleware
function authenticate(req, res, next) {
    const token = req.cookies.shopsphere_token;

    if (!token) {
        return res.status(401).json({
            message: "Please log in to continue."
        });
    }

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (error) {
        res.clearCookie("shopsphere_token", cookieOptions);

        return res.status(401).json({
            message: "Your session has expired. Please log in again."
        });
    }
}

// Database health check
app.get("/api/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");

        res.json({
            status: "success",
            message: "Elora API and database are running."
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Database connection failed."
        });
    }
});

// Register customer
app.post("/api/auth/register", async (req, res) => {
    try {
        const { fullName, email, password } = req.body;

        if (
            typeof fullName !== "string" ||
            !fullName.trim() ||
            typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof password !== "string" ||
            password.length < 8
        ) {
            return res.status(400).json({
                message: "Enter a valid name and email. Password must contain at least 8 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const [existingUsers] = await pool.query(
            "SELECT id FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const [result] = await pool.query(
            `INSERT INTO users (full_name, email, password)
             VALUES (?, ?, ?)`,
            [fullName.trim(), normalizedEmail, hashedPassword]
        );

        const user = {
            id: result.insertId,
            full_name: fullName.trim(),
            email: normalizedEmail
        };

        const token = createToken(user);

        res.cookie("shopsphere_token", token, cookieOptions);

        res.status(201).json({
            message: "Account created successfully!",
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email
            }
        });
    } catch (error) {
        console.error(error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }

        res.status(500).json({
            message: "Unable to create your account."
        });
    }
});

// Customer login
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Please enter your email and password."
            });
        }

        const [users] = await pool.query(
            "SELECT * FROM users WHERE email = ?",
            [email.trim().toLowerCase()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const user = users[0];
        const passwordMatches = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = createToken(user);

        res.cookie("shopsphere_token", token, cookieOptions);

        res.json({
            message: "Login successful!",
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email
            }
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to log in."
        });
    }
});

// Check logged-in customer
app.get("/api/auth/me", authenticate, (req, res) => {
    res.json({
        user: {
            id: req.user.id,
            fullName: req.user.fullName,
            email: req.user.email
        }
    });
});

// Customer logout
app.post("/api/auth/logout", (req, res) => {
    res.clearCookie("shopsphere_token", cookieOptions);

    res.json({
        message: "Logged out successfully."
    });
});

// Get all products
app.get("/api/products", async (req, res) => {
    try {
        const [products] = await pool.query(
            "SELECT * FROM products ORDER BY id DESC"
        );

        res.json(products);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to load products."
        });
    }
});

// Get one product
app.get("/api/products/:id", async (req, res) => {
    try {
        const productId = Number(req.params.id);

        if (!Number.isInteger(productId) || productId < 1) {
            return res.status(400).json({
                message: "Invalid product ID."
            });
        }

        const [products] = await pool.query(
            "SELECT * FROM products WHERE id = ?",
            [productId]
        );

        if (products.length === 0) {
            return res.status(404).json({
                message: "Product not found."
            });
        }

        res.json(products[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to load product."
        });
    }
});

// Place order - login required
app.post("/api/orders", authenticate, async (req, res) => {
    const { address, items } = req.body;

    if (
        typeof address !== "string" ||
        !address.trim() ||
        !Array.isArray(items) ||
        items.length === 0
    ) {
        return res.status(400).json({
            message: "Please provide a delivery address and order items."
        });
    }

    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        let total = 0;
        const checkedItems = [];

        for (const item of items) {
            const productId = Number(item.productId);
            const quantity = Number(item.quantity);

            if (
                !Number.isInteger(productId) ||
                productId < 1 ||
                !Number.isInteger(quantity) ||
                quantity < 1 ||
                quantity > 50
            ) {
                throw new Error("Invalid order item.");
            }

            const [products] = await connection.query(
                `SELECT id, price, stock
                 FROM products
                 WHERE id = ?
                 FOR UPDATE`,
                [productId]
            );

            if (products.length === 0) {
                throw new Error("A selected product is unavailable.");
            }

            const product = products[0];

            if (product.stock < quantity) {
                throw new Error("Insufficient stock for a selected product.");
            }

            const price = Number(product.price);
            total += price * quantity;

            checkedItems.push({
                productId,
                quantity,
                price
            });
        }

        const [orderResult] = await connection.query(
            `INSERT INTO orders
             (user_id, customer_name, email, address, total)
             VALUES (?, ?, ?, ?, ?)`,
            [
                req.user.id,
                req.user.fullName,
                req.user.email,
                address.trim(),
                total
            ]
        );

        const orderId = orderResult.insertId;

        for (const item of checkedItems) {
            await connection.query(
                `INSERT INTO order_items
                 (order_id, product_id, quantity, price)
                 VALUES (?, ?, ?, ?)`,
                [orderId, item.productId, item.quantity, item.price]
            );

            await connection.query(
                "UPDATE products SET stock = stock - ? WHERE id = ?",
                [item.quantity, item.productId]
            );
        }

        await connection.commit();

        res.status(201).json({
            message: "Your order has been placed successfully!",
            orderId,
            total
        });
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error(error);

        res.status(400).json({
            message: error.message || "Unable to place your order."
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
});

// Get only the logged-in customer's orders
app.get("/api/orders", authenticate, async (req, res) => {
    try {
        const [orders] = await pool.query(
            `SELECT
                o.id AS orderId,
                o.customer_name AS customerName,
                o.email,
                o.address,
                o.total,
                o.status,
                o.created_at AS createdAt,
                oi.product_id AS productId,
                p.name AS productName,
                p.image AS productImage,
                oi.quantity,
                oi.price
             FROM orders o
             LEFT JOIN order_items oi ON o.id = oi.order_id
             LEFT JOIN products p ON oi.product_id = p.id
             WHERE o.user_id = ?
             ORDER BY o.id DESC`,
            [req.user.id]
        );

        const orderMap = {};

        orders.forEach(row => {
            if (!orderMap[row.orderId]) {
                orderMap[row.orderId] = {
                    orderId: row.orderId,
                    customerName: row.customerName,
                    email: row.email,
                    address: row.address,
                    total: Number(row.total),
                    status: row.status,
                    createdAt: row.createdAt,
                    items: []
                };
            }

            if (row.productId !== null) {
                orderMap[row.orderId].items.push({
                    productId: row.productId,
                    productName: row.productName,
                    productImage: row.productImage,
                    quantity: row.quantity,
                    price: Number(row.price)
                });
            }
        });

        res.json(Object.values(orderMap));
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to load order history."
        });
    }
});

// Frontend entry point
app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Elora server running on port ${PORT}`);
});
