// Enum options sourced from backend schemas.py

export const PRODUCT_CATEGORIES = [
  'Beauty', 'Books', 'Electronics', 'Fashion', 'Home', 'Sports', 'Toys',
];

export const SUB_CATEGORIES = [
  'Academic', 'Accessories', 'Action Figures', 'Audio', 'Decor', 'Educational',
  'Fiction', 'Fitness', 'Footwear', 'Furniture', 'Haircare', 'Kids', 'Kitchen',
  'Laptops', 'Makeup', 'Men', 'Mobiles', 'Non-Fiction', 'Outdoor', 'Outdoor Play',
  'Skincare', 'Team Sports', 'Women',
];

export const BRANDS = Array.from({ length: 30 }, (_, i) => `Brand_${i + 1}`);

export const FULFILLMENT_TYPES = ['Marketplace Fulfilled', 'Seller Fulfilled'];

export const PAYMENT_METHODS = ['COD', 'Credit Card', 'Debit Card', 'UPI', 'Wallet'];

// Map risk level to UI configuration
export const RISK_CONFIG = {
  Low: {
    icon: '🛡️',
    colorClass: 'low',
    headline: 'Low Risk',
    description: 'The estimated return probability is below 30%.',
  },
  Medium: {
    icon: '⚠️',
    colorClass: 'medium',
    headline: 'Medium Risk',
    description: 'The estimated return probability is between 30% and 60%.',
  },
  High: {
    icon: '🔴',
    colorClass: 'high',
    headline: 'High Risk',
    description: 'The estimated return probability is 60% or higher.',
  },
};
