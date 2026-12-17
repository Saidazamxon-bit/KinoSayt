import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Mascot from '../components/Mascot';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useToast } from '../store/ToastContext';

const PLANS = [
  { id: 'free', name: 'Bepul', price: '0', period: 'doimiy', note: 'Katalog bilan tanishish uchun', features: ['Katalog va treylerlar', 'Ro‘yxatlar va sevimlilar', '720p sifat', 'Reklama bilan'], cta: 'Joriy tarif' },
  { id: 'monthly', name: 'Premium', price: '29 000', period: 'oyiga', note: 'Eng ko‘p tanlanadigan', features: ['Barcha film, serial va anime', '1080p Full HD', 'Reklamasiz', 'Yangi qismlar birinchi bo‘lib', '2 ta qurilma'], cta: 'Obuna bo‘lish', featured: true },
  { id: 'yearly', name: 'Premium Yillik', price: '249 000', period: 'yiliga', note: '2 oyga yaqin tejaysiz', features: ['Premium’dagi hamma narsa', '4 ta qurilma', 'Oflayn yuklab olish', 'Ustuvor qo‘llab-quvvatlash'], cta: 'Yillik obuna' },
];
const FAQ = [
  ['Obunani istalgan payt bekor qilsam bo‘ladimi?', 'Ha. Obuna joriy davr oxirigacha amal qiladi, keyingi to‘lov olinmaydi.'],
  ['Qaysi qurilmalarda ishlaydi?', 'Kinora brauzer orqali kompyuter, planshet, telefon va Smart TV’larda ishlaydi.'],
  ['To‘lov qanday amalga oshiriladi?', 'Mahalliy to‘lov tizimlari orqali. To‘lov ulanmaguncha so‘rovingizni qabul qilib, siz bilan bog‘lanamiz.'],
  ['Bepul tarifda nimalar bor?', 'Katalog, treylerlar, ro‘yxatlar va ayrim kontentni reklama bilan ko‘rish mumkin.'],
];

export default function Premium() {
  useDocumentTitle('Premium');
  const [open, setOpen] = useState(0);
  const toast = useToast();
  const navigate = useNavigate();
  const choose = (p) => {
    if (p.id === 'free') return;
    toast({ title: `${p.name} tanlandi`, text: 'So‘rovingizni yuboring — siz bilan bog‘lanamiz.', mood: 'love' });
    navigate(`/contact?topic=premium&plan=${p.id}`);
  };

  return (
    <div className="page page--padded premium container">
      <header className="premium__hero">
        <div>
          <span className="kicker">Kinora Premium</span>
          <h1>Sevimli hikoyangiz to‘xtovsiz davom etadi.</h1>
          <p>Reklamasiz, Full HD sifatda va yangi qismlarni birinchilardan bo‘lib tomosha qiling.</p>
        </div>
        <Mascot mood="love" size={170} />
      </header>

      <div className="plans">
        {PLANS.map((p) => (
          <article key={p.id} className={`plan ${p.featured ? 'plan--featured' : ''}`}>
            <div className="plan__top">
              <span className="kicker">{p.note}</span>
              <h3>{p.name}</h3>
              <div className="plan__price"><strong>{p.price}</strong> <span>so‘m / {p.period}</span></div>
            </div>
            <ul>
              {p.features.map((f) => <li key={f}><Icon name="check" size={16} /> {f}</li>)}
            </ul>
            <button className={`btn ${p.featured ? 'btn--primary' : 'btn--ghost'} btn--block`} onClick={() => choose(p)} disabled={p.id === 'free'}>
              {p.cta} {p.id !== 'free' && <Icon name="arrowRight" size={16} />}
            </button>
          </article>
        ))}
      </div>

      <section className="faq">
        <div>
          <span className="kicker">Savollar</span>
          <h2>Ko‘p so‘raladigan savollar</h2>
        </div>
        <div className="faq__list">
          {FAQ.map(([q, a], i) => (
            <div key={q} className={`faq__item ${open === i ? 'is-open' : ''}`}>
              <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
                <small>{String(i + 1).padStart(2, '0')}</small> {q} <Icon name="plus" size={18} />
              </button>
              {open === i && <p>{a}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
