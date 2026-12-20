# PixelMart – Backend

PixelMart is a digital product marketplace where users can explore, purchase, and manage digital products. This repository contains the backend application built with Node.js, Express.js, TypeScript, and MongoDB.

## Technologies Used

- Node.js
- Express.js
- TypeScript
- MongoDB
- Mongoose
- Stripe
- JWT Authentication
- REST API

## Core Features

- User authentication and authorization
- Role-based access control for Admin, Seller, and Buyer
- Product management
- Product search and filtering
- Seller application management
- Order management
- Stripe payment integration
- Product review data management
- Wishlist management
- Coupon management
- User notification management
- User profile management

## Project Structure

```text
server/
├── src/
│   ├── config/
│   ├── middlewares/
│   ├── models/
│   ├── modules/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── products/
│   │   ├── profile/
│   │   ├── reviews/
│   │   ├── sellerApplications/
│   │   └── users/
│   ├── app.ts
│   └── server.ts
├── .gitignore
├── package.json
├── package-lock.json
└── tsconfig.json
```

## Installation

Clone the repository:

```bash
git clone YOUR_SERVER_REPOSITORY_URL
```

Navigate to the project directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

## Environment Variables

Create a `.env` file in the project root and configure the required environment variables.

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
FRONTEND_URL=your_frontend_url
AI_API_KEY=your_ai_api_key
```

Use the exact variable names expected by your application. Add any other required environment variables used by your source code.

**Important:** Never commit your `.env` file or expose secret keys publicly.

## Run Locally

Start the development server:

```bash
npm run dev
```

Build the project:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

Check `package.json` for the exact scripts configured in this project.

## API

The backend provides REST API functionality for authentication, products, users, seller applications, orders, payments, profiles, and other marketplace features.

API endpoint details should be documented as the routes are finalized.

## Security

- Environment-based configuration
- Authentication middleware
- Role-based authorization
- Protected backend resources
- Server-side access control

## Deployment

The backend can be deployed to a Node.js hosting platform such as Vercel.

Configure all required production environment variables and update the frontend origin and database connection settings before deployment.

## Author

**PixelMart Development Team**

## License

This project was developed for educational purposes as part of an academic assignment.