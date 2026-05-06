import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { AlertCircle, LogIn, MailCheck, RotateCcw, UserPlus } from 'lucide-react';

const GOOGLE_IDENTITY_SCRIPT = 'https://accounts.google.com/gsi/client';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
const OTP_API_URL = (import.meta.env.VITE_OTP_API_URL?.trim() || 'http://localhost:5001').replace(/\/$/, '');
const otpClient = axios.create({
  baseURL: OTP_API_URL,
  timeout: 10000,
});

let googleIdentityPromise;
const loadGoogleIdentityScript = () => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment.'));
  }

  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google);
  }

  if (!googleIdentityPromise) {
    googleIdentityPromise = new Promise((resolve, reject) => {
      const existingScript = document.querySelector(`script[src="${GOOGLE_IDENTITY_SCRIPT}"]`);

      const resolveGoogle = () => {
        if (window.google?.accounts?.id) {
          resolve(window.google);
          return;
        }

        reject(new Error('Google Identity Services loaded without accounts.id.'));
      };

      if (existingScript) {
        existingScript.addEventListener('load', resolveGoogle, { once: true });
        existingScript.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services.')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = GOOGLE_IDENTITY_SCRIPT;
      script.async = true;
      script.defer = true;
      script.onload = resolveGoogle;
      script.onerror = () => reject(new Error('Failed to load Google Identity Services.'));
      document.head.appendChild(script);
    });
  }

  return googleIdentityPromise;
};

const decodeGoogleCredential = (credential) => {
  const payload = credential.split('.')[1];

  if (!payload) {
    throw new Error('Google credential did not contain a payload.');
  }

  const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = window.atob(padded);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));

  return JSON.parse(new TextDecoder().decode(bytes));
};

const OTP_LENGTH = 6;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_TTL_SECONDS = 300;
const getApiErrorMessage = (error, fallbackMessage) => error?.response?.data?.message || fallbackMessage;

