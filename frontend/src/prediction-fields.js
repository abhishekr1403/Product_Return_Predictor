const number = (id, label, unit, whole = false) => ({ id, label, unit, whole, numeric: true });

export const orderFields = [
  { id: 'product_category', label: 'Category' },
  { id: 'sub_category', label: 'Subcategory' },
  { id: 'brand', label: 'Brand' },
  number('price', 'Order price', '₹'),
  { id: 'fulfillment_type', label: 'Fulfillment' },
  { id: 'payment_method', label: 'Payment method' },
];

export const extraFields = [
  number('quantity', 'Quantity', 'units', true),
  number('discount_percent', 'Discount', '%'),
  number('product_rating', 'Product rating', '/ 5'),
  number('review_count', 'Review count', 'reviews', true),
  number('product_page_views', 'Page views', 'views', true),
  number('defect_rate', 'Defect rate', '0–1'),
  number('product_return_rate', 'Product return rate', '0–1'),
  number('category_return_rate', 'Category return rate', '0–1'),
  number('brand_return_rate', 'Brand return rate', '0–1'),
  number('seller_rating', 'Seller rating', '/ 5'),
  number('seller_return_rate', 'Seller return rate', '0–1'),
  number('shipping_distance_km', 'Shipping distance', 'km'),
];

export const orderFlags = [
  ['fragile_item', 'Fragile item'],
  ['warranty_available', 'Has a warranty'],
  ['wishlist_before_purchase', 'On the wishlist'],
];

export const exampleOrder = {
  product_category: 'Electronics',
  sub_category: 'Laptops',
  brand: 'Brand_21',
  price: '1581.93',
  fulfillment_type: 'Marketplace Fulfilled',
  payment_method: 'UPI',
  product_page_views: '12',
};

const fields = [...orderFields, ...extraFields];
const formatNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 8 });

export function rangeLabel(range) {
  return range.map(value => formatNumber.format(value)).join(' to ');
}

export function hasModelInputs(info) {
  return fields.filter(field => field.numeric).every(({ id }) => {
    const range = info?.input_ranges?.[id];
    return Array.isArray(range) && range.length === 2 && range.every(Number.isFinite) && range[0] <= range[1];
  }) && Object.values(info?.subcategories ?? {}).some(values => Array.isArray(values) && values.length > 0);
}

export function validateField(field, values, modelInfo) {
  const value = values[field.id];
  if (value === undefined || String(value).trim() === '') {
    if (!orderFields.includes(field)) return '';
    return field.numeric ? 'Enter an order price.' : `Select ${field.label.toLowerCase()}.`;
  }
  if (field.id === 'sub_category' && !modelInfo.subcategories[values.product_category]?.includes(value)) {
    return 'Choose a subcategory for the selected category.';
  }
  if (!field.numeric) return '';
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 'Enter a number.';
  if (field.whole && !Number.isInteger(parsed)) return 'Enter a whole number.';
  const range = modelInfo.input_ranges[field.id];
  return parsed < range[0] || parsed > range[1] ? `Enter a value from ${rangeLabel(range)}.` : '';
}

export function prepareOrder(values, modelInfo) {
  const errors = {};
  const payload = {};
  for (const field of fields) {
    const error = validateField(field, values, modelInfo);
    if (error) errors[field.id] = error;
    else if (values[field.id] !== undefined && String(values[field.id]).trim() !== '') {
      payload[field.id] = field.numeric ? Number(values[field.id]) : values[field.id];
    }
  }
  for (const [id] of orderFlags) payload[id] = Boolean(values[id]);
  return { errors, payload };
}
