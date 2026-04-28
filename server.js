require('dotenv').config();

const express = require('express');
const mysql = require('mysql2');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();

// ======================================================
// MIDDLEWARE
// ======================================================

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// ======================================================
// SSL CERTIFICATE
// ======================================================

const caPath = path.join(__dirname, 'ca.pem');

if (!fs.existsSync(caPath)) {
    console.error("ERROR: ca.pem not found!");
    process.exit(1);
}

// ======================================================
// DATABASE CONNECTION
// ======================================================

const db = mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,

    ssl: {
        rejectUnauthorized: true,
        ca: fs.readFileSync(caPath)
    },

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// ======================================================
// TEST DATABASE CONNECTION
// ======================================================

db.getConnection((err, connection) => {

    if (err) {
        console.error("Aiven Connection Failed:", err.message);
        return;
    }

    console.log("Connected to Aiven Cloud MySQL Database!");

    connection.release();

});

// ======================================================
// REGISTER API
// ======================================================

app.post('/api/register', (req, res) => {

    const {
        fullname,
        email,
        password,
        phone,
        address
    } = req.body;

    const sql = `
        INSERT INTO users
        (
            fullname,
            email,
            password,
            phone,
            address,
            role
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            fullname,
            email,
            password,
            phone,
            address,
            'customer'
        ],
        (err, result) => {

            if (err) {

                console.error(err);

                return res.status(500).json({
                    success: false,
                    message: "Registration failed"
                });

            }

            res.json({
                success: true,
                message: "Registration successful"
            });

        }
    );

});

// ======================================================
// LOGIN API
// ======================================================

app.post('/api/login', (req, res) => {

    const {
        email,
        password,
        role
    } = req.body;

    const sql = `
        SELECT
            id,
            fullname,
            email,
            role

        FROM users

        WHERE email = ?
        AND password = ?
        AND role = ?
    `;

    db.query(
        sql,
        [email, password, role],
        (err, results) => {

            if (err) {

                return res.status(500).json({
                    success: false,
                    message: "Database error"
                });

            }

            if (results.length > 0) {

                res.json({
                    success: true,
                    user: results[0]
                });

            } else {

                res.status(401).json({
                    success: false,
                    message: "Invalid credentials"
                });

            }

        }
    );

});

// ======================================================
// GET USERS
// ======================================================

app.get('/api/admin/users', (req, res) => {

    db.query(
        `
        SELECT
            id,
            fullname,
            email,
            address,
            phone,
            role

        FROM users
        `,
        (err, results) => {

            if (err) {
                return res.status(500).json(err);
            }

            res.json(results);

        }
    );

});

// ======================================================
// GET INVENTORY
// ======================================================

app.get('/api/admin/inventory', (req, res) => {

    db.query(
        `
        SELECT
            id,
            item_name,
            stock_quantity,
            price

        FROM inventory
        `,
        (err, results) => {

            if (err) {

                console.error(err);

                return res.status(500).json({
                    success: false,
                    message: "Failed to load inventory"
                });

            }

            res.json(results);

        }
    );

});

// ======================================================
// ADD INVENTORY ITEM
// ======================================================

app.post('/api/admin/inventory', (req, res) => {

    const {
        item_name,
        stock_quantity,
        price
    } = req.body;

    const sql = `
        INSERT INTO inventory
        (
            item_name,
            stock_quantity,
            price
        )
        VALUES (?, ?, ?)
    `;

    db.query(
        sql,
        [
            item_name,
            stock_quantity,
            price
        ],
        (err, result) => {

            if (err) {

                console.error(err);

                return res.status(500).json({
                    success: false,
                    message: "Failed to add product"
                });

            }

            res.json({
                success: true,
                message: "Product added successfully"
            });

        }
    );

});

// ======================================================
// UPDATE INVENTORY
// ======================================================

app.put('/api/admin/inventory/:id', (req, res) => {

    const productId = req.params.id;

    const {
        item_name,
        stock_quantity,
        price
    } = req.body;

    const sql = `
        UPDATE inventory

        SET
            item_name = ?,
            stock_quantity = ?,
            price = ?

        WHERE id = ?
    `;

    db.query(
        sql,
        [
            item_name,
            stock_quantity,
            price,
            productId
        ],
        (err, result) => {

            if (err) {

                console.error(err);

                return res.status(500).json({
                    success: false,
                    message: "Update failed"
                });

            }

            res.json({
                success: true,
                message: "Inventory updated"
            });

        }
    );

});

// ======================================================
// DELETE INVENTORY
// ======================================================

app.delete('/api/admin/inventory/:id', (req, res) => {

    const productId = req.params.id;

    db.query(
        `
        DELETE FROM inventory
        WHERE id = ?
        `,
        [productId],
        (err, result) => {

            if (err) {

                console.error(err);

                return res.status(500).json({
                    success: false,
                    message: "Delete failed"
                });

            }

            res.json({
                success: true,
                message: "Product deleted"
            });

        }
    );

});

// ======================================================
// GET ALL ORDERS
// ======================================================

app.get('/api/orders', (req, res) => {

    const sql = `
        SELECT * FROM orders
        ORDER BY id DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {

            return res.status(500).json({
                success: false,
                message: 'Failed to fetch orders'
            });

        }

        res.json(results);

    });

});

