import { useState } from 'react';
import BusinessCharts from './BusinessCharts';

const INITIAL_VARIETY_STOCK = {
  'Dabu Variety': 4500,
  'White / Pink (Gaji)': 2800
};

export default function AdminDashboard({
  user,
  onLogout,
  onBackHome,
  enquiries,
  setEnquiries,
  supportedStates,
  setSupportedStates,
  validPincodes,
  setValidPincodes,
  purchaseOrders,
  setPurchaseOrders
}) {
  const activeRole = user?.role || 'Sales';

  // Top view toggle: 'role_desk' | 'business_overview'
  const [topView, setTopView] = useState('role_desk');

  // Sales sub-tabs: 'enquiries' | 'dispatch' | 'delivery_areas'
  const [salesTab, setSalesTab] = useState('enquiries');
  const [editingQuoteId, setEditingQuoteId] = useState(null);
  const [quoteRateInput, setQuoteRateInput] = useState('');
  const [quoteNoteInput, setQuoteNoteInput] = useState('');
  const [quoteError, setQuoteError] = useState('');

  // Dispatch state
  const [dispatchingId, setDispatchingId] = useState(null);
  const [vehicleInput, setVehicleInput] = useState('');

  // Manage Delivery Area state
  const [newStateName, setNewStateName] = useState('');
  const [newPinForm, setNewPinForm] = useState({
    pincode: '',
    city: '',
    state: 'Karnataka',
    transitHours: '24–48 hrs'
  });
  const [areaFeedback, setAreaFeedback] = useState('');

  // Accountant sub-tabs: 'payments' | 'tally'
  const [accountantTab, setAccountantTab] = useState('payments');
  const [recordingPayId, setRecordingPayId] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    mode: 'NEFT',
    reference: ''
  });
  const [paymentError, setPaymentError] = useState('');
  const [tallyExportMsg, setTallyExportMsg] = useState('');

  // Purchaser current stock in hand (kg per variety)
  const [currentStockKg, setCurrentStockKg] = useState(INITIAL_VARIETY_STOCK);

  // --- SALES HANDLERS ---
  const openQuoteEditor = (enq) => {
    setEditingQuoteId(enq.id);
    setQuoteRateInput(String(enq.quotedPricePerKg));
    setQuoteNoteInput(enq.adminNote || '');
    setQuoteError('');
  };

  const handleSendQuotation = (e, id) => {
    e.preventDefault();
    const rate = Number(quoteRateInput);
    if (!String(quoteRateInput).trim() || !Number.isFinite(rate) || rate <= 0) {
      setQuoteError('Enter a valid price per kg greater than 0.');
      return;
    }

    setEnquiries((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'Quotation Issued',
              quotedPricePerKg: rate,
              totalAmount: item.quantity * rate,
              negotiationStatus: 'Official Quotation Sent by Sales Desk',
              adminNote:
                quoteNoteInput.trim() ||
                `Official wholesale quotation issued at ₹${rate}/kg.`
            }
          : item
      )
    );
    setEditingQuoteId(null);
    setQuoteError('');
  };

  const handleDispatchOrder = (e, id) => {
    e.preventDefault();
    if (!vehicleInput.trim()) return;

    setEnquiries((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              dispatchStatus: 'Dispatched',
              vehicleNumber: vehicleInput.trim().toUpperCase(),
              adminNote: `Dispatched via vehicle ${vehicleInput.trim().toUpperCase()}.`
            }
          : item
      )
    );
    setDispatchingId(null);
    setVehicleInput('');
  };

  const handleAddState = (e) => {
    e.preventDefault();
    const clean = newStateName.trim();
    if (!clean) return;
    if (!supportedStates.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSupportedStates([...supportedStates, clean]);
      setAreaFeedback(`Added "${clean}" to serviceable states.`);
    }
    setNewStateName('');
  };

  const handleAddPincode = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(newPinForm.pincode.trim()) || !newPinForm.city.trim()) {
      setAreaFeedback('Enter a valid 6-digit pincode and city name.');
      return;
    }
    if (validPincodes.some((p) => p.pincode === newPinForm.pincode.trim())) {
      setAreaFeedback(`Pincode ${newPinForm.pincode.trim()} is already active.`);
      return;
    }
    setValidPincodes([
      {
        pincode: newPinForm.pincode.trim(),
        city: newPinForm.city.trim(),
        state: newPinForm.state,
        transitHours: newPinForm.transitHours
      },
      ...validPincodes
    ]);
    setNewPinForm({
      pincode: '',
      city: '',
      state: supportedStates[0] || 'Karnataka',
      transitHours: '24–48 hrs'
    });
    setAreaFeedback(`Pincode ${newPinForm.pincode.trim()} enabled for direct delivery.`);
  };

  const handleRemovePincode = (pin) => {
    setValidPincodes(validPincodes.filter((item) => item.pincode !== pin));
    setAreaFeedback(`Removed pincode ${pin} from active delivery list.`);
  };

  // --- ACCOUNTANT HANDLERS ---
  const openPaymentForm = (enq) => {
    setRecordingPayId(enq.id);
    const remaining = Math.max(0, enq.totalAmount - (enq.paidAmount || 0));
    setPaymentForm({
      amount: remaining > 0 ? String(remaining) : '',
      mode: 'NEFT',
      reference: ''
    });
    setPaymentError('');
  };

  const handleRecordOfflinePayment = (e, enq) => {
    e.preventDefault();
    const amt = Number(paymentForm.amount);
    if (!String(paymentForm.amount).trim() || !Number.isFinite(amt) || amt <= 0) {
      setPaymentError('Payment amount must be greater than 0.');
      return;
    }

    const updatedPaid = (enq.paidAmount || 0) + amt;
    const isFull = updatedPaid >= enq.totalAmount;

    setEnquiries((prev) =>
      prev.map((item) =>
        item.id === enq.id
          ? {
              ...item,
              paidAmount: updatedPaid,
              paymentStatus: isFull ? 'Settled (Paid)' : 'Partially Paid',
              paymentMode: paymentForm.mode,
              paymentRef: paymentForm.reference.trim() || 'OFFLINE-REC'
            }
          : item
      )
    );
    setRecordingPayId(null);
    setPaymentError('');
  };

  const handleExportTally = () => {
    const rows = [
      ['Date', 'OrderID', 'PartyName', 'Variety', 'QtyKg', 'TotalINR', 'PaidINR', 'Mode', 'Ref', 'PaymentStatus'],
      ...enquiries.map((e) => [
        e.date,
        e.id,
        `"${e.customerName}"`,
        `"${e.peanutType}"`,
        e.quantity,
        e.totalAmount,
        e.paidAmount || 0,
        e.paymentMode || 'Pending',
        e.paymentRef || '-',
        e.paymentStatus
      ])
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((r) => r.join(',')).join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `ShengaFresh_Tally_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTallyExportMsg('Tally ledger CSV downloaded.');
  };

  // --- PURCHASER CALCULATIONS ---
  const confirmedOrders = enquiries.filter((e) => e.status === 'Order Confirmed');
  const varieties = ['Dabu Variety', 'White / Pink (Gaji)'];

  const varietySummary = varieties.map((varietyName) => {
    const inStock = Number(currentStockKg[varietyName]) || 0;
    const confirmedNeeded = confirmedOrders
      .filter((o) => o.peanutType === varietyName)
      .reduce((sum, o) => sum + (Number(o.quantity) || 0), 0);
    const shortfall = Math.max(0, confirmedNeeded - inStock);
    const surplus = Math.max(0, inStock - confirmedNeeded);

    return {
      variety: varietyName,
      inStock,
      confirmedNeeded,
      shortfall,
      surplus
    };
  });

  const totalInStockKg = varietySummary.reduce((s, v) => s + v.inStock, 0);
  const totalConfirmedRequiredKg = varietySummary.reduce((s, v) => s + v.confirmedNeeded, 0);
  const totalMoreNeededKg = varietySummary.reduce((s, v) => s + v.shortfall, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const next7Days = new Date(today);
  next7Days.setDate(today.getDate() + 7);

  const next30Days = new Date(today);
  next30Days.setDate(today.getDate() + 30);

  const parseDate = (dateStr) => {
    if (!dateStr) return null;
    const d = new Date(`${dateStr}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const upcomingWeekConfirmedKg = confirmedOrders.reduce((sum, o) => {
    const d = parseDate(o.neededBy);
    if (d && d >= today && d <= next7Days) {
      return sum + (Number(o.quantity) || 0);
    }
    return sum;
  }, 0);

  const upcomingMonthConfirmedKg = confirmedOrders.reduce((sum, o) => {
    const d = parseDate(o.neededBy);
    if (d && d >= today && d <= next30Days) {
      return sum + (Number(o.quantity) || 0);
    }
    return sum;
  }, 0);

  const groupedByDeliveryDate = Object.values(
    confirmedOrders.reduce((acc, ord) => {
      const dateKey = ord.neededBy || 'Unscheduled';
      if (!acc[dateKey]) {
        acc[dateKey] = {
          deliveryDate: dateKey,
          orderCount: 0,
          varietiesSet: new Set(),
          requiredKg: 0
        };
      }
      acc[dateKey].orderCount += 1;
      if (ord.peanutType) acc[dateKey].varietiesSet.add(ord.peanutType);
      acc[dateKey].requiredKg += Number(ord.quantity) || 0;
      return acc;
    }, {})
  )
    .map((row) => ({
      deliveryDate: row.deliveryDate,
      orderCount: row.orderCount,
      varietiesText: Array.from(row.varietiesSet).join(', '),
      requiredKg: row.requiredKg,
      bags50Kg: Math.ceil(row.requiredKg / 50)
    }))
    .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));

  const handleStockInputChange = (varietyName, value) => {
    const cleaned = value === '' ? 0 : Math.max(0, Number(value) || 0);
    setCurrentStockKg((prev) => ({
      ...prev,
      [varietyName]: cleaned
    }));
  };

  return (
    <div className="flow-wrapper">
      <div className="flow-header">
        <div className="logo" onClick={onBackHome}>
          <span className="peanut-icon"></span> ShengaFresh
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="role-switcher-bar">
            <button
              type="button"
              className={`role-switch-chip ${topView === 'role_desk' ? 'active' : ''}`}
              onClick={() => setTopView('role_desk')}
            >
              Workspace
            </button>
            <button
              type="button"
              className={`role-switch-chip ${topView === 'business_overview' ? 'active' : ''}`}
              onClick={() => setTopView('business_overview')}
            >
              Overview
            </button>
          </div>
          <button onClick={onBackHome} className="btn-secondary" style={{ padding: '7px 14px' }}>
            Storefront
          </button>
          <button onClick={onLogout} className="btn-login" style={{ padding: '7px 14px' }}>
            Logout
          </button>
        </div>
      </div>

      {topView === 'business_overview' ? (
        <BusinessCharts enquiries={enquiries} purchaseOrders={purchaseOrders} />
      ) : (
        <>
          {/* ================= SALES ROLE ================= */}
          {activeRole === 'Sales' && (
            <div>
              <h1 className="flow-title" style={{ marginBottom: '16px' }}>Sales</h1>

              <div className="subnav-tabs" style={{ marginBottom: '22px' }}>
                <button
                  className={`subnav-tab ${salesTab === 'enquiries' ? 'active' : ''}`}
                  onClick={() => setSalesTab('enquiries')}
                >
                  Enquiries & Quotations ({enquiries.length})
                </button>
                <button
                  className={`subnav-tab ${salesTab === 'dispatch' ? 'active' : ''}`}
                  onClick={() => setSalesTab('dispatch')}
                >
                  Dispatch Orders ({confirmedOrders.length})
                </button>
                <button
                  className={`subnav-tab ${salesTab === 'delivery_areas' ? 'active' : ''}`}
                  onClick={() => setSalesTab('delivery_areas')}
                >
                  Manage Delivery Area
                </button>
              </div>

              {salesTab === 'enquiries' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  {enquiries.map((enq) => (
                    <div key={enq.id} className="form-card">
                      <div className="admin-card-top">
                        <div>
                          <h3 style={{ fontSize: '18px', color: '#192a46' }}>
                            {enq.id} • {enq.customerName}
                          </h3>
                          <p style={{ fontSize: '13px', color: '#64748b' }}>
                            Required By: <strong>{enq.neededBy}</strong> • Destination: <strong>{enq.deliveryLocation}</strong> ({enq.pincode})
                          </p>
                        </div>
                        <span
                          className="badge-stock"
                          style={{
                            background: enq.status === 'Order Confirmed' ? '#e6f4ea' : '#fff3c4',
                            color: enq.status === 'Order Confirmed' ? '#1b6b3a' : '#7c2d12',
                            padding: '6px 14px'
                          }}
                        >
                          {enq.status}
                        </span>
                      </div>

                      <div className="admin-spec-strip">
                        <div>
                          <span className="spec-k">Variety & Form</span>
                          <strong>{enq.peanutType} ({enq.formType})</strong>
                        </div>
                        <div>
                          <span className="spec-k">Quantity</span>
                          <strong>{enq.quantity.toLocaleString()} kg</strong>
                        </div>
                        <div>
                          <span className="spec-k">Rate / kg</span>
                          <strong>₹{enq.quotedPricePerKg}</strong>
                        </div>
                        <div>
                          <span className="spec-k">Total Value</span>
                          <strong>₹{enq.totalAmount.toLocaleString()}</strong>
                        </div>
                      </div>

                      {editingQuoteId === enq.id ? (
                        <form onSubmit={(e) => handleSendQuotation(e, enq.id)} noValidate className="inline-action-panel">
                          <div className="form-row">
                            <div className="form-group" style={{ marginBottom: '10px' }}>
                              <label>Quoted Price per kg (INR)</label>
                              <input
                                type="number"
                                step="0.5"
                                min="1"
                                value={quoteRateInput}
                                onKeyDown={(e) => {
                                  if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                                }}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === '' || (/^\d*\.?\d*$/.test(val) && Number(val) >= 0)) {
                                    setQuoteRateInput(val);
                                    setQuoteError('');
                                  }
                                }}
                                required
                              />
                              {quoteError && <p className="error-msg">{quoteError}</p>}
                            </div>
                            <div className="form-group" style={{ marginBottom: '10px' }}>
                              <label>Desk Note</label>
                              <input
                                type="text"
                                value={quoteNoteInput}
                                onChange={(e) => setQuoteNoteInput(e.target.value)}
                              />
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => {
                                setEditingQuoteId(null);
                                setQuoteError('');
                              }}
                            >
                              Cancel
                            </button>
                            <button type="submit" className="btn-primary">Send Quotation</button>
                          </div>
                        </form>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button type="button" className="btn-primary" onClick={() => openQuoteEditor(enq)}>
                            Send Quotation
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {salesTab === 'dispatch' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  {confirmedOrders.map((ord) => (
                    <div key={ord.id} className="form-card">
                      <div className="admin-card-top">
                        <div>
                          <h3 style={{ fontSize: '18px', color: '#192a46' }}>
                            {ord.id} — {ord.customerName}
                          </h3>
                          <p style={{ fontSize: '13px', color: '#64748b' }}>
                            {ord.quantity.toLocaleString()} kg • Needed by {ord.neededBy} • {ord.deliveryLocation}
                          </p>
                        </div>
                        <span
                          className="badge-stock"
                          style={{
                            background: ord.dispatchStatus === 'Dispatched' ? '#e6f4ea' : '#fff3c4',
                            color: ord.dispatchStatus === 'Dispatched' ? '#1b6b3a' : '#7c2d12',
                            padding: '6px 14px'
                          }}
                        >
                          {ord.dispatchStatus}
                        </span>
                      </div>

                      {ord.dispatchStatus === 'Dispatched' ? (
                        <p style={{ fontSize: '13px', color: '#1b6b3a', fontWeight: 600 }}>
                          Dispatched Vehicle: {ord.vehicleNumber}
                        </p>
                      ) : dispatchingId === ord.id ? (
                        <form onSubmit={(e) => handleDispatchOrder(e, ord.id)} className="inline-action-panel">
                          <div className="form-group" style={{ marginBottom: '12px' }}>
                            <label>Vehicle / Lorry Number</label>
                            <input
                              type="text"
                              placeholder="e.g. KA-28-C-4912"
                              value={vehicleInput}
                              onChange={(e) => setVehicleInput(e.target.value)}
                              required
                            />
                          </div>
                          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn-secondary" onClick={() => setDispatchingId(null)}>
                              Cancel
                            </button>
                            <button type="submit" className="btn-primary">Confirm Dispatch</button>
                          </div>
                        </form>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={() => {
                              setDispatchingId(ord.id);
                              setVehicleInput('');
                            }}
                          >
                            Dispatch Order
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {salesTab === 'delivery_areas' && (
                <div className="two-col-grid">
                  <div className="form-card">
                    <h3 style={{ marginBottom: '12px', color: '#192a46' }}>Manage Delivery Area</h3>
                    {areaFeedback && <div className="feedback-banner">{areaFeedback}</div>}

                    <form onSubmit={handleAddPincode}>
                      <div className="form-row">
                        <div className="form-group">
                          <label>Pincode</label>
                          <input
                            type="text"
                            placeholder="6-digit pincode"
                            value={newPinForm.pincode}
                            onChange={(e) => setNewPinForm({ ...newPinForm, pincode: e.target.value })}
                          />
                        </div>
                        <div className="form-group">
                          <label>City</label>
                          <input
                            type="text"
                            placeholder="City name"
                            value={newPinForm.city}
                            onChange={(e) => setNewPinForm({ ...newPinForm, city: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="form-row">
                        <div className="form-group">
                          <label>State</label>
                          <select
                            value={newPinForm.state}
                            onChange={(e) => setNewPinForm({ ...newPinForm, state: e.target.value })}
                          >
                            {supportedStates.map((st) => (
                              <option key={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Transit Time</label>
                          <input
                            type="text"
                            value={newPinForm.transitHours}
                            onChange={(e) => setNewPinForm({ ...newPinForm, transitHours: e.target.value })}
                          />
                        </div>
                      </div>
                      <button type="submit" className="btn-primary">Add Pincode</button>
                    </form>

                    <hr style={{ border: 'none', borderTop: '1px solid #e6dec8', margin: '20px 0' }} />

                    <div className="state-tags" style={{ marginBottom: '12px' }}>
                      {supportedStates.map((st) => (
                        <span key={st} className="tag">{st}</span>
                      ))}
                    </div>
                    <form onSubmit={handleAddState} style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="New state"
                        value={newStateName}
                        onChange={(e) => setNewStateName(e.target.value)}
                        style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: '1px solid #d5cbb2' }}
                      />
                      <button type="submit" className="btn-secondary">Add State</button>
                    </form>
                  </div>

                  <div className="info-card">
                    <h3 style={{ marginBottom: '12px', color: '#192a46' }}>
                      Active Pincodes ({validPincodes.length})
                    </h3>
                    <div className="pincode-list-scroll">
                      {validPincodes.map((item) => (
                        <div key={item.pincode} className="pincode-row-item">
                          <div>
                            <strong>{item.pincode}</strong> — {item.city}, {item.state} ({item.transitHours})
                          </div>
                          <button
                            type="button"
                            className="remove-chip-btn"
                            onClick={() => handleRemovePincode(item.pincode)}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= ACCOUNTANT ROLE ================= */}
          {activeRole === 'Accountant' && (
            <div>
              <h1 className="flow-title" style={{ marginBottom: '16px' }}>Accountant</h1>

              <div className="subnav-tabs" style={{ marginBottom: '22px' }}>
                <button
                  className={`subnav-tab ${accountantTab === 'payments' ? 'active' : ''}`}
                  onClick={() => setAccountantTab('payments')}
                >
                  Record Offline Payment
                </button>
                <button
                  className={`subnav-tab ${accountantTab === 'tally' ? 'active' : ''}`}
                  onClick={() => setAccountantTab('tally')}
                >
                  Export for Tally
                </button>
              </div>

              {accountantTab === 'payments' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  {enquiries.map((enq) => {
                    const balance = Math.max(0, enq.totalAmount - (enq.paidAmount || 0));
                    return (
                      <div key={enq.id} className="form-card">
                        <div className="admin-card-top">
                          <div>
                            <h3 style={{ fontSize: '18px', color: '#192a46' }}>
                              {enq.id} — {enq.customerName}
                            </h3>
                            <p style={{ fontSize: '13px', color: '#64748b' }}>
                              Total: ₹{enq.totalAmount.toLocaleString()} • Paid: ₹{(enq.paidAmount || 0).toLocaleString()} • Balance: ₹{balance.toLocaleString()}
                            </p>
                          </div>
                          <span
                            className="badge-stock"
                            style={{
                              background: enq.paymentStatus === 'Settled (Paid)' ? '#e6f4ea' : '#fff3c4',
                              color: enq.paymentStatus === 'Settled (Paid)' ? '#1b6b3a' : '#7c2d12',
                              padding: '6px 14px'
                            }}
                          >
                            {enq.paymentStatus}
                          </span>
                        </div>

                        {recordingPayId === enq.id ? (
                          <form onSubmit={(e) => handleRecordOfflinePayment(e, enq)} noValidate className="inline-action-panel">
                            <div className="form-row">
                              <div className="form-group">
                                <label>Amount (INR)</label>
                                <input
                                  type="number"
                                  min="1"
                                  step="0.01"
                                  value={paymentForm.amount}
                                  onKeyDown={(e) => {
                                    if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                                  }}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === '' || (/^\d*\.?\d*$/.test(val) && Number(val) >= 0)) {
                                      setPaymentForm({ ...paymentForm, amount: val });
                                      setPaymentError('');
                                    }
                                  }}
                                  required
                                />
                                {paymentError && <p className="error-msg">{paymentError}</p>}
                              </div>
                              <div className="form-group">
                                <label>Payment Mode</label>
                                <select
                                  value={paymentForm.mode}
                                  onChange={(e) => setPaymentForm({ ...paymentForm, mode: e.target.value })}
                                >
                                  <option>NEFT</option>
                                  <option>RTGS</option>
                                  <option>Cheque</option>
                                  <option>Cash</option>
                                </select>
                              </div>
                            </div>
                            <div className="form-group">
                              <label>Reference / UTR / Cheque No.</label>
                              <input
                                type="text"
                                value={paymentForm.reference}
                                onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                                required
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => {
                                  setRecordingPayId(null);
                                  setPaymentError('');
                                }}
                              >
                                Cancel
                              </button>
                              <button type="submit" className="btn-primary">Save Payment</button>
                            </div>
                          </form>
                        ) : (
                          balance > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                              <button type="button" className="btn-primary" onClick={() => openPaymentForm(enq)}>
                                Record Offline Payment
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="form-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                    <h3 style={{ color: '#192a46' }}>Export for Tally</h3>
                    <button type="button" className="btn-primary" onClick={handleExportTally}>
                      Export Tally CSV
                    </button>
                  </div>
                  {tallyExportMsg && <div className="feedback-banner">{tallyExportMsg}</div>}
                  <div className="table-responsive">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Party</th>
                          <th>Total</th>
                          <th>Paid</th>
                          <th>Mode / Ref</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {enquiries.map((e) => (
                          <tr key={e.id}>
                            <td><strong>{e.id}</strong></td>
                            <td>{e.customerName}</td>
                            <td>₹{e.totalAmount.toLocaleString()}</td>
                            <td>₹{(e.paidAmount || 0).toLocaleString()}</td>
                            <td>{e.paymentMode ? `${e.paymentMode} (${e.paymentRef})` : '—'}</td>
                            <td>{e.paymentStatus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= PURCHASER ROLE ================= */}
          {activeRole === 'Purchaser' && (
            <div>
              <h1 className="flow-title" style={{ marginBottom: '20px' }}>Purchaser</h1>

              <div className="form-card" style={{ marginBottom: '22px' }}>
                <div className="admin-card-top" style={{ marginBottom: '16px' }}>
                  <div>
                    <h3 style={{ fontSize: '18px', color: '#192a46' }}>
                      Stock & Requirement by Variety
                    </h3>
                    <p style={{ fontSize: '13px', color: '#64748b' }}>
                      In Stock: <strong>{totalInStockKg.toLocaleString()} kg</strong> • Confirmed: <strong>{totalConfirmedRequiredKg.toLocaleString()} kg</strong> • Next 7d: <strong>{upcomingWeekConfirmedKg.toLocaleString()} kg</strong> • Next 30d: <strong>{upcomingMonthConfirmedKg.toLocaleString()} kg</strong>
                    </p>
                  </div>
                  <span
                    className="badge-stock"
                    style={{
                      background: totalMoreNeededKg > 0 ? '#fef3c7' : '#e6f4ea',
                      color: totalMoreNeededKg > 0 ? '#92400e' : '#1b6b3a',
                      padding: '6px 14px'
                    }}
                  >
                    More Needed: {totalMoreNeededKg.toLocaleString()} kg
                  </span>
                </div>

                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Variety</th>
                        <th>In Stock (kg)</th>
                        <th>Confirmed Demand (kg)</th>
                        <th>More Needed (kg)</th>
                        <th>Surplus (kg)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {varietySummary.map((item) => (
                        <tr key={item.variety}>
                          <td><strong>{item.variety}</strong></td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={currentStockKg[item.variety] ?? ''}
                              onChange={(e) => handleStockInputChange(item.variety, e.target.value)}
                              style={{
                                width: '120px',
                                padding: '6px 10px',
                                borderRadius: '8px',
                                border: '1px solid #d5cbb2',
                                fontWeight: 600
                              }}
                            />
                          </td>
                          <td>{item.confirmedNeeded.toLocaleString()} kg</td>
                          <td>
                            <strong style={{ color: item.shortfall > 0 ? '#b45309' : '#1b6b3a' }}>
                              {item.shortfall.toLocaleString()} kg
                            </strong>
                          </td>
                          <td>{item.surplus.toLocaleString()} kg</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="form-card">
                <div className="admin-card-top" style={{ marginBottom: '14px' }}>
                  <h3 style={{ fontSize: '18px', color: '#192a46' }}>
                    Confirmed Orders by Delivery Date
                  </h3>
                </div>

                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Delivery Date</th>
                        <th>Confirmed Orders</th>
                        <th>Varieties</th>
                        <th>Required Stock (kg)</th>
                        <th>50 kg Bags</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupedByDeliveryDate.length === 0 ? (
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'center', color: '#64748b', padding: '20px' }}>
                            No confirmed orders yet.
                          </td>
                        </tr>
                      ) : (
                        groupedByDeliveryDate.map((row) => (
                          <tr key={row.deliveryDate}>
                            <td><strong>{row.deliveryDate}</strong></td>
                            <td>{row.orderCount}</td>
                            <td>{row.varietiesText || '—'}</td>
                            <td><strong>{row.requiredKg.toLocaleString()} kg</strong></td>
                            <td>{row.bags50Kg}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}