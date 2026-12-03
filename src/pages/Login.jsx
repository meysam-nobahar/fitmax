import { useState } from 'react';
import { IconLock, IconUser, IconLogin2 } from '@tabler/icons-react';
import { useAuth } from '../auth.jsx';
import { Spinner } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message || 'ورود ناموفق بود');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-shell">
      <form className="login-card" onSubmit={submit}>
        <img src="/fitmax-logo.png" alt="FITMAX HUB" className="login-logo" />
        <h1 className="login-title">ورود به FITMAX HUB</h1>
        <p className="login-sub">سامانه مدیریت مشتریان و یادآوری تولد</p>

        <div className="field">
          <label className="label">نام کاربری</label>
          <div className="input-icon">
            <IconUser size={18} />
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
            />
          </div>
        </div>

        <div className="field">
          <label className="label">رمز عبور</label>
          <div className="input-icon">
            <IconLock size={18} />
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
        </div>

        {error && <div className="form-error">{error}</div>}

        <button className="btn btn-primary w-full" type="submit" disabled={busy || !username || !password}>
          {busy ? <Spinner /> : <IconLogin2 size={19} />}
          ورود
        </button>
      </form>
    </div>
  );
}
