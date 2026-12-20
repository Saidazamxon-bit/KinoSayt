import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Mascot from '../components/Mascot';
import Icon from '../components/Icon';
import { LogoMark } from '../components/Logo';
import { Field } from './Auth';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { api } from '../services/http';
import { useToast } from '../store/ToastContext';
import { useAuth } from '../store/AuthContext';
import { DB_CATALOG } from '../data/genres';

export function NotFound() {
  useDocumentTitle('Sahifa topilmadi');
  return (
    <div className="page notfound">
      <div className="notfound__num" aria-hidden="true">4<span><Mascot mood="surprised" size={170} /></span>4</div>
      <h1>Bu sahna montajdan kesib tashlangan</h1>
      <p>Siz izlagan sahifa mavjud emas yoki boshqa joyga ko‘chirilgan.</p>
      <div className="notfound__actions">
        <Link to="/" className="btn btn--primary"><Icon name="home" size={16} /> Bosh sahifa</Link>
        <Link to="/search" className="btn btn--glass"><Icon name="search" size={16} /> Qidiruv</Link>
      </div>
    </div>
  );
}

const VALUES = [
  ['film', 'Kino madaniyati', 'Biz kontentni algoritm uchun emas, tomoshabin uchun saralaymiz: klassikadan yangi premyeragacha.'],
  ['spark', 'Anime — birinchi darajali', 'Mavsumlar, qismlar va subtitrlar bilan anime uchun alohida tajriba.'],
  ['eye', 'Toza interfeys', 'Reklama shovqinisiz, tez va qulay — telefonda ham, katta ekranda ham.'],
  ['lock', 'Maxfiylik', 'Ro‘yxatlaringiz va tarixingiz faqat sizga tegishli. Kalitlar server tomonida saqlanadi.'],
];

export function About() {
  useDocumentTitle('Biz haqimizda');
  return (
    <div className="page page--padded about container">
      <section className="about__hero">
        <div>
          <span className="eyebrow">Biz haqimizda</span>
          <h1>Kinora — kino sevuvchilar uchun yaratilgan uy.</h1>
          <p>Biz filmlar, seriallar va animeni bitta, chiroyli va tez platformada jamlaymiz. Har bir sahifa sizni keyingi sevimli hikoyangizga olib borish uchun ishlangan.</p>
        </div>
        <div className="about__mascot">
          <Mascot mood="wave" size={220} />
          <div className="about__bubble">Salom! Men <b>Kiko</b>. Klapper-qisqichim — sahnalar hech qachon tugamasligi ramzi.</div>
        </div>
      </section>
      <section className="about__values">
        {VALUES.map(([i, t, d]) => (
          <article key={t} className="panel value">
            <span className="value__icon"><Icon name={i} size={22} /></span>
            <h3>{t}</h3>
            <p>{d}</p>
          </article>
        ))}
      </section>
      <section className="about__brand panel">
        <LogoMark size={72} />
        <div>
          <h3>Brend</h3>
          <p>«K» belgisining yelkalari «play» uchburchagini hosil qiladi, oltin yulduzcha esa sahna projektorini anglatadi. Qizil va binafsha — kinozal pardasi va kechki ekran nuri.</p>
        </div>
        <div className="about__swatches">
          {['#f2792b', '#f2a65a', '#ffc94d', '#141721', '#0a0b10'].map((c) => <span key={c} style={{ background: c }} title={c} />)}
        </div>
      </section>
      {!DB_CATALOG && <p className="about__credit">Film ma’lumotlari va rasmlari <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a> tomonidan taqdim etiladi.</p>}
    </div>
  );
}

export function Contact() {
  useDocumentTitle('Aloqa');
  const { user } = useAuth();
  const toast = useToast();
  const [sp] = useSearchParams();
  const plan = sp.get('plan');
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', topic: sp.get('topic') || 'general', message: plan ? `Assalomu alaykum! «${plan === 'yearly' ? 'Premium Yillik' : 'Premium'}» tarifiga obuna bo‘lmoqchiman.` : '' });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle');
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Ismingizni kiriting';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) er.email = 'To‘g‘ri email kiriting';
    if (form.message.trim().length < 10) er.message = 'Xabar kamida 10 belgidan iborat bo‘lsin';
    if (Object.keys(er).length) return setErrors(er);
    setState('sending');
    try {
      await api('/contact', { method: 'POST', body: form });
      setState('sent');
      toast({ title: 'Xabaringiz yuborildi', text: 'Tez orada javob beramiz.', mood: 'love' });
    } catch (err) {
      setState('idle');
      if (err.field) setErrors({ [err.field]: err.message });
      else setErrors({ form: err.status === 0 || err.data?.code === 'bad_response' ? 'Server hozircha mavjud emas. Iltimos, keyinroq urinib ko‘ring.' : err.message });
    }
  };

  return (
    <div className="page page--padded contact container">
      <div className="contact__intro">
        <span className="eyebrow">Aloqa</span>
        <h1>Savol, taklif yoki muammo bormi?</h1>
        <p>Jamoamiz har bir xabarni o‘qiydi. Odatda bir ish kuni ichida javob beramiz.</p>
        <ul className="contact__list">
          <li><Icon name="mail" size={18} /> support@kinora.uz</li>
          <li><Icon name="location" size={18} /> Toshkent, O‘zbekiston</li>
          <li><Icon name="clock" size={18} /> Du–Ju, 09:00–18:00</li>
        </ul>
      </div>
      <div className="panel contact__form">
        {state === 'sent' ? (
          <div className="contact__done">
            <Mascot mood="love" size={130} />
            <h2>Rahmat, {form.name.split(' ')[0]}!</h2>
            <p>Xabaringiz qabul qilindi.</p>
            <button className="btn btn--glass" onClick={() => { setForm((f) => ({ ...f, message: '' })); setState('idle'); }}>Yana yozish</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="form-2">
              <Field label="Ism" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
              <Field label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
            </div>
            <div className="field">
              <span className="field__label">Mavzu</span>
              <div className="seg-group">
                {[['general', 'Umumiy'], ['premium', 'Premium'], ['bug', 'Xatolik'], ['content', 'Kontent'], ['partner', 'Hamkorlik']].map(([v, l]) => (
                  <button type="button" key={v} className={`seg ${form.topic === v ? 'active' : ''}`} onClick={() => setForm((f) => ({ ...f, topic: v }))}>{l}</button>
                ))}
              </div>
            </div>
            <Field label="Xabar" as="textarea" rows={6} value={form.message} onChange={set('message')} error={errors.message} placeholder="Bizga nima haqida yozmoqchisiz?" />
            {errors.form && <div className="alert alert--error"><Icon name="info" size={18} /> {errors.form}</div>}
            <button className="btn btn--primary btn--lg" disabled={state === 'sending'}>
              {state === 'sending' ? <span className="btn__spin" /> : <><Icon name="send" size={16} /> Yuborish</>}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
