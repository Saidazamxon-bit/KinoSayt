import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import Icon from '../components/Icon';
import Mascot from '../components/Mascot';
import SmartImage from '../components/SmartImage';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../store/AuthContext';
import { useToast } from '../store/ToastContext';
import { DEMO } from '../data/catalog';

export function Field({ label, error, icon, right, as, ...props }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field__label">{label}</span>
      <span className="field__box">
        {icon && <Icon name={icon} size={18} />}
        {as === 'textarea' ? <textarea {...props} /> : <input {...props} />}
        {right}
      </span>
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

const COLLAGE = DEMO.slice(0, 12);

export default function Auth({ mode }) {
  const isReg = mode === 'register';
  useDocumentTitle(isReg ? 'Ro‘yxatdan o‘tish' : 'Kirish');
  const { login, register, mode: authMode } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [mood, setMood] = useState('wave');

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined, form: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (isReg && form.name.trim().length < 2) er.name = 'Ismingizni kiriting';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) er.email = 'To‘g‘ri email kiriting';
    if (form.password.length < 8) er.password = 'Kamida 8 belgi';
    if (Object.keys(er).length) { setErrors(er); setMood('sad'); return; }
    setBusy(true);
    try {
      const u = isReg ? await register(form) : await login(form);
      toast({ title: isReg ? `Xush kelibsiz, ${u.name.split(' ')[0]}!` : `Qaytganingizdan xursandmiz, ${u.name.split(' ')[0]}!`, mood: 'love' });
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setMood('sad');
      setErrors(err.field ? { [err.field]: err.message } : { form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page auth">
      <div className="auth__art" aria-hidden="true">
        <div className="auth__collage">
          {COLLAGE.map((m) => <SmartImage key={m.id} path={m.poster} size="w342" title={m.title} />)}
        </div>
        <div className="auth__art-shade" />
        <div className="auth__art-copy">
          <Mascot mood={mood} size={150} />
          <h2>Har bir kecha — yangi premyera.</h2>
          <p>Ro‘yxatlar, davom ettirish va shaxsiy tavsiyalar barcha qurilmalaringizda.</p>
        </div>
      </div>

      <div className="auth__panel">
        <div className="auth__top"><Logo /></div>
        <form className="auth__form" onSubmit={submit} noValidate>
          <h1>{isReg ? 'Hisob yaratish' : 'Hisobga kirish'}</h1>
          <p className="auth__lead">
            {isReg ? 'Bir daqiqada ro‘yxatdan o‘ting va kuzatishni boshlang.' : 'Ko‘rishni to‘xtagan joyingizdan davom ettiring.'}
          </p>
          {errors.form && <div className="alert alert--error"><Icon name="info" size={18} /> {errors.form}</div>}
          {isReg && <Field label="Ism" icon="user" value={form.name} onChange={set('name')} autoComplete="name" error={errors.name} onFocus={() => setMood('happy')} />}
          <Field label="Email" icon="mail" type="email" value={form.email} onChange={set('email')} autoComplete="email" error={errors.email} onFocus={() => setMood('happy')} />
          <Field
            label="Parol"
            icon="lock"
            type={show ? 'text' : 'password'}
            value={form.password}
            onChange={set('password')}
            autoComplete={isReg ? 'new-password' : 'current-password'}
            error={errors.password}
            onFocus={() => setMood(show ? 'surprised' : 'wink')}
            right={
              <button type="button" className="field__eye" onClick={() => { setShow((s) => !s); setMood(show ? 'wink' : 'surprised'); }} aria-label={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}>
                <Icon name="eye" size={18} />
              </button>
            }
          />
          <button className="btn btn--primary btn--lg btn--block" disabled={busy}>
            {busy ? <span className="btn__spin" /> : isReg ? 'Ro‘yxatdan o‘tish' : 'Kirish'}
          </button>
          <p className="auth__switch">
            {isReg ? 'Hisobingiz bormi?' : 'Kinora’da yangimisiz?'}{' '}
            <Link to={isReg ? '/login' : '/register'} state={location.state}>{isReg ? 'Kirish' : 'Hisob yaratish'}</Link>
          </p>
          {authMode === 'local' && (
            <p className="auth__note">
              <Icon name="info" size={14} /> Server ulanmagan: hisob shu brauzerda saqlanadi (demo rejim).
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
