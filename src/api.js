const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export async function fetchBootstrapData() {
  const res = await fetch(`${API_BASE}/api/bootstrap`);
  if (!res.ok) throw new Error('Failed to load initial data from backend');
  return res.json();
}

export async function createEnquiry(payload) {
  const res = await fetch(`${API_BASE}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create enquiry');
  return data;
}

export async function updateEnquiry(enquiryId, updates) {
  const res = await fetch(`${API_BASE}/api/enquiries/${encodeURIComponent(enquiryId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update enquiry');
  return data;
}

export async function updateVarietyStock(variety, inStockKg) {
  const res = await fetch(`${API_BASE}/api/stock/${encodeURIComponent(variety)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ in_stock_kg: inStockKg })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update stock');
  return data;
}

export async function upsertPincode(pincodeData) {
  const res = await fetch(`${API_BASE}/api/pincodes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pincodeData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save pincode');
  return data;
}