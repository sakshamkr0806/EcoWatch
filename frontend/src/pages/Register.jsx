import { jwtDecode } from 'jwt-decode';
import { useState, useEffect, useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/common/Icons';

// Load Google Identity Services script once globally (React StrictMode safe)
const googleGsiPromise = (() => {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.body.appendChild(script);
  });
})();

export default function Register() {
  const { user, register: authRegister, googleLogin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [credentialReceived, setCredentialReceived] = useState(false);
  const googleButtonRef = useRef(null);

  if (user) return <Navigate to="/" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Validate Client ID on mount and initialize Google button
  useEffect(() => {
    const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

    if (!clientId) {
      console.warn('Google Sign-Up: Client ID not configured');
      return;
    }

    if (!clientId.endsWith('.apps.googleusercontent.com')) {
      console.warn('Google Sign-Up: Invalid Client ID format');
      return;
    }

    const initGoogleButton = async () => {
      try {
        await googleGsiPromise;

        if (!window.google?.accounts?.id) {
          throw new Error('Google API not available after script load');
        }

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            setCredentialReceived(true);
            if (!response.credential) {
              console.error('Google Sign-Up: No credential received');
              return;
            }

            const idToken = response.credential;
            if (!idToken) {
              console.error('Google Sign-Up: No credential received');
              return;
            }

            const payload = jwtDecode(idToken);
            const accountName = payload.name || 'Google Account';

            googleLogin(idToken)
              .then((result) => {
                if (result) {
                  navigate('/', { replace: true });
                }
              })
              .catch((err) => {
                console.error('Backend Google authentication failed:', err);
                setServerError(`Authentication with ${accountName} failed. This usually means your account isn't configured yet.`);
              });
          },
        });

        const container = googleButtonRef.current;
        if (!container) {
          console.error('Google Sign-Up: Button container not found');
          return;
        }

        window.google.accounts.id.renderButton(container, {
          theme: 'outline',
          size: 'standard',
          text: 'signup_with',
          shape: 'rectangle',
        });
      } catch (e) {
        console.error('Google Sign-Up initialization failed:', e);
      }
    };

    initGoogleButton();
  }, []);

  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setServerError('');
    setError(null);
    const next = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address.';
    if (form.password.length < 6) next.password = 'Password must be at least 6 characters.';
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      await authRegister({ name: form.name, email: form.email, password: form.password });
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <span className="brand-mark brand-mark-lg"><Icon name="drop" size={22} /></span>
          <h1>EcoWatch</h1>
          <p>Air &amp; Water Quality Monitoring</p>
        </div>

        <h2 className="auth-title">Create account</h2>
        <p className="auth-sub">Join the monitoring team.</p>

        {serverError && <div className="banner banner-error mb-14">{serverError}</div>}

        {/* Google Sign-Up button - always render for GIS initialization */}
        {/* Google Identity Services will replace this empty button with actual UI */}
        <div ref={googleButtonRef} style={{display: 'flex', justifyContent: 'center'}}></div>
        <div className="divider text-center" style={{ minHeight: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>or</div>

        {(!error || credentialReceived) && (
          <>
            {/* Development-only message when Google credential received */}
            {credentialReceived && !serverError && (
              <p className="banner banner-success mb-14">Google credential received. EcoWatch backend integration is pending.</p>
            )}

             <form onSubmit={submit} noValidate>
               <div className="form-field">
                 <label className="label" htmlFor="reg-name">Full name</label>
                 <input id="reg-name" className="input" value={form.name} onChange={set('name')} placeholder="Your name" />
                 {errors.name && <p className="field-error">{errors.name}</p>}
               </div>
               <div className="form-field mt-14">
                 <label className="label" htmlFor="reg-email">Email</label>
                 <input id="reg-email" type="email" className="input" value={form.email} onChange={set('email')} placeholder="you@ems.io" />
                 {errors.email && <p className="field-error">{errors.email}</p>}
               </div>
               <div className="form-grid mt-14">
                 <div className="form-field">
                   <label className="label" htmlFor="reg-pass">Password</label>
                   <input id="reg-pass" type="password" className="input" value={form.password} onChange={set('password')} placeholder="min. 6 characters" />
                   {errors.password && <p className="field-error">{errors.password}</p>}
                 </div>
                 <div className="form-field">
                   <label className="label" htmlFor="reg-confirm">Confirm</label>
                   <input id="reg-confirm" type="password" className="input" value={form.confirm} onChange={set('confirm')} placeholder="repeat password" />
                   {errors.confirm && <p className="field-error">{errors.confirm}</p>}
                 </div>
               </div>

               <button type="submit" className="btn btn-primary btn-block mt-18" disabled={busy}>
                 {busy ? 'Creating account…' : 'Create account'}
               </button>
             </form>

            <p className="auth-alt">
              Already registered? <Link to="/login">Sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