export default function Login({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    department: ''
  });
  const [authStep, setAuthStep] = useState('details');
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [pendingAction, setPendingAction] = useState('');
  const [googleError, setGoogleError] = useState('');
  const [googleReady, setGoogleReady] = useState(false);
  const googleButtonRef = useRef(null);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const resetOtpState = () => {
    setAuthStep('details');
    setOtpCode('');
    setOtpError('');
    setOtpInfo('');
    setOtpExpiresAt(null);
    setTimeRemaining(0);
    setPendingAction('');
  };

  const handleModeChange = (nextIsLogin) => {
    setIsLogin(nextIsLogin);
    resetOtpState();
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__attendifyGoogleLoginHandler = onLogin;
    }

    return () => {
      if (typeof window !== 'undefined' && window.__attendifyGoogleLoginHandler === onLogin) {
        window.__attendifyGoogleLoginHandler = undefined;
      }
    };
  }, [onLogin]);

  useEffect(() => {
    if (!otpExpiresAt) {
      return undefined;
    }

    const updateRemainingTime = () => {
      const secondsLeft = Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000));
      setTimeRemaining(secondsLeft);

      if (secondsLeft === 0) {
        setOtpError(currentError => currentError || 'This OTP has expired. Request a new code to continue.');
      }
    };

    updateRemainingTime();
    const intervalId = window.setInterval(updateRemainingTime, 1000);

    return () => window.clearInterval(intervalId);
  }, [otpExpiresAt]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      return undefined;
    }

    let isCancelled = false;

    const initializeGoogleSignIn = async () => {
      try {
        const google = await loadGoogleIdentityScript();

        if (isCancelled || !googleButtonRef.current) {
          return;
        }

        if (!window.__attendifyGoogleInitialized) {
          google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: ({ credential }) => {
              try {
                const profile = decodeGoogleCredential(credential);

                if (!profile.name || !profile.email) {
                  throw new Error('Google profile did not include a usable name and email.');
                }

                window.__attendifyGoogleLoginHandler?.({
                  name: profile.name,
                  email: profile.email,
                  department: profile.hd ? `${profile.hd} Faculty` : 'Google Faculty',
                  avatarUrl: profile.picture || '',
                  authProvider: 'google',
                  emailVerified: Boolean(profile.email_verified),
                });
              } catch (err) {
                console.error('Unable to process Google sign-in response:', err);
                if (!isCancelled) {
                  setGoogleError('Google sign-in returned a profile we could not read.');
                }
              }
            },
            ux_mode: 'popup',
            cancel_on_tap_outside: true,
          });
          window.__attendifyGoogleInitialized = true;
        }

        setGoogleReady(true);
        setGoogleError('');
      } catch (err) {
        console.error('Unable to initialize Google sign-in:', err);
        if (!isCancelled) {
          setGoogleError('Google sign-in is unavailable right now. Check the client ID and allowed localhost origins.');
        }
      }
    };

    initializeGoogleSignIn();

    return () => {
      isCancelled = true;
      window.google?.accounts?.id?.cancel?.();
    };
  }, []);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleReady || !googleButtonRef.current || !window.google?.accounts?.id) {
      return;
    }

    googleButtonRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(googleButtonRef.current, {
      theme: 'outline',
      size: 'large',
      text: isLogin ? 'signin_with' : 'signup_with',
      shape: 'pill',
      width: 320,
    });
  }, [googleReady, isLogin]);

  const updateOtpExpiry = (expiresInSeconds = OTP_TTL_SECONDS) => {
    const safeSeconds = Number.isFinite(Number(expiresInSeconds))
      ? Number(expiresInSeconds)
      : OTP_TTL_SECONDS;

    setOtpExpiresAt(Date.now() + (safeSeconds * 1000));
    setTimeRemaining(safeSeconds);
  };

  const sendOtp = async (teacher, action = 'send') => {
    setPendingAction(action);
    setOtpError('');
    setOtpInfo('');

    try {
      const response = await otpClient.post('/auth/send-otp', {
        email: teacher.email,
        mode: isLogin ? 'login' : 'signup',
        name: teacher.name,
        department: teacher.department,
      });

      updateOtpExpiry(response.data?.expiresInSeconds);
      setOtpCode('');
      setAuthStep('verify');
      setOtpInfo(response.data?.message || `We sent a ${OTP_LENGTH}-digit OTP to ${teacher.email}.`);
    } catch (error) {
      setOtpError(
        getApiErrorMessage(
          error,
          'Unable to send the OTP email right now. Start the auth server and check the SMTP settings.'
        )
      );
    } finally {
      setPendingAction('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const teacher = {
      name: formData.name.trim(),
      department: formData.department.trim() || 'General',
      email: formData.email.trim(),
    };

    if (!teacher.name) {
      setOtpError('Enter your name to continue.');
      return;
    }

    if (!teacher.email || !emailPattern.test(teacher.email)) {
      setOtpError('Enter a valid email address to receive an OTP.');
      return;
    }

    if (!isLogin && !teacher.department) {
      setOtpError('Enter your department to complete sign up.');
      return;
    }

    if (authStep === 'details') {
      await sendOtp(teacher, 'send');
      return;
    }

    if (otpCode.trim().length !== OTP_LENGTH) {
      setOtpError(`Enter the ${OTP_LENGTH}-digit OTP from your email.`);
      return;
    }

    if (!otpExpiresAt || Date.now() > otpExpiresAt) {
      setOtpError('This OTP has expired. Request a new code to continue.');
      return;
    }

    setPendingAction('verify');
    setOtpError('');

    try {
      await otpClient.post('/auth/verify-otp', {
        email: teacher.email,
        otp: otpCode.trim(),
        mode: isLogin ? 'login' : 'signup',
      });

      onLogin({
        name: teacher.name,
        department: teacher.department,
        email: teacher.email,
        authProvider: 'otp-email',
        emailVerified: true,
      });
    } catch (error) {
      setOtpError(
        getApiErrorMessage(
          error,
          'We could not verify that OTP. Double-check the code from your email and try again.'
        )
      );
    } finally {
      setPendingAction('');
    }
  };

  const handleResendOtp = async () => {
    const teacher = {
      name: formData.name.trim(),
      department: formData.department.trim() || 'General',
      email: formData.email.trim(),
    };

    if (!teacher.email || !emailPattern.test(teacher.email)) {
      setOtpError('Enter a valid email address to receive an OTP.');
      return;
    }

    await sendOtp(teacher, 'resend');
  };

  const isBusy = Boolean(pendingAction);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--background)', padding: '2rem' }}>
      <div style={{ width: '100%', maxWidth: '500px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: '700', color: 'var(--primary)', marginBottom: '0.5rem' }}>Attendify</h1>
          <p style={{ color: 'var(--text-muted)' }}>Faculty Attendance Portal</p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', marginBottom: '2rem', borderBottom: '1px solid var(--border)' }}>
            <button 
              type="button"
              style={{ flex: 1, padding: '1rem', background: 'none', border: 'none', borderBottom: isLogin ? '2px solid var(--primary)' : '2px solid transparent', color: isLogin ? 'var(--primary)' : 'var(--text-muted)', fontWeight: isLogin ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s' }}
              onClick={() => handleModeChange(true)}
              disabled={isBusy}
            >
              Login
            </button>
            <button 
              type="button"
              style={{ flex: 1, padding: '1rem', background: 'none', border: 'none', borderBottom: !isLogin ? '2px solid var(--primary)' : '2px solid transparent', color: !isLogin ? 'var(--primary)' : 'var(--text-muted)', fontWeight: !isLogin ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s' }}
              onClick={() => handleModeChange(false)}
              disabled={isBusy}
            >
              Sign Up
            </button>
          </div>

          <div className="auth-callout auth-callout-info" style={{ marginBottom: '1rem' }}>
            <MailCheck size={16} />
            <span>We send a one-time password to your email, and the dashboard opens only after that OTP is verified.</span>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input 
                type="text" 
                name="name" 
                value={formData.name} 
                onChange={handleChange} 
                className="form-input" 
                placeholder="e.g. Mr. Smith"
                required 
                disabled={authStep === 'verify'}
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Email Address *</label>
              <input 
                type="email" 
                name="email" 
                value={formData.email} 
                onChange={handleChange} 
                className="form-input" 
                placeholder="e.g. teacher@school.edu"
                required
                disabled={authStep === 'verify'}
              />
            </div>

            {!isLogin && (
              <div className="form-group">
                <label className="form-label">Department</label>
                <input 
                  type="text" 
                  name="department" 
                  value={formData.department} 
                  onChange={handleChange} 
                  className="form-input" 
                  placeholder="e.g. Science"
                  disabled={authStep === 'verify'}
                />
              </div>
            )}

            {authStep === 'verify' && (
              <div className="otp-panel">
                <div className="otp-panel-header">
                  <div>
                    <h4>{isLogin ? 'Verify login OTP' : 'Verify sign-up OTP'}</h4>
                    <p>Enter the 6-digit code sent to {formData.email.trim()}.</p>
                  </div>
                  <div className="otp-timer">{timeRemaining}s</div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">One-Time Password</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={OTP_LENGTH}
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH));
                      setOtpError('');
                    }}
                    className="form-input otp-input"
                    placeholder="Enter 6-digit OTP"
                    required
                    disabled={isBusy}
                  />
                </div>

                <div className="otp-actions">
                  <button type="button" className="btn btn-secondary" onClick={resetOtpState} disabled={isBusy}>
                    <RotateCcw size={16} />
                    Change details
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleResendOtp} disabled={isBusy}>
                    <MailCheck size={16} />
                    Resend OTP
                  </button>
                </div>
              </div>
            )}

            {otpError && (
              <div className="auth-callout auth-callout-error" style={{ marginTop: '1rem' }}>
                <AlertCircle size={16} />
                <span>{otpError}</span>
              </div>
            )}

            {otpInfo && (
              <div className="auth-callout auth-callout-info" style={{ marginTop: '1rem' }}>
                <MailCheck size={16} />
                <span>{otpInfo}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem', display: 'flex', justifyContent: 'center' }} disabled={isBusy}>
              {authStep === 'details' ? (
                <>
                  <MailCheck size={18} />
                  {pendingAction === 'send' ? 'Sending OTP...' : 'Send OTP'}
                </>
              ) : (
                <>
                  {isLogin ? <LogIn size={18} /> : <UserPlus size={18} />}
                  {pendingAction === 'verify'
                    ? 'Verifying OTP...'
                    : isLogin
                      ? 'Verify and Login'
                      : 'Verify and Create Account'}
                </>
              )}
            </button>
          </form>

          <div className="auth-divider">
            <span>or continue with</span>
          </div>

          {GOOGLE_CLIENT_ID ? (
            <div>
              <div className="auth-provider-header">
                <h4>{isLogin ? 'Log in with Google' : 'Create account with Google'}</h4>
                <p>{isLogin ? 'Use your Google faculty profile to enter the portal.' : 'Use your Google profile to start a faculty session instantly.'}</p>
              </div>
              <div ref={googleButtonRef} className="google-auth-slot"></div>
              <p className="auth-helper">Google uses your verified profile name and email for this faculty session.</p>
              {googleError && (
                <div className="auth-callout auth-callout-error" style={{ marginTop: '0.75rem' }}>
                  <AlertCircle size={16} />
                  <span>{googleError}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-callout">
              <AlertCircle size={16} />
              <span>Google login and sign-up are wired in. Add `VITE_GOOGLE_CLIENT_ID` to enable the Google button.</span>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
