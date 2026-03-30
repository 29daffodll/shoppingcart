#!/bin/bash

# Quick Start Guide for Stripe Payment Setup

echo "🚀 Setting up Stripe Payment Gateway..."
echo ""

# Check if .env file exists
if [ ! -f .env ]; then
    echo "❌ .env file not found!"
    echo "Please create .env file with your Stripe keys"
    exit 1
fi

# Check if Stripe keys are set
if grep -q "STRIPE_SECRET_KEY=sk_test_" .env; then
    echo "✅ Stripe Secret Key found in .env"
else
    echo "⚠️  Warning: STRIPE_SECRET_KEY not properly set"
    echo "Get your secret key from: https://dashboard.stripe.com/apikeys"
fi

echo ""
echo "📦 Installing dependencies..."
npm install

echo ""
echo "🎉 Setup complete!"
echo ""
echo "To start the application:"
echo "  npm run dev-all          (run frontend + backend)"
echo "  npm run dev              (frontend only)"
echo "  npm run server           (backend only)"
echo ""
echo "Frontend will be available at: http://localhost:5173"
echo "Backend API will be at: http://localhost:3001"
echo ""
echo "Test card: 4242 4242 4242 4242"
echo "More test cards: https://stripe.com/docs/testing"
