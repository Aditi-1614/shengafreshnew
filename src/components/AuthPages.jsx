import { useState } from 'react';

const ROLE_CREDENTIALS = {
  'sales@shengafresh.in': {
    type: 'admin',
    role: 'Sales',
    name: 'Sales Desk'
  },
  'accountant@shengafresh.in': {
    type: 'admin',
    role: 'Accountant',
    name: 'Accountant Desk'
  },
  'purchaser@shengafresh.in': {
    type: 'admin',
    role: 'Purchaser',
    name: 'Purchaser Desk'
  }
};

export default function AuthPages({
  mode, // 'login' | 'register'
  setMode,
  supportedStates,
  onLoginSuccess,
  onBackHome
}) {
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' });
  const [loginErrors, setLoginErrors] = useState({});

  const [regForm, setRegForm] = useState({
    name: '',
    phone: '',
    businessType: 'Retailer',
    password: '',
    state: 'Karnataka',
    city: ''
  });
  const [regErrors, setRegErrors] = useState({});

  const getCustomerName = (identifier) => {
    const trimmed = identifier.trim();
    if (trimmed.includes('@')) {
      const localPart = trimmed.split('@')[0];
      const formatted = localPart
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .trim();
      return formatted || 'Wholesale Buyer';
    }
    return 'Wholesale Buyer';
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    const trimmedId = loginForm.identifier.trim().toLowerCase();

    if (!trimmedId) {
      errors.identifier = 'Phone number or email is required';
    } else if (
      !/\S+@\S+\.\S+/.test(trimmedId) &&
      !/^\d{10}$/.test(trimmedId.replace(/\D/g, ''))
    ) {
      errors.identifier = 'Enter a valid 10-digit phone number or email';
    }

    if (!loginForm.password || loginForm.password.length < 4) {
      errors.password = 'Password must be at least 4 characters';
    }

    setLoginErrors(errors);
    if (Object.keys(errors).length === 0) {
      const matchedStaff = ROLE_CREDENTIALS[trimmedId];
      if (matchedStaff) {
        onLoginSuccess({
          ...matchedStaff,
          identifier: trimmedId
        });
      } else {
        onLoginSuccess({
          type: 'customer',
          role: 'Customer',
          name: getCustomerName(loginForm.identifier),
          identifier: loginForm.identifier.trim()
        });
      }
    }
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    if (!regForm.name.trim()) errors.name = 'Full name is required';
    if (!/^\d{10}$/.test(regForm.phone.replace(/\D/g, ''))) {
      errors.phone = 'Enter valid 10-digit phone number';
    }
    if (!regForm.password || regForm.password.length < 4) {
      errors.password = 'Password must be at least 4 characters';
    }
    if (!regForm.city.trim()) errors.city = 'City is required';

    setRegErrors(errors);
    if (Object.keys(errors).length === 0) {
      onLoginSuccess({
        type: 'customer',
        role: 'Customer',
        name: regForm.name.trim(),
        phone: regForm.phone,
        businessType: regForm.businessType,
        city: regForm.city,
        state: regForm.state
      });
    }
  };

  return (
    <div className="flow-wrapper">
      <div className="flow-header">
        <div className="logo" onClick={onBackHome}>
          <span className="peanut-icon"></span> ShengaFresh
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '14px', color: '#5b677a' }}>
            Customer Support: WhatsApp +91 98451 73920
          </span>
          <button onClick={onBackHome} className="btn-secondary" style={{ padding: '7px 14px' }}>
            Back to Home
          </button>
        </div>
      </div>

      {mode === 'login' ? (
        <div className="auth-single-container">
          <div className="form-card auth-card-elevated">
            <h1 className="flow-title" style={{ fontSize: '26px' }}>Log in</h1>
            <p className="flow-subtitle" style={{ marginBottom: '22px' }}>
              Sign in with your account credentials to continue to your workspace.
            </p>

            <form onSubmit={handleLoginSubmit} noValidate>
              <div className="form-group">
                <label>Email or Phone Number</label>
                <input
                  type="text"
                  placeholder="Enter email or 10-digit phone number"
                  value={loginForm.identifier}
                  onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                />
                {loginErrors.identifier && <p className="error-msg">{loginErrors.identifier}</p>}
              </div>

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  placeholder="Enter password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                />
                {loginErrors.password && <p className="error-msg">{loginErrors.password}</p>}
              </div>

              <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '8px', padding: '12px' }}>
                Log in
              </button>
            </form>

            <div className="auth-footer-switch">
              New to ShengaFresh?{' '}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setMode('register');
                  setLoginErrors({});
                }}
              >
                Create a buyer account
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="auth-single-container" style={{ maxWidth: '640px' }}>
          <div className="form-card auth-card-elevated">
            <h1 className="flow-title" style={{ fontSize: '26px' }}>Register Account</h1>
            <p className="flow-subtitle" style={{ marginBottom: '22px' }}>
              Register your business profile to submit bulk enquiries and receive official quotations.
            </p>

            <form onSubmit={handleRegisterSubmit} noValidate>
              <div className="form-row">
                <div className="form-group">
                  <label>Full Name / Authorized Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Suresh Kulkarni"
                    value={regForm.name}
                    onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                  />
                  {regErrors.name && <p className="error-msg">{regErrors.name}</p>}
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    placeholder="10-digit mobile number"
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  />
                  {regErrors.phone && <p className="error-msg">{regErrors.phone}</p>}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Business Classification</label>
                  <select
                    value={regForm.businessType}
                    onChange={(e) => setRegForm({ ...regForm, businessType: e.target.value })}
                  >
                    <option>Retailer</option>
                    <option>Wholesaler</option>
                    <option>Oil Mill</option>
                    <option>Processor</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    placeholder="Minimum 4 characters"
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  />
                  {regErrors.password && <p className="error-msg">{regErrors.password}</p>}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>State</label>
                  <select
                    value={regForm.state}
                    onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                  >
                    {supportedStates.map((st) => (
                      <option key={st}>{st}</option>
                    ))}
                    <option>Other State</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>City / Commercial Hub</label>
                  <input
                    type="text"
                    placeholder="e.g. Hubballi"
                    value={regForm.city}
                    onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                  />
                  {regErrors.city && <p className="error-msg">{regErrors.city}</p>}
                </div>
              </div>

              <button type="submit" className="btn-register" style={{ width: '100%', padding: '12px', marginTop: '8px' }}>
                Register Account
              </button>
            </form>

            <div className="auth-footer-switch">
              Already have an account?{' '}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setMode('login');
                  setRegErrors({});
                }}
              >
                Log in here
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}