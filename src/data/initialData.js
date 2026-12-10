export const INITIAL_SUPPORTED_STATES = [
  'Karnataka',
  'Goa',
  'Maharashtra',
  'Telangana',
  'Andhra Pradesh',
  'Tamil Nadu',
  'Kerala'
];

export const INITIAL_VALID_PINCODES = [
  { pincode: '580001', city: 'Hubballi', state: 'Karnataka', transitHours: '24–36 hrs' },
  { pincode: '580020', city: 'Hubballi', state: 'Karnataka', transitHours: '24–36 hrs' },
  { pincode: '580031', city: 'Hubballi', state: 'Karnataka', transitHours: '24–36 hrs' },
  { pincode: '586101', city: 'Vijayapur', state: 'Karnataka', transitHours: '12–24 hrs' },
  { pincode: '560001', city: 'Bengaluru', state: 'Karnataka', transitHours: '36–48 hrs' },
  { pincode: '560002', city: 'Bengaluru', state: 'Karnataka', transitHours: '36–48 hrs' },
  { pincode: '400001', city: 'Mumbai', state: 'Maharashtra', transitHours: '48–60 hrs' },
  { pincode: '400002', city: 'Mumbai', state: 'Maharashtra', transitHours: '48–60 hrs' },
  { pincode: '500001', city: 'Hyderabad', state: 'Telangana', transitHours: '36–48 hrs' },
  { pincode: '600001', city: 'Chennai', state: 'Tamil Nadu', transitHours: '48–72 hrs' },
  { pincode: '682001', city: 'Kochi', state: 'Kerala', transitHours: '48–72 hrs' },
  { pincode: '403001', city: 'Panaji', state: 'Goa', transitHours: '24–48 hrs' }
];

export const INITIAL_ENQUIRIES = [
  {
    id: 'SF-9482',
    customerName: 'Ramesh Traders',
    customerPhone: '9845011223',
    date: '2026-12-08',
    peanutType: 'Dabu Variety',
    formType: 'Ready-to-Sell',
    quantity: 2500,
    deliveryLocation: 'Hubballi, Karnataka',
    pincode: '580031',
    neededBy: '2026-12-14',
    status: 'Order Confirmed',
    quotedPricePerKg: 84.5,
    negotiationStatus: 'Quotation Accepted by Buyer',
    adminNote: 'Confirmed for 2026-12-14 delivery.',
    totalAmount: 211250,
    dispatchStatus: 'Not Dispatched',
    vehicleNumber: '',
    paymentStatus: 'Unpaid',
    paidAmount: 0,
    paymentMode: '',
    paymentRef: ''
  },
  {
    id: 'SF-9479',
    customerName: 'Annapurna Oil Mills',
    customerPhone: '9900122334',
    date: '2026-12-06',
    peanutType: 'White / Pink (Gaji)',
    formType: 'Ready-to-Sell',
    quantity: 3000,
    deliveryLocation: 'Vijayapur, Karnataka',
    pincode: '586101',
    neededBy: '2026-12-12',
    status: 'Order Confirmed',
    quotedPricePerKg: 88.0,
    negotiationStatus: 'Quotation Accepted by Buyer',
    adminNote: 'Priority batch allocated from Unit-2.',
    totalAmount: 264000,
    dispatchStatus: 'Dispatched',
    vehicleNumber: 'KA-28-C-4912',
    paymentStatus: 'Partially Paid',
    paidAmount: 150000,
    paymentMode: 'NEFT',
    paymentRef: 'UTR26120788412'
  },
  {
    id: 'SF-9485',
    customerName: 'Deccan Snacks Pvt Ltd',
    customerPhone: '9741155667',
    date: '2026-12-10',
    peanutType: 'Dabu Variety',
    formType: 'Dry Roasted',
    quantity: 1800,
    deliveryLocation: 'Bengaluru, Karnataka',
    pincode: '560001',
    neededBy: '2026-12-16',
    status: 'Desk Review',
    quotedPricePerKg: 94.0,
    negotiationStatus: 'Target Price Submitted: ₹94 / kg',
    adminNote: 'Delivery requested by 2026-12-16.',
    totalAmount: 169200,
    dispatchStatus: 'Not Dispatched',
    vehicleNumber: '',
    paymentStatus: 'Unpaid',
    paidAmount: 0,
    paymentMode: '',
    paymentRef: ''
  }
];

export const INITIAL_PURCHASE_ORDERS = [
  {
    id: 'PO-104',
    date: '2026-12-05',
    supplier: 'Gondal APMC Agro Suppliers',
    variety: 'Dabu Variety',
    quantityKg: 3200,
    ratePerKg: 68.0,
    neededBy: '2026-12-13',
    status: 'Received'
  },
  {
    id: 'PO-105',
    date: '2026-12-09',
    supplier: 'Bagalkot Farmers Co-op',
    variety: 'White / Pink (Gaji)',
    quantityKg: 2000,
    ratePerKg: 71.5,
    neededBy: '2026-12-12',
    status: 'PO Raised'
  }
];