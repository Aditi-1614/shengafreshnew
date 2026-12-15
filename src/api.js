const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function normalizeEnquiry(row) {
  const qty = Number(row.quantity ?? row.quantity_kg ?? 500) || 500;
  const price =
    Number(row.quotedPricePerKg ?? row.quoted_price_kg ?? row.expected_price ?? 85) || 85;
  const total = Number(row.totalAmount ?? row.total_amount ?? qty * price) || qty * price;

  return {
    id:
      row.id ??
      row.enquiry_code ??
      `SF-${Math.floor(1000 + Math.random() * 9000)}`,
    enqNo: row.enqNo ?? row.enq_no ?? '',
    userId: row.userId ?? row.user_id ?? '',
    customerName: row.customerName ?? row.customer_name ?? 'Wholesale Buyer',
    customerEmail: row.customerEmail ?? row.customer_email ?? row.customer_phone ?? '',
    date: row.date ?? row.created_date ?? new Date().toISOString().split('T')[0],
    peanutType: row.peanutType ?? row.peanut_type ?? 'Dabu Variety',
    formType: row.formType ?? row.form_type ?? 'Ready-to-sell',
    quantity: qty,
    deliveryLocation:
      row.deliveryLocation ??
      row.delivery_location ??
      ([row.city, row.state].filter(Boolean).join(', ') || 'Hubballi, Karnataka'),
    pincode: String(row.pincode ?? ''),
    neededBy: row.neededBy ?? row.needed_by ?? '2026-12-18',
    status: row.status ?? 'Desk Review',
    quotedPricePerKg: price,
    negotiationStatus:
      row.negotiationStatus ?? row.negotiation_status ?? 'Pending Admin Assessment',
    adminNote:
      row.adminNote ??
      row.admin_note ??
      'Your enquiry is being evaluated by our desk. Quote will be updated shortly.',
    totalAmount: total,
    dispatchStatus: row.dispatchStatus ?? row.dispatch_status ?? 'Not Dispatched',
    vehicleNumber: row.vehicleNumber ?? row.vehicle_number ?? '',
    paymentStatus: row.paymentStatus ?? row.payment_status ?? 'Unpaid',
    paidAmount: Number(row.paidAmount ?? row.paid_amount ?? 0) || 0,
    paymentMode: row.paymentMode ?? row.payment_mode ?? '',
    paymentRef: row.paymentRef ?? row.payment_ref ?? ''
  };
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json();
}

export async function fetchBootstrapData() {
  const data = await request('/bootstrap');
  return {
    supportedStates: Array.isArray(data.supportedStates) ? data.supportedStates : null,
    validPincodes: Array.isArray(data.validPincodes) ? data.validPincodes : null,
    enquiries: Array.isArray(data.enquiries) ? data.enquiries.map(normalizeEnquiry) : null,
    purchaseOrders: Array.isArray(data.purchaseOrders) ? data.purchaseOrders : null
  };
}

export async function createEnquiryApi(payload) {
  const created = await request('/enquiries', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return normalizeEnquiry(created.enquiry || created);
}

export async function submitNegotiationApi(inquiryId, payload) {
  const updated = await request(`/enquiries/${encodeURIComponent(inquiryId)}/negotiate`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
  return normalizeEnquiry(updated.enquiry || updated);
}

export async function confirmOrderApi(inquiryId) {
  const updated = await request(`/enquiries/${encodeURIComponent(inquiryId)}/confirm`, {
    method: 'PATCH'
  });
  return normalizeEnquiry(updated.enquiry || updated);
}

export async function sendOtpApi(payload) {
  return request('/send-otp', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function loginUserApi(payload) {
  return request('/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function registerUserApi(payload) {
  return request('/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}