import { useState } from 'react';
import { loginUserApi, registerUserApi, sendOtpApi } from '../api';

const ROLE_CREDENTIALS = {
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

function parseApiError(err, fallback) {
  if (!err?.message) return fallback;
  try {
    const parsed = JSON.parse(err.message);
    if (parsed?.error) return parsed.error;
  } catch {
    return err.message;
  }
  return fallback;
}

export default function AuthPages({
  mode, // 'login' | 'register'
  setMode,
  supportedStates,
  onLoginSuccess,
  onBackHome
}) {
  // Login state
  const [loginForm, setLoginForm] = useState({ email: '', password: '', otp: '' });
  const [loginErrors, setLoginErrors] = useState({});
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginOtpInfo, setLoginOtpInfo] = useState('');
  const [sendingLoginOtp, setSendingLoginOtp] = useState(false);
  const [submittingLogin, setSubmittingLogin] = useState(false);

  // Register state
  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    otp: '',
    businessType: 'Retailer',
    password: '',
    state: 'Karnataka',
    city: ''
  });
  const [regErrors, setRegErrors] = useState({});
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtpInfo, setRegOtpInfo] = useState('');
  const [sendingRegOtp, setSendingRegOtp] = useState(false);
  const [submittingReg, setSubmittingReg] = useState(false);

  const isStaffEmail = Boolean(ROLE_CREDENTIALS[loginForm.email.trim().toLowerCase()]);

  const handleSendLoginOtp = async () => {
    const cleanEmail = loginForm.email.trim().toLowerCase();
    if (!cleanEmail) {
      setLoginErrors({ email: 'Email address is required' });
      return;
    }
    if (ROLE_CREDENTIALS[cleanEmail]) {
      setLoginErrors({});
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setLoginErrors({ email: 'Please enter a valid email address (e.g. name@domain.com)' });
      return;
    }

    setLoginErrors({});
    setLoginOtpInfo('');
    setSendingLoginOtp(true);
    try {
      const res = await sendOtpApi({ email: cleanEmail, purpose: 'login' });
      setLoginOtpSent(true);
      setLoginOtpInfo(res?.message || `Verification code sent to ${cleanEmail}`);
    } catch (err) {
      setLoginErrors({ email: parseApiError(err, 'Could not send verification code.') });
    } finally {
      setSendingLoginOtp(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const cleanEmail = loginForm.email.trim().toLowerCase();
    const matchedStaff = ROLE_CREDENTIALS[cleanEmail];

    if (!cleanEmail) {
      errors.email = 'Email address is required';
    } else if (!matchedStaff && !isValidEmail(cleanEmail)) {
      errors.email = 'Please enter a valid email address';
    }

    if (!loginForm.password || loginForm.password.length < 4) {
      errors.password = 'Password must be at least 4 characters';
    }

    if (!matchedStaff && !/^\d{6}$/.test(loginForm.otp.trim())) {
      errors.otp = 'Enter the 6-digit verification code sent to your email';
    }

    setLoginErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (matchedStaff) {
      if (loginForm.password !== matchedStaff.password) {
        setLoginErrors({ password: 'Incorrect password for this staff account' });
        return;
      }
      onLoginSuccess({
        type: matchedStaff.type,
        role: matchedStaff.role,
        name: matchedStaff.name,
        email: cleanEmail,
        identifier: cleanEmail
      });
      return;
    }

    setSubmittingLogin(true);
    try {
      const data = await loginUserApi({
        email: cleanEmail,
        password: loginForm.password,
        otp: loginForm.otp.trim()
      });
      onLoginSuccess(data.user);
    } catch (err) {
      setLoginErrors({
        password: parseApiError(err, 'Invalid credentials or verification code.')
      });
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleSendRegOtp = async () => {
    const cleanEmail = regForm.email.trim().toLowerCase();
    if (!cleanEmail) {
      setRegErrors({ ...regErrors, email: 'Email address is required' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setRegErrors({
        ...regErrors,
        email: 'Please enter a valid email address (e.g. name@domain.com)'
      });
      return;
    }

    setRegErrors({});
    setRegOtpInfo('');
    setSendingRegOtp(true);
    try {
      const res = await sendOtpApi({ email: cleanEmail, purpose: 'register' });
      setRegOtpSent(true);
      setRegOtpInfo(res?.message || `Verification code sent to ${cleanEmail}`);
    } catch (err) {
      setRegErrors({ email: parseApiError(err, 'Could not send verification code.') });
    } finally {
      setSendingRegOtp(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    const cleanEmail = regForm.email.trim().toLowerCase();

    if (!regForm.name.trim()) errors.name = 'Full name is required';
    if (!cleanEmail) {
      errors.email = 'Email address is required';
    } else if (!isValidEmail(cleanEmail)) {
      errors.email = 'Please enter a valid email address';
    }
    if (!/^\d{6}$/.test(regForm.otp.trim())) {
      errors.otp = 'Enter the 6-digit verification code sent to your email';
    }
    if (!regForm.password || regForm.password.length < 4) {
      errors.password = 'Password must be at least 4 characters';
    }
    if (!regForm.city.trim()) errors.city = 'City is required';

    setRegErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmittingReg(true);
    try {
      const data = await registerUserApi({
        name: regForm.name.trim(),
        email: cleanEmail,
        otp: regForm.otp.trim(),
        businessType: regForm.businessType,
        password: regForm.password,
        state: regForm.state,
        city: regForm.city.trim()
      });
      onLoginSuccess(data.user);
    } catch (err) {
      setRegErrors({ email: parseApiError(err, 'Could not complete registration.') });
    } finally {
      setSubmittingReg(false);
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
            Customer Support: support@shengafresh.in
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
              Sign in with your verified email address to continue to your workspace.
            </p>

            <form onSubmit={handleLoginSubmit} noValidate>
              <div className="form-group">
                <label>Email Address</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="Enter your email address"
                    value={loginForm.email}
                    onChange={(e) => {
                      setLoginForm({ ...loginForm, email: e.target.value });
                      setLoginOtpSent(false);
                      setLoginOtpInfo('');
                    }}
                  />
                  {!isStaffEmail && (
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={sendingLoginOtp}
                      onClick={handleSendLoginOtp}
                      style={{ whiteSpace: 'nowrap', padding: '0 14px' }}
                    >
                      {sendingLoginOtp ? 'Sending...' : loginOtpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  )}
                </div>
                {loginErrors.email && <p className="error-msg">{loginErrors.email}</p>}
                {loginOtpInfo && (
                  <p style={{ fontSize: '12px', color: '#15803d', marginTop: '6px' }}>
                    {loginOtpInfo}
                  </p>
                )}
              </div>

              {!isStaffEmail && (
                <div className="form-group">
                  <label>Email Verification Code (OTP)</label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP from email"
                    value={loginForm.otp}
                    onChange={(e) =>
                      setLoginForm({ ...loginForm, otp: e.target.value.replace(/\D/g, '') })
                    }
                  />
                  {loginErrors.otp && <p className="error-msg">{loginErrors.otp}</p>}
                </div>
              )}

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

              <button
                type="submit"
                disabled={submittingLogin}
                className="btn-primary"
                style={{ width: '100%', marginTop: '8px', padding: '12px' }}
              >
                {submittingLogin ? 'Verifying...' : 'Log in'}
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
                  setLoginOtpInfo('');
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
              Register your business profile with a verified email address to submit bulk enquiries.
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
                  <label>Email Address</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="email"
                      placeholder="e.g. buyer@company.com"
                      value={regForm.email}
                      onChange={(e) => {
                        setRegForm({ ...regForm, email: e.target.value });
                        setRegOtpSent(false);
                        setRegOtpInfo('');
                      }}
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={sendingRegOtp}
                      onClick={handleSendRegOtp}
                      style={{ whiteSpace: 'nowrap', padding: '0 14px' }}
                    >
                      {sendingRegOtp ? 'Sending...' : regOtpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  </div>
                  {regErrors.email && <p className="error-msg">{regErrors.email}</p>}
                  {regOtpInfo && (
                    <p style={{ fontSize: '12px', color: '#15803d', marginTop: '6px' }}>
                      {regOtpInfo}
                    </p>
                  )}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Email Verification Code (OTP)</label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP from email"
                    value={regForm.otp}
                    onChange={(e) =>
                      setRegForm({ ...regForm, otp: e.target.value.replace(/\D/g, '') })
                    }
                  />
                  {regErrors.otp && <p className="error-msg">{regErrors.otp}</p>}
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

              <button
                type="submit"
                disabled={submittingReg}
                className="btn-register"
                style={{ width: '100%', padding: '12px', marginTop: '8px' }}
              >
                {submittingReg ? 'Verifying & Registering...' : 'Register Account'}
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
                  setRegOtpInfo('');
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