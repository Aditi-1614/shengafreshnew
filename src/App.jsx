import { useState, useEffect } from 'react';
import './App.css';
import {
  INITIAL_SUPPORTED_STATES,
  INITIAL_VALID_PINCODES,
  INITIAL_ENQUIRIES,
  INITIAL_PURCHASE_ORDERS
} from './data/initialData';
import {
  fetchBootstrapData,
  createEnquiryApi,
  submitNegotiationApi,
  confirmOrderApi
} from './api';
import AuthPages from './components/AuthPages';
import AdminDashboard from './components/AdminDashboard';

const productCardTextBgStyle = {
  background: '#faf7ee',
  position: 'relative',
  zIndex: 2
};

const isUnknownRoute = () => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return path !== '/';
};

export default function App() {
  const [notFoundPath, setNotFoundPath] = useState(() =>
    isUnknownRoute() ? window.location.pathname : null
  );
  const [currentStep, setCurrentStep] = useState('home');
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [pendingEnquiryAfterLogin, setPendingEnquiryAfterLogin] = useState(false);

  const [user, setUser] = useState(null);

  // Shared Operational State (Customer + Sales + Accountant + Purchaser)
  const [supportedStates, setSupportedStates] = useState(INITIAL_SUPPORTED_STATES);
  const [validPincodes, setValidPincodes] = useState(INITIAL_VALID_PINCODES);
  const [enquiries, setEnquiries] = useState(INITIAL_ENQUIRIES);
  const [purchaseOrders, setPurchaseOrders] = useState(INITIAL_PURCHASE_ORDERS);

  useEffect(() => {
    const handlePopState = () => {
      if (isUnknownRoute()) {
        setNotFoundPath(window.location.pathname);
      } else {
        setNotFoundPath(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let active = true;
    fetchBootstrapData()
      .then((remote) => {
        if (!active) return;
        if (remote.supportedStates?.length) setSupportedStates(remote.supportedStates);
        if (remote.validPincodes?.length) setValidPincodes(remote.validPincodes);
        if (remote.enquiries) setEnquiries(remote.enquiries);
        if (remote.purchaseOrders) setPurchaseOrders(remote.purchaseOrders);
      })
      .catch(() => {
        // Keep initial local state if backend is not reachable
      });
    return () => {
      active = false;
    };
  }, []);

  const goHome = () => {
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
    setNotFoundPath(null);
    setPendingEnquiryAfterLogin(false);
    setCurrentStep('home');
  };

  const [deliveryForm, setDeliveryForm] = useState({
    state: 'Karnataka',
    city: 'Hubballi',
    pincode: '580031',
    address: ''
  });
  const [deliveryErrors, setDeliveryErrors] = useState({});

  const [enquiryCount, setEnquiryCount] = useState(0);
  const [enquiryData, setEnquiryData] = useState({
    peanutType: 'Dabu',
    formType: 'Ready-to-sell',
    quantity: '500',
    neededBy: '',
    expectedPrice: '85',
    notes: ''
  });
  const [enquiryErrors, setEnquiryErrors] = useState({});

  // Negotiation state per inquiry card
  const [negotiatingId, setNegotiatingId] = useState(null);
  const [proposedPrice, setProposedPrice] = useState('');
  const [negotiationNote, setNegotiationNote] = useState('');
  const [negotiationError, setNegotiationError] = useState('');

  const openAuthPage = (mode) => {
    setAuthMode(mode);
    setCurrentStep('auth');
  };

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    if (loggedInUser.type === 'admin') {
      setPendingEnquiryAfterLogin(false);
      setCurrentStep('admin_dashboard');
      return;
    }

    if (pendingEnquiryAfterLogin) {
      setPendingEnquiryAfterLogin(false);
      if (enquiryCount >= 3) {
        setCurrentStep('limit_reached');
      } else {
        setCurrentStep('delivery');
      }
    } else {
      setCurrentStep('home');
    }
  };

  const handleStartEnquiry = (selectedVariety = null) => {
    if (selectedVariety === 'Dabu' || selectedVariety === 'Gaji') {
      setEnquiryData((prev) => ({ ...prev, peanutType: selectedVariety }));
    }

    if (!user) {
      setPendingEnquiryAfterLogin(true);
      openAuthPage('login');
    } else if (user.type === 'admin') {
      setCurrentStep('admin_dashboard');
    } else if (enquiryCount >= 3) {
      setCurrentStep('limit_reached');
    } else {
      setCurrentStep('delivery');
    }
  };

  const handleDeliverySubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!deliveryForm.city.trim()) errors.city = 'City is required';

    const cleanPin = deliveryForm.pincode.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      errors.pincode = 'Enter a valid 6-digit Pincode';
    }

    if (!deliveryForm.address.trim()) errors.address = 'Delivery address is required';

    setDeliveryErrors(errors);

    if (Object.keys(errors).length === 0) {
      const isStateValid = supportedStates.includes(deliveryForm.state);
      const isPincodeValid = validPincodes.some((item) => item.pincode === cleanPin);

      if (!isStateValid || !isPincodeValid) {
        setCurrentStep('out_of_area');
      } else if (enquiryCount >= 3) {
        setCurrentStep('limit_reached');
      } else {
        setEnquiryErrors({});
        setCurrentStep('enquiry_form');
      }
    }
  };

  const handleSendEnquiry = async (e) => {
    e.preventDefault();
    if (enquiryCount >= 3) {
      setCurrentStep('limit_reached');
      return;
    }

    const errors = {};
    const parsedQty = Number(enquiryData.quantity);
    if (
      !String(enquiryData.quantity).trim() ||
      !Number.isFinite(parsedQty) ||
      !Number.isInteger(parsedQty) ||
      parsedQty <= 0
    ) {
      errors.quantity = 'Order volume must be a whole number greater than 0 kg.';
    }

    const rawPrice = String(enquiryData.expectedPrice ?? '').trim();
    const parsedPrice = rawPrice === '' ? 85 : Number(rawPrice);
    if (rawPrice !== '' && (!Number.isFinite(parsedPrice) || parsedPrice <= 0)) {
      errors.expectedPrice = 'Target price per kg must be greater than 0.';
    }

    if (!enquiryData.neededBy) {
      errors.neededBy = 'Required delivery date is required.';
    }

    setEnquiryErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const newId = `SF-${Math.floor(1000 + Math.random() * 9000)}`;
    const qty = parsedQty;
    const rate = parsedPrice;
    const newInquiry = {
      id: newId,
      customerName: user?.name || 'Wholesale Buyer',
      customerPhone: user?.phone || user?.identifier || '9845011223',
      date: new Date().toISOString().split('T')[0],
      peanutType: enquiryData.peanutType === 'Dabu' ? 'Dabu Variety' : 'White / Pink (Gaji)',
      formType: enquiryData.formType,
      quantity: qty,
      deliveryLocation: `${deliveryForm.city}, ${deliveryForm.state}`,
      pincode: deliveryForm.pincode.trim(),
      neededBy: enquiryData.neededBy || '2026-12-18',
      status: 'Desk Review',
      quotedPricePerKg: rate,
      negotiationStatus: 'Pending Admin Assessment',
      adminNote: 'Your enquiry is being evaluated by our desk. Quote will be updated shortly.',
      totalAmount: qty * rate,
      dispatchStatus: 'Not Dispatched',
      vehicleNumber: '',
      paymentStatus: 'Unpaid',
      paidAmount: 0,
      paymentMode: '',
      paymentRef: ''
    };

    try {
      const saved = await createEnquiryApi({
        ...newInquiry,
        state: deliveryForm.state,
        city: deliveryForm.city,
        address: deliveryForm.address,
        notes: enquiryData.notes
      });
      setEnquiries((prev) => [saved, ...prev]);
    } catch {
      setEnquiries((prev) => [newInquiry, ...prev]);
    }

    setEnquiryCount((prev) => prev + 1);
    setCurrentStep('sent');
  };

  const openNegotiationBox = (inq) => {
    setNegotiatingId(inq.id);
    setProposedPrice(String(inq.quotedPricePerKg));
    setNegotiationNote('');
    setNegotiationError('');
  };

  const cancelNegotiationBox = () => {
    setNegotiatingId(null);
    setProposedPrice('');
    setNegotiationNote('');
    setNegotiationError('');
  };

  const handleNegotiationSubmit = async (e, inquiryId) => {
    e.preventDefault();
    const numericPrice = Number(proposedPrice);
    if (!String(proposedPrice).trim() || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      setNegotiationError('Enter a valid price per kg greater than 0.');
      return;
    }

    const target = enquiries.find((item) => item.id === inquiryId);
    const fallbackUpdated = target
      ? {
          ...target,
          status: 'Negotiation Requested',
          quotedPricePerKg: numericPrice,
          totalAmount: target.quantity * numericPrice,
          negotiationStatus: `Counter-Offer Submitted: ₹${numericPrice} / kg`,
          adminNote: negotiationNote.trim()
            ? `Buyer counter-offer (₹${numericPrice}/kg): "${negotiationNote.trim()}"`
            : `Buyer proposed ₹${numericPrice} per kg. Awaiting processing desk review.`
        }
      : null;

    try {
      const saved = await submitNegotiationApi(inquiryId, {
        proposedPricePerKg: numericPrice,
        note: negotiationNote.trim()
      });
      setEnquiries((prev) => prev.map((inq) => (inq.id === inquiryId ? saved : inq)));
    } catch {
      if (fallbackUpdated) {
        setEnquiries((prev) => prev.map((inq) => (inq.id === inquiryId ? fallbackUpdated : inq)));
      }
    }

    cancelNegotiationBox();
  };

  const handleLogout = () => {
    setUser(null);
    setPendingEnquiryAfterLogin(false);
    cancelNegotiationBox();
    goHome();
  };

  // CUSTOM IN-APP 404 / UNKNOWN WEB ADDRESS PAGE
  if (notFoundPath) {
    return (
      <div className="flow-wrapper">
        <div className="flow-header">
          <div className="logo" onClick={goHome}>
            <span className="peanut-icon"></span> ShengaFresh
          </div>
          <span style={{ fontSize: '14px', color: '#64748b' }}>
            Customer Support: WhatsApp +91 98451 73920
          </span>
        </div>

        <div className="warning-box" style={{ marginTop: '40px' }}>
          <div className="warning-icon">404</div>
          <h1 style={{ fontSize: '30px', color: '#1c2b46', marginBottom: '12px' }}>
            Page Not Found on ShengaFresh
          </h1>
          <p style={{ color: '#475569', lineHeight: '1.6', marginBottom: '12px' }}>
            The web address <strong>{notFoundPath}</strong> does not exist on our portal or may have been moved.
          </p>
          <p style={{ color: '#64748b', marginBottom: '24px' }}>
            Return to the ShengaFresh catalog to explore groundnut varieties or manage your wholesale inquiries.
          </p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button onClick={goHome} className="btn-primary">
              Return to ShengaFresh Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderStepper = (activeStepNumber) => (
    <div className="stepper">
      <div className={`step-item ${activeStepNumber === 1 ? 'active' : ''}`}>
        <span className="step-badge">1</span> Log in
      </div>
      <div className={`step-item ${activeStepNumber === 2 ? 'active' : ''}`}>
        <span className="step-badge">2</span> Delivery area
      </div>
      <div className={`step-item ${activeStepNumber === 3 ? 'active' : ''}`}>
        <span className="step-badge">3</span> Enquiry details
      </div>
      <div className={`step-item ${activeStepNumber === 4 ? 'active' : ''}`}>
        <span className="step-badge">4</span> Sent
      </div>
    </div>
  );

  // SEPARATED AUTH PAGE (LOGIN OR REGISTER)
  if (currentStep === 'auth') {
    return (
      <AuthPages
        mode={authMode}
        setMode={setAuthMode}
        supportedStates={supportedStates}
        onLoginSuccess={handleLoginSuccess}
        onBackHome={goHome}
      />
    );
  }

  // ROLE-LOCKED ADMIN WORKSPACE + COMMON BUSINESS CHARTS
  if (currentStep === 'admin_dashboard' && user?.type === 'admin') {
    return (
      <AdminDashboard
        user={user}
        onLogout={handleLogout}
        onBackHome={goHome}
        enquiries={enquiries}
        setEnquiries={setEnquiries}
        supportedStates={supportedStates}
        setSupportedStates={setSupportedStates}
        validPincodes={validPincodes}
        setValidPincodes={setValidPincodes}
        purchaseOrders={purchaseOrders}
        setPurchaseOrders={setPurchaseOrders}
      />
    );
  }

  // 2. DELIVERY AREA
  if (currentStep === 'delivery') {
    return (
      <div className="flow-wrapper">
        <div className="flow-header">
          <div className="logo" onClick={goHome}>
            <span className="peanut-icon"></span> ShengaFresh
          </div>
          <span style={{ fontSize: '14px', color: '#64748b' }}>Customer Support: WhatsApp +91 98451 73920</span>
        </div>

        {renderStepper(2)}

        <h1 className="flow-title">Delivery Destination Verification</h1>
        <p className="flow-subtitle">We verify serviceability first to maintain transit velocity and kernel freshness.</p>

        <div className="two-col-grid">
          <div className="form-card">
            <form onSubmit={handleDeliverySubmit} noValidate>
              <div className="form-group">
                <label>Destination State</label>
                <select
                  value={deliveryForm.state}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, state: e.target.value })}
                >
                  {supportedStates.map((st) => (
                    <option key={st}>{st}</option>
                  ))}
                  <option value="Other">Other State</option>
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>City / District</label>
                  <input
                    type="text"
                    value={deliveryForm.city}
                    onChange={(e) => setDeliveryForm({ ...deliveryForm, city: e.target.value })}
                  />
                  {deliveryErrors.city && <p className="error-msg">{deliveryErrors.city}</p>}
                </div>
                <div className="form-group">
                  <label>Postal Pincode</label>
                  <input
                    type="text"
                    placeholder="e.g. 580031"
                    value={deliveryForm.pincode}
                    onChange={(e) => setDeliveryForm({ ...deliveryForm, pincode: e.target.value })}
                  />
                  {deliveryErrors.pincode && <p className="error-msg">{deliveryErrors.pincode}</p>}
                </div>
              </div>

              <div className="form-group">
                <label>Complete Warehouse / Facility Address</label>
                <textarea
                  rows="3"
                  value={deliveryForm.address}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, address: e.target.value })}
                ></textarea>
                {deliveryErrors.address && <p className="error-msg">{deliveryErrors.address}</p>}
              </div>

              <button type="submit" className="btn-primary">Verify Logistics Coverage</button>
            </form>
          </div>

          <div className="info-card">
            <h3 style={{ marginBottom: '12px', color: '#1c2b46' }}>Logistics Standard</h3>
            <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '16px' }}>
              Fresh groundnut stocks undergo color degradation if transit exceeds 72 hours. Direct express dispatch is available to:
            </p>
            <div className="state-tags">
              {supportedStates.map((st) => (
                <span key={st} className="tag">{st}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. OUT OF AREA MESSAGE
  if (currentStep === 'out_of_area') {
    return (
      <div className="flow-wrapper">
        <div className="flow-header">
          <div className="logo" onClick={goHome}>
            <span className="peanut-icon"></span> ShengaFresh
          </div>
        </div>

        {renderStepper(2)}

        <div className="warning-box" style={{ marginTop: '20px' }}>
          <div className="warning-icon">!</div>
          <h2 style={{ fontSize: '28px', color: '#1c2b46', marginBottom: '12px' }}>
            Location Currently Outside Direct Fulfillment Radius
          </h2>
          <p style={{ color: '#475569', lineHeight: '1.6', marginBottom: '20px' }}>
            To uphold our strict moisture control and quality guarantees, active freight dispatch is limited to {supportedStates.join(', ')}.
          </p>
          <p style={{ color: '#475569', marginBottom: '24px' }}>
            You may still review our product specifications and processing protocols.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button onClick={() => setCurrentStep('delivery')} className="btn-primary">Update Delivery Address</button>
            <button onClick={goHome} className="btn-secondary">Return to Catalog</button>
          </div>
        </div>
      </div>
    );
  }

  // 4. ENQUIRY DETAILS FORM
  if (currentStep === 'enquiry_form') {
    return (
      <div className="flow-wrapper">
        <div className="flow-header">
          <div className="logo" onClick={goHome}>
            <span className="peanut-icon"></span> ShengaFresh
          </div>
          <span style={{ fontSize: '14px', color: '#64748b' }}>Customer Support: WhatsApp +91 98451 73920</span>
        </div>

        {renderStepper(3)}

        <h1 className="flow-title">Wholesale Inquiry Specification</h1>
        <p className="flow-subtitle">
          Fulfillment route: {deliveryForm.city || '[CITY]'}, {deliveryForm.state || '[STATE]'}.{' '}
          <button onClick={() => setCurrentStep('delivery')} className="link-btn">Edit Route</button>
        </p>

        <div style={{ marginBottom: '24px' }}>
          <span className="tag" style={{ background: '#ffe875' }}>
            Daily Requests Allocated: {enquiryCount} of 3 Utilized
          </span>
        </div>

        <div className="two-col-grid">
          <div className="form-card">
            <form onSubmit={handleSendEnquiry} noValidate>
              <div className="form-group">
                <label>Groundnut Variety</label>
                <div className="radio-options">
                  <div
                    className={`radio-card ${enquiryData.peanutType === 'Dabu' ? 'selected' : ''}`}
                    onClick={() => setEnquiryData({ ...enquiryData, peanutType: 'Dabu' })}
                  >
                    <input type="radio" checked={enquiryData.peanutType === 'Dabu'} readOnly />
                    <div>
                      <strong>Dabu Variety</strong>
                      <p style={{ fontSize: '12px', color: '#64748b' }}>Gujarat origin. Bold red kernel, high oil yield.</p>
                    </div>
                  </div>

                  <div
                    className={`radio-card ${enquiryData.peanutType === 'Gaji' ? 'selected' : ''}`}
                    onClick={() => setEnquiryData({ ...enquiryData, peanutType: 'Gaji' })}
                  >
                    <input type="radio" checked={enquiryData.peanutType === 'Gaji'} readOnly />
                    <div>
                      <strong>White / Pink (Gaji)</strong>
                      <p style={{ fontSize: '12px', color: '#64748b' }}>Karnataka region. Premium light skin, sweet flavor.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label>Processing Condition</label>
                <div className="radio-options">
                  <div
                    className={`radio-card ${enquiryData.formType === 'Ready-to-sell' ? 'selected' : ''}`}
                    onClick={() => setEnquiryData({ ...enquiryData, formType: 'Ready-to-sell' })}
                  >
                    <input type="radio" checked={enquiryData.formType === 'Ready-to-sell'} readOnly />
                    <div>
                      <strong>Raw / Ready-to-Sell</strong>
                      <p style={{ fontSize: '12px', color: '#64748b' }}>Cleaned, machine-graded, unroasted.</p>
                    </div>
                  </div>

                  <div
                    className={`radio-card ${enquiryData.formType === 'Roasted' ? 'selected' : ''}`}
                    onClick={() => setEnquiryData({ ...enquiryData, formType: 'Roasted' })}
                  >
                    <input type="radio" checked={enquiryData.formType === 'Roasted'} readOnly />
                    <div>
                      <strong>Dry Roasted</strong>
                      <p style={{ fontSize: '12px', color: '#64748b' }}>Uniform batch roasting, ready for retail.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Order Volume (kg)</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g. 500"
                    value={enquiryData.quantity}
                    onKeyDown={(e) => {
                      if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || (/^\d+$/.test(val) && Number(val) > 0)) {
                        setEnquiryData({ ...enquiryData, quantity: val });
                        setEnquiryErrors((prev) => ({ ...prev, quantity: '' }));
                      }
                    }}
                    required
                  />
                  {enquiryErrors.quantity && <p className="error-msg">{enquiryErrors.quantity}</p>}
                </div>
                <div className="form-group">
                  <label>Required Delivery Date</label>
                  <input
                    type="date"
                    value={enquiryData.neededBy}
                    onChange={(e) => {
                      setEnquiryData({ ...enquiryData, neededBy: e.target.value });
                      setEnquiryErrors((prev) => ({ ...prev, neededBy: '' }));
                    }}
                    required
                  />
                  {enquiryErrors.neededBy && <p className="error-msg">{enquiryErrors.neededBy}</p>}
                </div>
              </div>

              <div className="form-group">
                <label>Target Price per kg (Optional, INR)</label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  placeholder="e.g. 85"
                  value={enquiryData.expectedPrice}
                  onKeyDown={(e) => {
                    if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || (/^\d*\.?\d*$/.test(val) && Number(val) >= 0)) {
                      setEnquiryData({ ...enquiryData, expectedPrice: val });
                      setEnquiryErrors((prev) => ({ ...prev, expectedPrice: '' }));
                    }
                  }}
                />
                {enquiryErrors.expectedPrice && (
                  <p className="error-msg">{enquiryErrors.expectedPrice}</p>
                )}
                <p style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Dispatched in standard 50 kg high-density woven bags.
                </p>
              </div>

              <div className="form-group">
                <label>Custom Specifications / Packaging Instructions (Optional)</label>
                <textarea
                  rows="3"
                  value={enquiryData.notes}
                  onChange={(e) => setEnquiryData({ ...enquiryData, notes: e.target.value })}
                ></textarea>
              </div>

              <button type="submit" className="btn-primary">Submit Official Inquiry</button>
            </form>
          </div>

          <div className="info-card">
            <h3 style={{ marginBottom: '16px', color: '#1c2b46' }}>Quotation & Order Workflow</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <span className="step-number">1</span>
                <div>
                  <strong>Inquiry Evaluation</strong>
                  <p style={{ fontSize: '13px', color: '#64748b' }}>Our sales desk reviews current stock availability and delivery timeline.</p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <span className="step-number">2</span>
                <div>
                  <strong>Formal Quotation Issued</strong>
                  <p style={{ fontSize: '13px', color: '#64748b' }}>Itemized pricing is published to your account portal and sent via WhatsApp.</p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <span className="step-number">3</span>
                <div>
                  <strong>Order Confirmation</strong>
                  <p style={{ fontSize: '13px', color: '#64748b' }}>Approve quotation terms or request specific schedule modifications.</p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <span className="step-number">4</span>
                <div>
                  <strong>Offline Settlement & Dispatch</strong>
                  <p style={{ fontSize: '13px', color: '#64748b' }}>Payment is completed via invoice. Stock is sealed, weighed, and loaded for transport.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. DAILY LIMIT REACHED
  if (currentStep === 'limit_reached') {
    return (
      <div className="flow-wrapper">
        <div className="flow-header">
          <div className="logo" onClick={goHome}>
            <span className="peanut-icon"></span> ShengaFresh
          </div>
        </div>

        {renderStepper(3)}

        <div className="warning-box" style={{ marginTop: '20px' }}>
          <div className="warning-icon">!</div>
          <h2 style={{ fontSize: '28px', color: '#1c2b46', marginBottom: '12px' }}>
            Daily Inquiry Threshold Reached (3 / 3)
          </h2>
          <p style={{ color: '#475569', lineHeight: '1.6', marginBottom: '16px' }}>
            To guarantee rapid response times for commercial buyers, account activity is capped at 3 formal inquiries per 24-hour cycle. Quota resets at 00:00 IST.
          </p>
          <p style={{ color: '#475569', marginBottom: '24px' }}>
            For urgent addendums to an existing request, connect with our desk directly on WhatsApp at +91 98451 73920.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button onClick={goHome} className="btn-primary">Return to Homepage</button>
            <button onClick={() => setCurrentStep('dashboard')} className="btn-secondary">View Inquiry Dashboard</button>
          </div>
        </div>
      </div>
    );
  }

  // 6. SENT SUCCESS
  if (currentStep === 'sent') {
    return (
      <div className="flow-wrapper">
        <div className="flow-header">
          <div className="logo" onClick={goHome}>
            <span className="peanut-icon"></span> ShengaFresh
          </div>
          <span style={{ fontSize: '14px', color: '#64748b' }}>Customer Support: WhatsApp +91 98451 73920</span>
        </div>

        {renderStepper(4)}

        <div className="two-col-grid">
          <div className="form-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#ffe875', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>✓</div>
              <div>
                <h2 style={{ color: '#1c2b46' }}>Inquiry Submitted Successfully</h2>
                <p style={{ color: '#64748b', fontSize: '13px' }}>Reference ID: {enquiries[0]?.id || '#SF-9482'}</p>
              </div>
            </div>

            <p style={{ color: '#475569', lineHeight: '1.6', marginBottom: '16px' }}>
              Your inquiry has been logged into our processing desk. A commercial quotation will be generated shortly.
            </p>

            <p style={{ fontWeight: '600', color: '#1c2b46', marginBottom: '24px' }}>
              Daily allocation: {enquiryCount} of 3 submitted. ({3 - enquiryCount} remaining today).
            </p>

            <h4 style={{ marginBottom: '12px', color: '#1c2b46' }}>Inquiry Pipeline Status</h4>
            <div className="stepper" style={{ marginBottom: '24px' }}>
              <div className="step-item active"><span className="step-badge">1</span> Submitted</div>
              <div className="step-item active-dark"><span className="step-badge">2</span> Desk Review</div>
              <div className="step-item"><span className="step-badge">3</span> Quote Issued</div>
              <div className="step-item"><span className="step-badge">4</span> Confirmed</div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setCurrentStep('dashboard')}
                className="btn-primary"
              >
                Track in Inquiry Dashboard
              </button>
              <button onClick={goHome} className="btn-secondary">Return to Homepage</button>
            </div>
          </div>

          <div className="info-card">
            <h3 style={{ marginBottom: '16px', color: '#1c2b46' }}>Inquiry Summary</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                <span style={{ color: '#64748b' }}>Variety</span>
                <strong>{enquiryData.peanutType}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                <span style={{ color: '#64748b' }}>Condition</span>
                <strong>{enquiryData.formType}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                <span style={{ color: '#64748b' }}>Volume</span>
                <strong>{enquiryData.quantity} kg</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                <span style={{ color: '#64748b' }}>Target Date</span>
                <strong>{enquiryData.neededBy || '[DATE]'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Destination Hub</span>
                <strong>{deliveryForm.city || '[CITY]'}, {deliveryForm.state || '[STATE]'}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  

  // 7. CUSTOMER INQUIRY &  ORDER TRACKING DASHBOARD
  if (currentStep === 'dashboard') {
    return (
      <div className="flow-wrapper">
        <div className="flow-header">
          <div className="logo" onClick={goHome}>
            <span className="peanut-icon"></span> ShengaFresh
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '14px', color: '#64748b' }}>Logged in as: <strong>{user?.name}</strong></span>
            <button onClick={goHome} className="btn-secondary" style={{ padding: '6px 14px' }}>Back to Home</button>
            <button onClick={handleLogout} className="btn-login" style={{ padding: '6px 14px' }}>Logout</button>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1 className="flow-title">Inquiry & Order Tracking Dashboard</h1>
            <p className="flow-subtitle" style={{ margin: 0 }}>View quotations, request revisions, confirm orders, and track dispatch & settlement status.</p>
          </div>
          <button onClick={() => handleStartEnquiry()} className="btn-primary">+ New Inquiry</button>
        </div>

        {enquiries.length === 0 ? (
          <div className="form-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
            <h3>No Active Inquiries Found</h3>
            <p style={{ color: '#64748b', margin: '12px 0 20px' }}>Submit a wholesale inquiry to receive direct commercial quotes from our processing desk.</p>
            <button onClick={() => handleStartEnquiry()} className="btn-primary">Create Inquiry</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {enquiries.map((inq) => {
              const isNegotiating = negotiatingId === inq.id;
              return (
                <div key={inq.id} className="form-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <span style={{ fontSize: '12px', textTransform: 'uppercase', color: '#b45309', fontWeight: 'bold' }}>Inquiry ID</span>
                      <h2 style={{ fontSize: '20px', color: '#1c2b46' }}>{inq.id}</h2>
                      <span style={{ fontSize: '13px', color: '#64748b' }}>Submitted on {inq.date} • Needed by {inq.neededBy}</span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="badge-stock" style={{
                        background: inq.dispatchStatus === 'Dispatched' ? '#dcfce7' : '#f1f5f9',
                        color: inq.dispatchStatus === 'Dispatched' ? '#166534' : '#475569',
                        fontSize: '13px',
                        padding: '6px 14px'
                      }}>
                        Dispatch: {inq.dispatchStatus}
                      </span>
                      <span className="badge-stock" style={{
                        background:
                          inq.status === 'Order Confirmed' || inq.status === 'Quotation Issued'
                            ? '#dcfce7'
                            : '#fef3c7',
                        color:
                          inq.status === 'Order Confirmed' || inq.status === 'Quotation Issued'
                            ? '#166534'
                            : '#92400e',
                        fontSize: '13px',
                        padding: '6px 14px'
                      }}>
                        {inq.status}
                      </span>
                    </div>
                  </div>

                  <div className="two-col-grid" style={{ marginBottom: '20px' }}>
                    <div>
                      <p style={{ fontSize: '14px', color: '#64748b', marginBottom: '4px' }}>Specifications & Tracking</p>
                      <p style={{ fontWeight: '600', color: '#1c2b46' }}>{inq.peanutType} ({inq.formType})</p>
                      <p style={{ fontSize: '14px', color: '#475569', marginTop: '4px' }}>
                        Volume: <strong>{inq.quantity} kg</strong> ({Math.ceil(inq.quantity / 50)} × 50kg Bags)
                      </p>
                      <p style={{ fontSize: '14px', color: '#475569' }}>Destination: {inq.deliveryLocation}</p>
                      {inq.vehicleNumber && (
                        <p style={{ fontSize: '13px', color: '#166534', marginTop: '6px', fontWeight: '600' }}>
                          Transit Vehicle: {inq.vehicleNumber}
                        </p>
                      )}
                      <p style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                        Settlement Status: <strong>{inq.paymentStatus}</strong>
                        {inq.paidAmount > 0 ? ` (₹${inq.paidAmount.toLocaleString()} received)` : ''}
                      </p>
                    </div>

                    <div style={{ background: '#faf7ee', padding: '16px', borderRadius: '12px', border: '1px solid #efe9d6' }}>
                      <p style={{ fontSize: '13px', color: '#b45309', fontWeight: '700', textTransform: 'uppercase' }}>Commercial Quote Breakdown</p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                        <span style={{ fontSize: '14px', color: '#64748b' }}>Quoted / Proposed Price / kg:</span>
                        <strong style={{ fontSize: '16px', color: '#1c2b46' }}>₹{inq.quotedPricePerKg} / kg</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                        <span style={{ fontSize: '14px', color: '#64748b' }}>Est. Total Valuation:</span>
                        <strong style={{ fontSize: '16px', color: '#1c2b46' }}>₹{inq.totalAmount.toLocaleString()}</strong>
                      </div>
                      <p style={{ fontSize: '12px', color: '#166534', marginTop: '8px', fontWeight: '600' }}>✓ {inq.negotiationStatus}</p>
                    </div>
                  </div>

                  <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', borderLeft: '4px solid #1c2b46', marginBottom: '16px' }}>
                    <p style={{ fontSize: '13px', color: '#475569' }}><strong>Desk Note:</strong> {inq.adminNote}</p>
                  </div>

                  {isNegotiating && (
                    <form
                      onSubmit={(e) => handleNegotiationSubmit(e, inq.id)}
                      noValidate
                      style={{
                        background: '#faf7ee',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '20px',
                        marginBottom: '16px'
                      }}
                    >
                      <h3 style={{ fontSize: '16px', color: '#1c2b46', marginBottom: '12px' }}>
                        Request Quotation Revision for {inq.id}
                      </h3>

                      <div className="form-row">
                        <div className="form-group" style={{ marginBottom: '12px' }}>
                          <label>Your Proposed Price per kg (INR)</label>
                          <input
                            type="number"
                            step="0.5"
                            min="1"
                            placeholder="e.g. 82"
                            value={proposedPrice}
                            onKeyDown={(e) => {
                              if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                            }}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '' || (/^\d*\.?\d*$/.test(val) && Number(val) >= 0)) {
                                setProposedPrice(val);
                                setNegotiationError('');
                              }
                            }}
                          />
                          {negotiationError && <p className="error-msg">{negotiationError}</p>}
                        </div>

                        <div className="form-group" style={{ marginBottom: '12px' }}>
                          <label>Revision Note (Optional)</label>
                          <input
                            type="text"
                            placeholder="e.g. Bulk volume commitment for 2 months"
                            value={negotiationNote}
                            onChange={(e) => setNegotiationNote(e.target.value)}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                        <button type="button" onClick={cancelNegotiationBox} className="btn-secondary" style={{ padding: '8px 16px' }}>
                          Cancel
                        </button>
                        <button type="submit" className="btn-primary" style={{ padding: '8px 18px' }}>
                          Submit Revision Request
                        </button>
                      </div>
                    </form>
                  )}

                  {inq.status !== 'Order Confirmed' && (
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button
                        onClick={async () => {
                          try {
                            const saved = await confirmOrderApi(inq.id);
                            setEnquiries((prev) =>
                              prev.map((item) => (item.id === inq.id ? saved : item))
                            );
                          } catch {
                            setEnquiries((prev) =>
                              prev.map((item) =>
                                item.id === inq.id
                                  ? {
                                      ...item,
                                      status: 'Order Confirmed',
                                      negotiationStatus: 'Quotation Accepted by Buyer',
                                      adminNote: 'Quotation accepted. Our dispatch desk will coordinate logistics and invoicing.'
                                    }
                                  : item
                              )
                            );
                          }
                          cancelNegotiationBox();
                        }}
                        className="btn-primary"
                      >
                        Confirm Order
                      </button>
                      <button
                        type="button"
                        onClick={() => (isNegotiating ? cancelNegotiationBox() : openNegotiationBox(inq))}
                        className="btn-secondary"
                      >
                        {isNegotiating ? 'Close Revision' : 'Request Revision'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 0. MAIN LANDING PAGE
  return (
    <div className="main-container">
      <div className="announcement-bar">
        Direct Dispatch: Guaranteed delivery within 48–72 hours across Karnataka and neighboring trade hubs.
      </div>

      <nav className="navbar">
        <div className="logo" onClick={goHome}>
          <span className="peanut-icon"></span> ShengaFresh
        </div>

        <ul className="nav-links">
          <li><a href="#products">Products</a></li>
          <li><a href="#process">Our process</a></li>
          <li><a href="#delivery">Delivery area</a></li>
        </ul>

        <div className="nav-auth">
          {user ? (
            <>
              <button
                onClick={() =>
                  setCurrentStep(user.type === 'admin' ? 'admin_dashboard' : 'dashboard')
                }
                className="btn-login"
                style={{ background: '#ffe875', border: 'none' }}
              >
                {user.type === 'admin' ? `${user.role} Workspace` : 'Inquiry Dashboard'}
              </button>
              <button onClick={handleLogout} className="btn-secondary">
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  setPendingEnquiryAfterLogin(false);
                  openAuthPage('login');
                }}
                className="btn-login"
              >
                Log in
              </button>
              <button
                onClick={() => {
                  setPendingEnquiryAfterLogin(false);
                  openAuthPage('register');
                }}
                className="btn-register"
              >
                Register
              </button>
            </>
          )}
        </div>
      </nav>

      <section className="hero-section">
        <div className="hero-content">
          <p className="sub-header">Direct from the processing unit</p>
          <h1>Fresh groundnuts for wholesale buyers</h1>
          <p className="hero-subtitle">
            Precision-graded groundnuts processed for commercial scale. Categorized by color, kernel size, and moisture content, packed in standard 50 kg bulk units.
          </p>
          <div className="button-group">
            <button onClick={() => handleStartEnquiry()} className="btn-primary">Enquire now</button>
            <a href="#process"><button className="btn-secondary">See how we process</button></a>
          </div>
        </div>
        <div className="image-placeholder">
          <img src="/hero-main.png" alt="Sorted groundnuts in a 50 kg bag" />
        </div>
      </section>

      <section id="products" className="products-section">
        <h2 className="section-title">Product Catalog & Varieties</h2>
        <p className="section-desc">Commercial-grade raw and roasted groundnuts. Detailed wholesale pricing provided via direct quotation.</p>

        <div className="product-cards">
          <div className="card">
            <div className="image-placeholder" style={{ height: '220px' }}>
              <img src="/dabu-variety.jpg" alt="Dabu groundnuts" />
            </div>
            <div className="card-body" style={productCardTextBgStyle}>
              <div className="card-header-row">
                <h3>Dabu Variety</h3>
                <span className="badge-stock">In stock</span>
              </div>
              <p className="section-desc" style={{ margin: 0 }}>Gujarat origin. High oil content, thick red kernel.</p>
              <div className="tag-group">
                <span className="tag">Ready-to-sell</span>
                <span className="tag">Dry Roasted</span>
                <span className="tag">50 kg Bag</span>
                <span className="tag">Moisture 5%–7%</span>
              </div>
              <button onClick={() => handleStartEnquiry('Dabu')} className="btn-primary">Enquire</button>
            </div>
          </div>

          <div className="card">
            <div className="image-placeholder" style={{ height: '220px' }}>
              <img src="/gaji-variety.jpg" alt="White and pink groundnuts" />
            </div>
            <div className="card-body" style={productCardTextBgStyle}>
              <div className="card-header-row">
                <h3>White / Pink (Gaji)</h3>
                <span className="badge-stock" style={{ background: '#fef3c7', color: '#92400e' }}>High Demand</span>
              </div>
              <p className="section-desc" style={{ margin: 0 }}>Karnataka region. Light skin, premium kernel size.</p>
              <div className="tag-group">
                <span className="tag">Ready-to-sell</span>
                <span className="tag">Dry Roasted</span>
                <span className="tag">50 kg Bag</span>
                <span className="tag">Moisture 5%–7%</span>
              </div>
              <button onClick={() => handleStartEnquiry('Gaji')} className="btn-primary">Enquire</button>
            </div>
          </div>
        </div>
      </section>

      <section id="process" className="process-section">
        <h2 className="section-title">Our Processing Standard</h2>
        <p className="section-desc">A transparent 4-stage quality assurance pipeline from farm gate to final packaging.</p>

        <div className="process-grid">
          <div className="step-card">
            <div className="image-placeholder">
              <img src="/farmsource.png" alt="Direct Farm Sourcing" />
            </div>
            <div className="step-title"><span className="step-number">1</span> Direct Farm Sourcing</div>
            <p className="section-desc">Sourced directly from verified agricultural producers.</p>
          </div>
          <div className="step-card">
            <div className="image-placeholder">
              <img src="/dedust.png" alt="De-dusting & Shell Removal" />
            </div>
            <div className="step-title"><span className="step-number">2</span> De-dusting & Cleaning</div>
            <p className="section-desc">Thorough mechanical cleaning to remove organic residue.</p>
          </div>
          <div className="step-card">
            <div className="image-placeholder">
              <img src="/precision.png" alt="Optical & Size Grading" />
            </div>
            <div className="step-title"><span className="step-number">3</span> Precision Grading</div>
            <p className="section-desc">Calibrated sorting by color spectrum, kernel diameter, and moisture class.</p>
          </div>
          <div className="step-card">
            <div className="image-placeholder">
              <img src="/bag.png" alt="Bulk Packaging & Logistics" />
            </div>
            <div className="step-title"><span className="step-number">4</span> Bulk Packaging & Freight</div>
            <p className="section-desc">Sealed in heavy-duty 50 kg bags for fast regional transit.</p>
          </div>
        </div>
      </section>

      <section id="delivery" className="delivery-section">
        <h2 className="section-title">Regional Fulfillment Network</h2>
        <p className="section-desc">To maintain optimal color, moisture, and kernel integrity, our direct delivery network operates exclusively across selected logistics zones.</p>

        <div className="state-tags">
          {supportedStates.map((st) => (
            <span key={st} className="tag">{st}</span>
          ))}
        </div>
        <p className="hero-note">Operating outside these primary states? You may register to view specifications; delivery feasibility will be verified during quote generation.</p>
      </section>

      <div className="cta-banner">
        <div>
          <h2>Request Commercial Quotation</h2>
          <p style={{ color: '#cbd5e1' }}>Specify your variety, processing form, and volume. Our desk will issue a formal quote.</p>
        </div>
        <button onClick={() => handleStartEnquiry()} className="btn-cta-yellow">Enquire now</button>
      </div>

      <footer className="footer">
        <div>
          <h3>ShengaFresh</h3>
          <p>Groundnut Processing & Industrial Supply Unit</p>
        </div>
        <div>
          <p>WhatsApp: +91 98451 73920</p>
          <p>Email: shengafresh@gmail.com</p>
        </div>
        <div>
          <p>M/S Shrinivas Navale Industries</p>
          <p>Vijayapur, Karnataka</p>
        </div>
      </footer>
    </div>
  );
}