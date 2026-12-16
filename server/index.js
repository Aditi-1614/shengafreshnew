import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 4000,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'shengafresh',
  waitForConnections: true,
  connectionLimit: 10,
  ssl:
    process.env.DB_SSL === 'false'
      ? undefined
      : {
          minVersion: 'TLSv1.2',
          rejectUnauthorized: true
        }
});

app.use(cors());
app.use(express.json());

// In-memory OTP store: Map<email, { code, purpose, expiresAt }>
const otpStore = new Map();

const STAFF_ACCOUNTS = {
  'sales@shengafresh.in': {
    type: 'admin',
    role: 'Sales',
    name: 'Sales Desk',
    password: 'sales123'
  },
  'sales@shengafresh': {
    type: 'admin',
    role: 'Sales',
    name: 'Sales Desk',
    password: 'sales123'
  },
  'accountant@shengafresh.in': {
    type: 'admin',
    role: 'Accountant',
    name: 'Accountant Desk',
    password: 'accountant123'
  },
  'accountant@shengafresh': {
    type: 'admin',
    role: 'Accountant',
    name: 'Accountant Desk',
    password: 'accountant123'
  },
  'purchaser@shengafresh.in': {
    type: 'admin',
    role: 'Purchaser',
    name: 'Purchaser Desk',
    password: 'purchaser123'
  },
  'purchaser@shengafresh': {
    type: 'admin',
    role: 'Purchaser',
    name: 'Purchaser Desk',
    password: 'purchaser123'
  }
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim().toLowerCase());
}

async function sendBrevoOtpEmail(toEmail, otpCode, purpose) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    throw new Error('BREVO_API_KEY or BREVO_SENDER_EMAIL is missing in server/.env');
  }

  const subject =
    purpose === 'register'
      ? 'ShengaFresh - Verify Your Email Address'
      : 'ShengaFresh - Your Login Verification Code';

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey
    },
    body: JSON.stringify({
      sender: { name: 'ShengaFresh', email: senderEmail },
      to: [{ email: toEmail }],
      subject,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
          <h2 style="color: #1f2937; margin-bottom: 8px;">ShengaFresh Email Verification</h2>
          <p style="color: #4b5563; font-size: 14px;">Use the verification code below to complete your ${purpose === 'register' ? 'account registration' : 'login'}:</p>
          <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #b45309; background: #fef3c7; padding: 12px 16px; border-radius: 6px; text-align: center; margin: 16px 0;">
            ${otpCode}
          </div>
          <p style="color: #6b7280; font-size: 12px;">This code expires in 5 minutes. If you did not request this, please ignore this email.</p>
        </div>
      `
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errText}`);
  }
}

function verifyOtpCode(email, otp, expectedPurpose) {
  const record = otpStore.get(email);
  if (!record) {
    return { ok: false, error: 'Please request an email verification code first.' };
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return { ok: false, error: 'Verification code expired. Please request a new one.' };
  }
  if (record.purpose !== expectedPurpose) {
    return { ok: false, error: 'Invalid verification session. Please request a new code.' };
  }
  if (record.code !== String(otp || '').trim()) {
    return { ok: false, error: 'Incorrect verification code.' };
  }
  otpStore.delete(email);
  return { ok: true };
}

function formatDate(val) {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val).split('T')[0];
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'shengafresh mysql connected' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/bootstrap', async (_req, res) => {
  const result = {
    supportedStates: null,
    validPincodes: null,
    enquiries: null,
    purchaseOrders: null
  };

  try {
    const [areaRows] = await pool.query(
      'SELECT id, state, pincode FROM valid_delivery_area WHERE is_active = TRUE'
    );
    if (areaRows.length > 0) {
      result.validPincodes = areaRows.map((r) => ({
        id: r.id,
        pincode: String(r.pincode).trim(),
        city: r.state,
        state: r.state
      }));
      result.supportedStates = [...new Set(areaRows.map((r) => r.state).filter(Boolean))];
    }
  } catch (err) {
    console.error('valid_delivery_area query error:', err.message);
  }

  try {
    const [enqRows] = await pool.query(
      `SELECT e.*,
              (SELECT q.price_per_kg
               FROM quotations q
               WHERE q.enquiry_id = e.id
               ORDER BY q.version DESC
               LIMIT 1) AS latest_quote_price
       FROM enquiries e
       ORDER BY e.enquiry_date DESC, e.id DESC`
    );
    result.enquiries = enqRows.map((r) => {
      const unitPrice = Number(r.latest_quote_price ?? r.expected_price);
      const qty = Number(r.quantity);
      return {
        id: r.id,
        enqNo: r.enq_no,
        userId: r.user_id,
        customerName: r.customer_name,
        customerEmail: r.customer_phone || '',
        date: formatDate(r.enquiry_date),
        peanutType: r.peanut_variety,
        formType: r.form_type,
        quantity: qty,
        deliveryLocation:
          r.delivery_location || [r.delivery_city, r.delivery_state].filter(Boolean).join(', '),
        pincode: String(r.delivery_pincode).trim(),
        neededBy: formatDate(r.needed_by),
        status: r.status,
        quotedPricePerKg: unitPrice,
        totalAmount: qty * unitPrice,
        negotiationStatus: r.negotiation_status,
        adminNote: r.admin_note,
        dispatchStatus: 'Not Dispatched',
        vehicleNumber: '',
        paymentStatus: 'Unpaid',
        paidAmount: 0,
        paymentMode: '',
        paymentRef: ''
      };
    });
  } catch (err) {
    console.error('enquiries query error:', err.message);
  }

  res.json(result);
});

app.post('/api/enquiries', async (req, res) => {
  const b = req.body || {};
  const id = b.id || `SF-${Math.floor(1000 + Math.random() * 9000)}`;
  const enqNo = `ENQ-${id.replace(/^SF-/, '')}-${Math.floor(10 + Math.random() * 89)}`;
  const quantity = Number(b.quantity) || 500;
  const expectedPrice = Number(b.quotedPricePerKg ?? b.expectedPrice) || 85;
  const cleanPin = String(b.pincode || '580031').trim().slice(0, 6);
  const city =
    b.city ||
    (b.deliveryLocation ? String(b.deliveryLocation).split(',')[0].trim() : 'Hubballi');
  const state =
    b.state ||
    (b.deliveryLocation ? String(b.deliveryLocation).split(',')[1]?.trim() : 'Karnataka') ||
    'Karnataka';
  const deliveryLocation = b.deliveryLocation || `${city}, ${state}`;
  const enquiryDate = b.date || new Date().toISOString().split('T')[0];
  const neededBy = b.neededBy || '2026-12-18';
  const status = b.status || 'Desk Review';
  const negotiationStatus = b.negotiationStatus || 'Pending Admin Assessment';
  const adminNote =
    b.adminNote || 'Your enquiry is being evaluated by our desk. Quote will be updated shortly.';
  const userId = b.userId || 'USR-1';

  try {
    const [areaRows] = await pool.query(
      'SELECT id FROM valid_delivery_area WHERE pincode = ? LIMIT 1',
      [cleanPin]
    );
    const deliveryAreaId = areaRows[0]?.id || null;

    await pool.query(
      `INSERT INTO enquiries (
        id, enq_no, user_id, delivery_area_id, quantity, needed_by, expected_price,
        status, delivery_location, delivery_city, delivery_state, delivery_pincode,
        peanut_variety, form_type, customer_name, customer_phone, enquiry_date,
        negotiation_status, admin_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        enqNo,
        userId,
        deliveryAreaId,
        quantity,
        neededBy,
        expectedPrice,
        status,
        deliveryLocation,
        city,
        state,
        cleanPin,
        b.peanutType || 'Dabu Variety',
        b.formType || 'Ready-to-sell',
        b.customerName || 'Wholesale Buyer',
        b.customerEmail || '',
        enquiryDate,
        negotiationStatus,
        adminNote
      ]
    );

    const quoteId = `QT-${id}-${Date.now().toString().slice(-4)}`;
    await pool.query(
      `INSERT INTO quotations (id, enquiry_id, price_per_kg, version, status)
       VALUES (?, ?, ?, 1, 'Pending')`,
      [quoteId, id, expectedPrice]
    );

    return res.status(201).json({
      enquiry: {
        id,
        enqNo,
        userId,
        customerName: b.customerName || 'Wholesale Buyer',
        customerEmail: b.customerEmail || '',
        date: enquiryDate,
        peanutType: b.peanutType || 'Dabu Variety',
        formType: b.formType || 'Ready-to-sell',
        quantity,
        deliveryLocation,
        pincode: cleanPin,
        neededBy,
        status,
        quotedPricePerKg: expectedPrice,
        totalAmount: quantity * expectedPrice,
        negotiationStatus,
        adminNote,
        dispatchStatus: 'Not Dispatched',
        vehicleNumber: '',
        paymentStatus: 'Unpaid',
        paidAmount: 0,
        paymentMode: '',
        paymentRef: ''
      }
    });
  } catch (err) {
    console.error('POST /api/enquiries error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

app.patch('/api/enquiries/:id/negotiate', async (req, res) => {
  const { id } = req.params;
  const numericPrice = Number(req.body?.proposedPricePerKg);
  const noteText = (req.body?.note || '').trim();

  const negotiationStatus = `Counter-Offer Submitted: ₹${numericPrice} / kg`;
  const adminNote = noteText
    ? `Buyer counter-offer (₹${numericPrice}/kg): "${noteText}"`
    : `Buyer proposed ₹${numericPrice} per kg. Awaiting processing desk review.`;

  try {
    const [upd] = await pool.query(
      `UPDATE enquiries
       SET status = 'Negotiation Requested',
           negotiation_status = ?,
           admin_note = ?
       WHERE id = ?`,
      [negotiationStatus, adminNote, id]
    );

    if (upd.affectedRows === 0) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const [verRows] = await pool.query(
      'SELECT COALESCE(MAX(version), 0) + 1 AS next_ver FROM quotations WHERE enquiry_id = ?',
      [id]
    );
    const nextVer = Number(verRows[0]?.next_ver) || 1;
    const quoteId = `QT-${id}-V${nextVer}-${Date.now().toString().slice(-3)}`;

    await pool.query(
      `INSERT INTO quotations (id, enquiry_id, price_per_kg, version, status)
       VALUES (?, ?, ?, ?, 'Counter-Offer')`,
      [quoteId, id, numericPrice, nextVer]
    );

    const [rows] = await pool.query('SELECT * FROM enquiries WHERE id = ? LIMIT 1', [id]);
    const r = rows[0];
    const qty = Number(r.quantity);

    return res.json({
      enquiry: {
        id: r.id,
        enqNo: r.enq_no,
        userId: r.user_id,
        customerName: r.customer_name,
        customerEmail: r.customer_phone || '',
        date: formatDate(r.enquiry_date),
        peanutType: r.peanut_variety,
        formType: r.form_type,
        quantity: qty,
        deliveryLocation: r.delivery_location,
        pincode: String(r.delivery_pincode).trim(),
        neededBy: formatDate(r.needed_by),
        status: r.status,
        quotedPricePerKg: numericPrice,
        totalAmount: qty * numericPrice,
        negotiationStatus: r.negotiation_status,
        adminNote: r.admin_note,
        dispatchStatus: 'Not Dispatched',
        vehicleNumber: '',
        paymentStatus: 'Unpaid',
        paidAmount: 0,
        paymentMode: '',
        paymentRef: ''
      }
    });
  } catch (err) {
    console.error('PATCH /negotiate error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

app.patch('/api/enquiries/:id/confirm', async (req, res) => {
  const { id } = req.params;
  const negotiationStatus = 'Quotation Accepted by Buyer';
  const adminNote =
    'Quotation accepted. Our dispatch desk will coordinate logistics and invoicing.';

  try {
    const [upd] = await pool.query(
      `UPDATE enquiries
       SET status = 'Order Confirmed',
           negotiation_status = ?,
           admin_note = ?
       WHERE id = ?`,
      [negotiationStatus, adminNote, id]
    );

    if (upd.affectedRows === 0) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const [latestQuote] = await pool.query(
      'SELECT id, price_per_kg FROM quotations WHERE enquiry_id = ? ORDER BY version DESC LIMIT 1',
      [id]
    );

    if (latestQuote.length > 0) {
      await pool.query("UPDATE quotations SET status = 'Accepted' WHERE id = ?", [
        latestQuote[0].id
      ]);
    }

    const [rows] = await pool.query('SELECT * FROM enquiries WHERE id = ? LIMIT 1', [id]);
    const r = rows[0];
    const price = Number(latestQuote[0]?.price_per_kg ?? r.expected_price) || 85;
    const qty = Number(r.quantity);

    return res.json({
      enquiry: {
        id: r.id,
        enqNo: r.enq_no,
        userId: r.user_id,
        customerName: r.customer_name,
        customerEmail: r.customer_phone || '',
        date: formatDate(r.enquiry_date),
        peanutType: r.peanut_variety,
        formType: r.form_type,
        quantity: qty,
        deliveryLocation: r.delivery_location,
        pincode: String(r.delivery_pincode).trim(),
        neededBy: formatDate(r.needed_by),
        status: r.status,
        quotedPricePerKg: price,
        totalAmount: qty * price,
        negotiationStatus: r.negotiation_status,
        adminNote: r.admin_note,
        dispatchStatus: 'Not Dispatched',
        vehicleNumber: '',
        paymentStatus: 'Unpaid',
        paidAmount: 0,
        paymentMode: '',
        paymentRef: ''
      }
    });
  } catch (err) {
    console.error('PATCH /confirm error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// Send Brevo OTP for Register or Login
app.post('/api/send-otp', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const purpose = req.body?.purpose === 'login' ? 'login' : 'register';

  if (STAFF_ACCOUNTS[email]) {
    return res.status(400).json({
      error: 'Staff/admin accounts do not require OTP. Enter your password and click Log in.'
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  try {
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
      [email]
    );

    if (purpose === 'register' && existing.length > 0) {
      return res.status(409).json({
        error: 'This email is already registered. Please log in instead.'
      });
    }

    if (purpose === 'login' && existing.length === 0) {
      return res.status(404).json({
        error: 'No account found with this email. Please register first.'
      });
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    otpStore.set(email, {
      code: otpCode,
      purpose,
      expiresAt: Date.now() + 5 * 60 * 1000
    });

    await sendBrevoOtpEmail(email, otpCode, purpose);

    return res.json({ ok: true, message: `Verification code sent to ${email}` });
  } catch (err) {
    console.error('POST /api/send-otp error:', err.message);
    return res.status(500).json({ error: err.message || 'Failed to send verification email.' });
  }
});

// Email-only Registration with Brevo OTP Verification
app.post('/api/register', async (req, res) => {
  const b = req.body || {};
  const name = (b.name || '').trim();
  const email = String(b.email || '').trim().toLowerCase();
  const otp = String(b.otp || '').trim();
  const password = String(b.password || '');
  const businessType = (b.businessType || 'Retailer').trim();
  const state = (b.state || 'Karnataka').trim();
  const city = (b.city || '').trim();

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!name || !city || !password) {
    return res.status(400).json({ error: 'Please fill in all required fields.' });
  }

  const otpCheck = verifyOtpCode(email, otp, 'register');
  if (!otpCheck.ok) {
    return res.status(400).json({ error: otpCheck.error });
  }

  try {
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
      [email]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        error: 'An account with this email is already registered. Please log in.'
      });
    }

    const userId = `USR-${Date.now().toString().slice(-6)}`;
    await pool.query(
      `INSERT INTO users (
        id, name, email, password, business_type, enq_today, address_city, address_state, address_pincode
      ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, '580031')`,
      [userId, name, email, password, businessType, city, state]
    );

    return res.status(201).json({
      user: {
        type: 'customer',
        role: 'Customer',
        id: userId,
        name,
        email,
        identifier: email,
        businessType,
        city,
        state,
        enqToday: 0
      }
    });
  } catch (err) {
    console.error('POST /api/register error:', err.message);
    return res.status(500).json({ error: 'Registration failed on server' });
  }
});

// Email-only Login: Password-only for Admin/Staff, Password + Brevo OTP for Customers
app.post('/api/login', async (req, res) => {
  const email = String(req.body?.email || req.body?.identifier || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const otp = String(req.body?.otp || '').trim();

  const staffAccount = STAFF_ACCOUNTS[email];
  if (staffAccount) {
    if (staffAccount.password !== password) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }
    return res.json({
      user: {
        type: staffAccount.type,
        role: staffAccount.role,
        name: staffAccount.name,
        email,
        identifier: email
      }
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  try {
    const [found] = await pool.query(
      `SELECT id, name, email, password, business_type, enq_today, address_city, address_state
       FROM users
       WHERE LOWER(email) = ?
       LIMIT 1`,
      [email]
    );

    if (found.length === 0) {
      return res.status(401).json({
        error: 'Account not found. Please register first or check your email.'
      });
    }

    const u = found[0];
    if (u.password !== password) {
      return res.status(401).json({
        error: 'Incorrect password.'
      });
    }

    const otpCheck = verifyOtpCode(email, otp, 'login');
    if (!otpCheck.ok) {
      return res.status(400).json({ error: otpCheck.error });
    }

    return res.json({
      user: {
        type: 'customer',
        role: 'Customer',
        id: u.id,
        name: u.name,
        email: u.email,
        identifier: u.email,
        businessType: u.business_type,
        city: u.address_city,
        state: u.address_state,
        enqToday: Number(u.enq_today) || 0
      }
    });
  } catch (err) {
    console.error('POST /api/login error:', err.message);
    return res.status(500).json({ error: 'Login failed on server' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});