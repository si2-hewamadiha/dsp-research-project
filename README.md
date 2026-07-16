# MartHub E-Commerce Platform

MartHub is a full-stack e-commerce application with a React customer/admin frontend, an Express and PostgreSQL backend API, and a Flask machine learning service for category-wise demand and revenue forecasting.

## Project Structure

```text
PROJECT/
+-- Handy-e-commerce-Client/      # React + Vite frontend
+-- Handy-e-commerce-Server/      # Node.js + Express + PostgreSQL API
+-- Handy-e-commerce-ML-Model/    # Flask ML forecast service and notebooks
+-- README.md                     # Full project setup guide
```

## Main Features

- Customer registration, login, profile, cart, checkout, and order history
- Product browsing by model-aligned categories
- Admin dashboard for products, customer orders, admin personal orders, and predictions
- Order status management: pending, processing, shipped, delivered, cancelled
- Category-wise sales/demand forecast with bar-chart UI
- Stock-priority insights from predicted category demand
- Frontend-only payment UI before order placement

## Technology Stack

### Frontend

- React 18
- Vite
- React Router
- Axios
- Lucide React icons
- React Hot Toast

### Backend

- Node.js
- Express.js
- PostgreSQL
- JWT authentication
- bcrypt password hashing
- express-validator

### Machine Learning Service

- Python
- Flask
- pandas
- scikit-learn
- joblib
- openpyxl
- Jupyter Notebook

## Services and Ports

| Service | Folder | Default Port | Purpose |
|---|---|---:|---|
| Frontend | `Handy-e-commerce-Client` | `3000` | React web app |
| Backend API | `Handy-e-commerce-Server` | `5000` | Auth, products, cart, orders |
| ML API | `Handy-e-commerce-ML-Model` | `5000` in `app.py` | Category forecast API |

Important: the backend and ML service both currently default to port `5000`. When running both at the same time, move one service to another port and update the matching frontend API configuration.

## Prerequisites

- Node.js 18 or newer
- npm
- Python 3.10 or newer
- PostgreSQL
- pip

## Backend Setup

Open a terminal in:

```bash
cd Handy-e-commerce-Server
```

Install dependencies:

```bash
npm install
```

Create `.env`:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ecommerce
DB_USER=postgres
DB_PASSWORD=your_database_password
JWT_SECRET=replace_with_a_secure_secret
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

Create and initialize the database:

```bash
npm run db:create
npm run db:init
npm run db:seed
```

Start the backend:

```bash
npm run dev
```

Backend health check:

```text
http://localhost:5000/api/health
```

## Frontend Setup

Open a terminal in:

```bash
cd Handy-e-commerce-Client
```

Install dependencies:

```bash
npm install
```

Optional `.env` for prediction currency conversion:

```env
VITE_TRY_TO_USD_RATE=0.021
```

Start the frontend:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

The Vite development server proxies `/api` requests to the backend at `http://localhost:5000`.

## ML Forecast Service Setup

Open a terminal in:

```bash
cd Handy-e-commerce-ML-Model
```

Create and activate a virtual environment:

```bash
python -m venv .venv
.venv\Scripts\activate
```

Install Python dependencies:

```bash
pip install -r requirements.txt
```

Train the category forecast model if needed:

```bash
python train_model_for_categroy.py
```

This creates or updates:

```text
category_forecast_model.pkl
category_forecast_model_results.csv
category_forecast_output.csv
```

Start the Flask service:

```bash
python app.py
```

ML endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/forecast/categories` | Predict category-wise future quantity and revenue |
| `GET` | `/api/forecast/info` | Return model features, categories, and metrics |

Example forecast request:

```json
{
  "start_date": "2026-07-16",
  "days": 30
}
```

## Running the Full Project

Recommended startup order:

1. Start PostgreSQL.
2. Start backend API in `Handy-e-commerce-Server`.
3. Start ML forecast service in `Handy-e-commerce-ML-Model`.
4. Start frontend in `Handy-e-commerce-Client`.
5. Open `http://localhost:3000`.

