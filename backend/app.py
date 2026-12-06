from flask import Flask, jsonify, request
from flask_cors import CORS
from db import get_db_connection
import mysql.connector

app = Flask(__name__)
CORS(app)


# Home route
@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to ShopSphere E-commerce API",
        "status": "Backend is running"
    })


# Health check API
@app.route("/api/health")
def health():
    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()

        return jsonify({
            "status": "healthy",
            "application": "ShopSphere Backend",
            "database": "Connected"
        }), 200

    except mysql.connector.Error:
        return jsonify({
            "status": "unhealthy",
            "application": "ShopSphere Backend",
            "database": "Disconnected"
        }), 503

    finally:
        if cursor:
            cursor.close()
        if conn and conn.is_connected():
            conn.close()


# Products API
@app.route("/api/products")
def products():
    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, name, description, price,
                   category, image_url, stock
            FROM products
        """)

        product_list = cursor.fetchall()

        for product in product_list:
            product["price"] = float(product["price"])

        return jsonify(product_list), 200

    except mysql.connector.Error as error:
        return jsonify({
            "error": "Unable to fetch products",
            "details": str(error)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if conn and conn.is_connected():
            conn.close()


# ADD TO CART API
@app.route("/api/cart", methods=["POST"])
def add_to_cart():
    data = request.get_json(silent=True) or {}

    user_id = data.get("user_id", 1)
    product_id = data.get("product_id")
    quantity = data.get("quantity", 1)

    if (
        not isinstance(product_id, int) or isinstance(product_id, bool)
        or not isinstance(user_id, int) or isinstance(user_id, bool)
        or not isinstance(quantity, int) or isinstance(quantity, bool)
        or product_id < 1 or user_id < 1 or quantity < 1
    ):
        return jsonify({"error": "Invalid product, user or quantity"}), 400

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT id, stock FROM products WHERE id = %s",
            (product_id,)
        )
        product = cursor.fetchone()

        if not product:
            return jsonify({"error": "Product not found"}), 404

        cursor.execute(
            "SELECT quantity FROM cart WHERE user_id = %s AND product_id = %s",
            (user_id, product_id)
        )
        existing = cursor.fetchone()

        new_quantity = quantity
        if existing:
            new_quantity += existing["quantity"]

        if new_quantity > product["stock"]:
            return jsonify({"error": "Insufficient stock"}), 400

        cursor.execute("""
            INSERT INTO cart (user_id, product_id, quantity)
            VALUES (%s, %s, %s)
            ON DUPLICATE KEY UPDATE quantity = %s
        """, (user_id, product_id, new_quantity, new_quantity))

        conn.commit()

        return jsonify({
            "message": "Product added to cart successfully",
            "product_id": product_id,
            "quantity": new_quantity
        }), 201

    except mysql.connector.Error as error:
        if conn:
            conn.rollback()
        return jsonify({"error": str(error)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn and conn.is_connected():
            conn.close()


# UPDATE CART QUANTITY API
@app.route("/api/cart/<int:cart_id>", methods=["PUT"])
def update_cart(cart_id):
    user_id = request.args.get("user_id", type=int)
    data = request.get_json(silent=True) or {}
    quantity = data.get("quantity")

    if not user_id or user_id < 1:
        return jsonify({"error": "Valid user_id is required"}), 400

    if (
        not isinstance(quantity, int)
        or isinstance(quantity, bool)
        or quantity < 1
    ):
        return jsonify({
            "error": "Quantity must be a positive integer"
        }), 400

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT c.id, p.stock
            FROM cart c
            JOIN products p ON c.product_id = p.id
            WHERE c.id = %s AND c.user_id = %s
        """, (cart_id, user_id))

        cart_item = cursor.fetchone()

        if not cart_item:
            return jsonify({"error": "Cart item not found"}), 404

        if quantity > cart_item["stock"]:
            return jsonify({"error": "Insufficient stock"}), 400

        cursor.execute("""
            UPDATE cart
            SET quantity = %s
            WHERE id = %s AND user_id = %s
        """, (quantity, cart_id, user_id))

        conn.commit()

        return jsonify({
            "message": "Cart quantity updated successfully",
            "cart_id": cart_id,
            "user_id": user_id,
            "quantity": quantity
        }), 200

    except mysql.connector.Error as error:
        if conn:
            conn.rollback()
        return jsonify({"error": str(error)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn and conn.is_connected():
            conn.close()

# REMOVE PRODUCT FROM CART API
@app.route("/api/cart/<int:cart_id>", methods=["DELETE"])
def remove_from_cart(cart_id):
    user_id = request.args.get("user_id", type=int)

    if not user_id or user_id < 1:
        return jsonify({
            "error": "Valid user_id is required"
        }), 400

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("""
            DELETE FROM cart
            WHERE id = %s AND user_id = %s
        """, (cart_id, user_id))

        if cursor.rowcount == 0:
            return jsonify({
                "error": "Cart item not found"
            }), 404

        conn.commit()

        return jsonify({
            "message": "Product removed from cart successfully",
            "cart_id": cart_id,
            "user_id": user_id
        }), 200

    except mysql.connector.Error as error:
        if conn:
            conn.rollback()

        return jsonify({"error": str(error)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn and conn.is_connected():
            conn.close()

# VIEW CART API
@app.route("/api/cart/<int:user_id>", methods=["GET"])
def view_cart(user_id):
    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                c.id AS cart_id,
                p.id AS product_id,
                p.name,
                p.price,
                c.quantity,
                (p.price * c.quantity) AS subtotal
            FROM cart c
            JOIN products p ON c.product_id = p.id
            WHERE c.user_id = %s
        """, (user_id,))

        items = cursor.fetchall()

        for item in items:
            item["price"] = float(item["price"])
            item["subtotal"] = float(item["subtotal"])

        total = sum(item["subtotal"] for item in items)

        return jsonify({
            "items": items,
            "total": total
        }), 200

    except mysql.connector.Error as error:
        return jsonify({"error": str(error)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn and conn.is_connected():
            conn.close()


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )
