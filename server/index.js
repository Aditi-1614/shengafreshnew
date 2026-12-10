import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Pool } = pg;
const app = express();

app.use(cors());
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'shengafresh',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD
});

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: process.env.DB_NAME });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/bootstrap', async (_req, res) => {
  try {
    const [pincodesRes, enquiriesRes, stockRes, poRes] = await Promise.all([
      pool.query('SELECT * FROM serviceable_pincodes WHERE is_active = true ORDER BY city'),
      pool.query('SELECT * FROM enquiries ORDER BY created_at DESC'),
      pool.query('SELECT * FROM variety_stock ORDER BY peanut_variety'),
      pool.query('SELECT * FROM purchase_orders ORDER BY created_at DESC')
    ]);

    res.json({
      pincodes: pincodesRes.rows,
      enquiries: enquiriesRes.rows,
      varietyStock: stockRes.rows,
      purchaseOrders: poRes.rows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/enquiries', async (req, res) => {
  const {
    enquiry_id,
    customer_name,
    customer_phone,
    enquiry_date,
    peanut_variety,
    form_type,
    quantity_kg,
    delivery_location,
    pincode,
    needed_by,
    quoted_price_kg,
    admin_note
  } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO enquiries (
        enquiry_id, customer_name, customer_phone, enquiry_date,
        peanut_variety, form_type, quantity_kg, delivery_location, pincode,
        needed_by, status, quoted_price_kg, negotiation_status, admin_note
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Desk Review',$11,'Pending Admin Assessment',$12)
      RETURNING *`,
      [
        enquiry_id,
        customer_name,
        customer_phone,
        enquiry_date,
        peanut_variety,
        form_type,
        quantity_kg,
        delivery_location,
        pincode,
        needed_by,
        quoted_price_kg,
        admin_note || ''
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/enquiries/:id', async (req, res) => {
  const { id } = req.params;
  const {
    status,
    quoted_price_kg,
    negotiation_status,
    admin_note,
    dispatch_status,
    vehicle_number,
    payment_status,
    paid_amount,
    payment_mode,
    payment_ref
  } = req.body;

  try {
    const result = await pool.query(
      `UPDATE enquiries SET
        status = COALESCE($1, status),
        quoted_price_kg = COALESCE($2, quoted_price_kg),
        negotiation_status = COALESCE($3, negotiation_status),
        admin_note = COALESCE($4, admin_note),
        dispatch_status = COALESCE($5, dispatch_status),
        vehicle_number = COALESCE($6, vehicle_number),
        payment_status = COALESCE($7, payment_status),
        paid_amount = COALESCE($8, paid_amount),
        payment_mode = COALESCE($9, payment_mode),
        payment_ref = COALESCE($10, payment_ref)
      WHERE enquiry_id = $11
      RETURNING *`,
      [
        status ?? null,
        quoted_price_kg ?? null,
        negotiation_status ?? null,
        admin_note ?? null,
        dispatch_status ?? null,
        vehicle_number ?? null,
        payment_status ?? null,
        paid_amount ?? null,
        payment_mode ?? null,
        payment_ref ?? null,
        id
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/stock/:variety', async (req, res) => {
  const variety = decodeURIComponent(req.params.variety);
  const { in_stock_kg } = req.body;

  try {
    const result = await pool.query(
      `UPDATE variety_stock
       SET in_stock_kg = $1, updated_at = CURRENT_TIMESTAMP
       WHERE peanut_variety = $2
       RETURNING *`,
      [Number(in_stock_kg) || 0, variety]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/pincodes', async (req, res) => {
  const { pincode, city, state_name, transit_hours } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO serviceable_pincodes (pincode, city, state_name, transit_hours, is_active)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (pincode) DO UPDATE
       SET city = EXCLUDED.city, state_name = EXCLUDED.state_name, transit_hours = EXCLUDED.transit_hours, is_active = true
       RETURNING *`,
      [pincode, city, state_name, transit_hours || '48–72 hrs']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const port = Number(process.env.PORT) || 5000;
app.listen(port, () => {
  console.log(`API server running on http://localhost:${port}`);
});