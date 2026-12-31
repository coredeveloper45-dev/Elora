CREATE DATABASE IF NOT EXISTS shopsphere_db;

USE shopsphere_db;

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    image VARCHAR(500),
    rating DECIMAL(2,1) DEFAULT 4.5,
    stock INT DEFAULT 20,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(50) DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

INSERT INTO products
(name, category, description, price, image, rating, stock)
VALUES
(
 'Wireless Headphones',
 'Electronics',
 'Enjoy clear sound and comfortable listening with these wireless headphones.',
 2499,
 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=75',
 4.7,
 25
),
(
 'Smart Watch',
 'Electronics',
 'A stylish smartwatch with useful everyday features and activity tracking.',
 3299,
 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=75',
 4.5,
 18
),
(
 'Running Shoes',
 'Fashion',
 'Comfortable everyday shoes suitable for walking and running.',
 1999,
 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=75',
 4.6,
 30
),
(
 'Backpack',
 'Accessories',
 'A practical backpack with spacious compartments for everyday use.',
 1499,
 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=75',
 4.4,
 22
),
(
 'Sunglasses',
 'Fashion',
 'Modern sunglasses designed for everyday styling.',
 899,
 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=600&auto=format&fit=crop&q=75',
 4.3,
 40
),
(
 'Desk Lamp',
 'Home',
 'A simple modern desk lamp for your study or workspace.',
 1199,
 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&auto=format&fit=crop&q=75',
 4.5,
 15
),
(
 'Camera',
 'Electronics',
 'Capture everyday moments with this compact digital camera.',
 8999,
 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&auto=format&fit=crop&q=75',
 4.8,
 10
),
(
 'Water Bottle',
 'Accessories',
 'Reusable water bottle for daily use at work, college or outdoors.',
 499,
 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&auto=format&fit=crop&q=75',
 4.2,
 50
);