// ======================================================
// UPDATE ORDER STATUS
// ======================================================

app.put('/api/orders/:id', (req, res) => {

    const orderId = req.params.id;

    const sql = `
        UPDATE orders
        SET status = 'Delivered'
        WHERE id = ?
    `;

    db.query(sql, [orderId], (err, result) => {

        if (err) {

            return res.status(500).json({
                success: false,
                message: 'Failed to update order'
            });

        }

        res.json({
            success: true,
            message: 'Order marked as delivered'
        });

    });

});

// ======================================================
// CUSTOMER ORDER API
// ======================================================

app.post('/api/orders', (req, res) => {

    const {
        customer_name,
        item_id,
        quantity
    } = req.body;

    db.query(
        `
        SELECT *
        FROM inventory
        WHERE id = ?
        `,
        [item_id],
        (err, results) => {

            if (err) {

                return res.status(500).json({
                    success: false,
                    message: "Database error"
                });

            }

            if (results.length === 0) {

                return res.status(404).json({
                    success: false,
                    message: "Product not found"
                });

            }

            const product = results[0];

            if (product.stock_quantity < quantity) {

                return res.status(400).json({
                    success: false,
                    message: "Insufficient stock"
                });

            }

            const totalPrice =
                product.price * quantity;

            db.query(
                `
                INSERT INTO orders
                (
                    customer_name,
                    item_id,
                    quantity,
                    total_price,
                    status
                )

                VALUES (?, ?, ?, ?, ?)
                `,
                [
                    customer_name,
                    item_id,
                    quantity,
                    totalPrice,
                    'Pending'
                ],
                (err, orderResult) => {

                    if (err) {

                        return res.status(500).json({
                            success: false,
                            message: "Order failed"
                        });

                    }

                    const newStock =
                        product.stock_quantity - quantity;

                    db.query(
                        `
                        UPDATE inventory
                        SET stock_quantity = ?
                        WHERE id = ?
                        `,
                        [newStock, item_id],
                        (err) => {

                            if (err) {

                                return res.status(500).json({
                                    success: false,
                                    message: "Stock update failed"
                                });

                            }

                            res.json({
                                success: true,
                                message: "Order placed successfully",
                                remaining_stock: newStock
                            });

                        }
                    );

                }
            );

        }
    );

});

// ======================================================
// HOME PAGE
// ======================================================

app.get('/', (req, res) => {

    res.sendFile(
        path.join(__dirname, 'index.html')
    );

});

// ======================================================
// SERVER
// ======================================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

    console.log(
        `Server running on http://localhost:${PORT}`
    );

});