If backend and ML service conflict on port `5000`, use a separate port for one service and update the frontend configuration accordingly.

## Important Business Logic Notes

### Category Forecast Prediction

The ML service is focused on category-wise demand and revenue forecasting. This is more useful for business planning than predicting invoice revenue from known quantity and price.

The forecast supports:

- Expected sales quantity by category
- Expected revenue by category
- Total forecasted demand and revenue
- Stock priority: High, Medium, Low

### Prediction Currency Display

The dataset revenue is treated as Turkish Lira/TL in the model output. The frontend converts forecast revenue before display using:

```js
VITE_TRY_TO_USD_RATE
```

If no environment value is provided, the frontend uses the fallback rate in `Admin.jsx`.

### Product Categories

The application is aligned with the model-training category structure:

- Books
- Clothing
- Cosmetics
- Food & Beverage
- Shoes
- Souvenir
- Technology
- Toys
- Handicraft

## API Overview

### Auth

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Register user |
| `POST` | `/api/auth/login` | Login user |
| `GET` | `/api/auth/profile` | Get current user profile |
| `PUT` | `/api/auth/profile` | Update profile |
| `PUT` | `/api/auth/password` | Change password |

### Products and Categories

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/products` | List products |
| `GET` | `/api/products/:id` | Get product details |
| `POST` | `/api/products` | Create product, admin only |
| `PUT` | `/api/products/:id` | Update product, admin only |
| `DELETE` | `/api/products/:id` | Delete product, admin only |
| `GET` | `/api/categories` | List categories |

### Cart

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/cart` | Get current cart |
| `POST` | `/api/cart` | Add item to cart |
| `PUT` | `/api/cart/:productId` | Update cart quantity |
| `DELETE` | `/api/cart/:productId` | Remove item |
| `DELETE` | `/api/cart` | Clear cart |

### Orders

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/orders` | Place order |
| `GET` | `/api/orders` | Get orders |
| `GET` | `/api/orders?scope=mine` | Get current user orders |
| `GET` | `/api/orders/:id` | Get order details |
| `PUT` | `/api/orders/:id/status` | Update order status, admin only |

## Admin Workflow

Admin users can:

- Add, edit, and delete products
- View all customer orders
- View their own shopper orders separately
- Update order status
- Run category forecast predictions

## Customer Workflow

Customers can:

- Register and login
- Browse products
- Filter by category
- Add products to cart
- Enter shipping details
- Complete checkout through the payment UI
- View their own orders and order status

## Build Commands

Frontend production build:

```bash
cd Handy-e-commerce-Client
npm run build
```

Backend syntax check example:

```bash
cd Handy-e-commerce-Server
node --check src/server.js
```

## Troubleshooting

### Database connection fails

- Confirm PostgreSQL is running.
- Confirm `.env` values match your local database.
- Run `npm run db:init` before seeding.

### Seed fails or categories are missing

Run:

```bash
cd Handy-e-commerce-Server
npm run db:seed
```

### Frontend cannot call backend

- Confirm backend is running.
- Confirm Vite proxy target in `Handy-e-commerce-Client/vite.config.js`.
- Default backend target is `http://localhost:5000`.

### Prediction section fails

- Confirm the Flask service is running.
- Confirm `category_forecast_model.pkl` exists.
- If missing, run:

```bash
cd Handy-e-commerce-ML-Model
python train_model_for_categroy.py
```

### Order images do not show

- Restart backend after API/model changes.
- Confirm product records have `image_url` values.
- The frontend shows a fallback product initial if an external image URL fails.

## Notes for Submission

This project contains three coordinated services:

- React frontend for customer and admin workflows
- Express backend for application data and authentication
- Flask ML service for category-wise business forecasting

The prediction feature is designed for business value through demand forecasting and stock planning rather than calculating revenue from known price and quantity.
