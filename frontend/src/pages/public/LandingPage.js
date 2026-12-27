import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowRight, Check, Mail, Menu, MessageCircle, Phone, Send, X } from 'lucide-react';
import ChaosToOrder from '../../components/marketing/ChaosToOrder';
import OrderJourney from '../../components/marketing/OrderJourney';
import { usePageMeta } from '../../utils/seo';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import { DashboardPreview, KdsDemo, OrdersPreview, PosDemo, QrPreview, TablesPreview } from '../../components/marketing/previews';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

const FAQS = [
  {
    q: 'Can multiple restaurants use SwiftDesk on the same platform?',
    a: 'Yes. SwiftDesk is engineered with strict multi-tenant isolation. Each restaurant has a completely private workspace for its orders, menu, staff, tables, bills, and reports.',
  },
  {
    q: 'Do customers need to install an app or sign up to order via QR?',
    a: 'No. Customers simply scan the table QR code with their phone camera, browse your live menu, place their order, and track preparation status in real time.',
  },
  {
    q: 'Can I restrict what cashiers and kitchen staff can access?',
    a: 'Yes. Every role (Owner, Manager, Cashier, Kitchen Staff) is enforced on the backend API so staff only see and perform actions permitted for their role.',
  },
  {
    q: 'Does SwiftDesk work on tablets and mobile phones?',
    a: 'Yes. The entire platform is responsive across desktop billing counters, kitchen tablets, and mobile phones, and is structured for future Android app packaging.',
  },
  {
    q: 'How does billing and receipt sharing work?',
    a: 'SwiftDesk supports Cash, UPI, Card, and manual payment methods with automatic tax, discount, and round-off math, printable 80mm thermal receipts, text download, and one-tap sharing.',
  },
];

const NAV = [
  ['#product', 'Product'],
  ['#workflow', 'How It Works'],
  ['#pricing', 'Pricing'],
  ['#faq', 'FAQ'],
  ['#contact', 'Contact'],
];

const EMAIL = 'shiftdeskcontact@gmail.com';
const PHONE = '+91 8708878008';
const CONTACTS = [
  { icon: Mail, label: 'Email', value: EMAIL, href: `mailto:${EMAIL}` },
  { icon: Phone, label: 'Call', value: PHONE, href: 'tel:+918708878008' },
  { icon: MessageCircle, label: 'WhatsApp', value: PHONE, href: 'https://wa.me/918708878008' },
];

const PROBLEMS = [
  ['Guests wait to order', 'Each table has a QR code, so guests can order from their phone.'],
  ['Slips get lost or misread', 'Orders appear on the kitchen screen with items, notes and table number.'],
  ['Billing is slow', 'The cashier taps dishes or opens the order, and tax and discounts are calculated.'],
  ['No clear picture of the day', 'The dashboard shows revenue, pending orders and payments.'],
];

const SHOWCASE = [
  {
    title: 'Restaurant Dashboard',
    text: "See how today is going the moment you sign in: revenue, orders and what's still pending.",
    points: ['Live figures from your own bills', 'Seven-day sales and payment split', 'Recent orders and transactions'],
    Preview: DashboardPreview,
  },
  {
    id: 'pos',
    title: 'Fast POS Billing',
    text: 'Staff tap dishes to build an order, adjust quantities, pick how the guest paid and generate the bill on one screen.',
    points: ['Select items and sizes, add extras', 'Item and bill discounts with GST', 'Record Cash, UPI, Card or Other payments', 'Print 80mm receipts or share them'],
    Preview: PosDemo,
  },
  {
    title: 'Order Management',
    text: 'Dine-in, takeaway, online and QR orders sit in one list, with payment and kitchen status side by side.',
    points: ['Filter by status and order type', 'Search by order, bill, customer or table', 'Collect payment from the order'],
    Preview: OrdersPreview,
  },
  {
    title: 'Table Management',
    text: 'Know which tables are free, occupied or reserved, and start or close an order from the table itself.',
    points: ['Zones and seating capacity', 'Active bill shown on each table', 'A separate QR code per table'],
    Preview: TablesPreview,
  },
  {
    id: 'kds',
    title: 'Kitchen Display System',
    text: 'Orders from the counter or a table QR show up digitally in the kitchen. Cooks move each one from New to Preparing to Ready with a single tap.',
    points: ['Large, readable tickets with notes and add-ons', 'Status updates reach the counter live', 'Runs in a browser on a tablet or screen'],
    Preview: KdsDemo,
  },
  {
    title: 'QR Ordering',
    text: 'Guests scan the code on their table, browse your menu and order without installing an app or signing up.',
    points: ['Orders attach to the right table', 'Menu changes show straight away', 'Guests can track their order'],
    Preview: QrPreview,
  },
];

const FLOW = [
  ['Customer order', 'At the counter or by table QR'],
  ['Restaurant dashboard', 'The order is logged and visible'],
  ['Kitchen display', 'The ticket reaches the cooks'],
  ['Preparation', 'Status moves to Preparing, then Ready'],
  ['Order completion', 'Served or handed over'],
  ['Billing', 'Payment recorded and bill printed'],
];

function Reveal({ children, className }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.4 }}>
      {children}
    </motion.div>
  );
}

const H2 = ({ children }) => <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{children}</h2>;

const SEO = {
  title: 'SwiftDesk — Restaurant POS, QR Ordering & Kitchen Display Software',
  description: 'Restaurant and café management software: fast POS billing with GST, table QR ordering, kitchen display system, table management and sales reports.',
  path: '/',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  },
};

function LandingPage() {
  usePageMeta(SEO);
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [menuOpen, setMenuOpen] = useState(false);
  const [supportForm, setSupportForm] = useState({
    name: '',
    email: '',
    phone: '',
    businessName: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/subscriptions/plans')
      .then((res) => {
        if (res.data?.success) setPlans(res.data.data || []);
      })
      .catch(() => {});
  }, []);

  async function handleSupportSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/support', supportForm);
      toast.success(res.data?.message || 'Message sent to SwiftDesk support.');
      setSupportForm({ name: '', email: '', phone: '', businessName: '', subject: '', message: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
    <div id="top" className="sd-light min-h-screen overflow-x-clip">
      <header className="sticky top-0 z-40 bg-white/95 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a href="#top"><SwiftDeskLogo size="sm" theme="light" /></a>
          <nav className="hidden md:flex gap-7 text-sm text-slate-600">
            {NAV.map(([href, label]) => <a key={href} href={href} className="hover:text-slate-900">{label}</a>)}
          </nav>
          <div className="flex items-center gap-1.5">
            <Link to="/login" className="sd-btn-ghost">Login</Link>
            <Link to="/register" className="sd-btn-primary !py-2 hidden sm:inline-flex">Get Started</Link>
            <button type="button" onClick={() => setMenuOpen((v) => !v)} className="md:hidden p-2 rounded-lg hover:bg-slate-100" aria-label="Menu" aria-expanded={menuOpen}>
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menuOpen && (
            <motion.nav initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="md:hidden overflow-hidden border-t border-slate-100">
              <div className="px-4 py-2">
                {NAV.map(([href, label]) => <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block py-2.5 text-sm text-slate-700">{label}</a>)}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <section className="px-4 sm:px-6 pt-14 sm:pt-20 pb-16 text-center">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-slate-900">One Platform, Every Order.</h1>
          <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Everything your restaurant needs to manage orders, billing, tables and kitchen operations — all in one simple platform.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
            <Link to="/register" className="sd-btn-primary !px-6 !py-3">Get Started <ArrowRight className="w-4 h-4" /></Link>
            <a href="#product" className="sd-btn-secondary !px-6 !py-3">Explore the Platform</a>
          </div>
        </motion.div>
        <div className="max-w-5xl mx-auto mt-12"><DashboardPreview /></div>
      </section>

      <ChaosToOrder />
      <OrderJourney />

      <section className="px-4 sm:px-6 py-16 sm:py-20">
        <Reveal className="max-w-4xl mx-auto">
          <H2>Problems we help restaurants solve</H2>
          <ul className="mt-6 grid sm:grid-cols-2 gap-3">
            {PROBLEMS.map(([problem, fix]) => (
              <li key={problem} className="sd-panel p-4">
                <p className="text-sm font-semibold text-slate-900">{problem}</p>
                <p className="mt-1 text-sm text-slate-600 flex gap-2"><Check className="w-4 h-4 mt-0.5 shrink-0 text-blue-600" />{fix}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section id="product" className="scroll-mt-16 bg-white border-y border-slate-200 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto divide-y divide-slate-100">
          {SHOWCASE.map(({ id, title, text, points, Preview }, i) => (
            <Reveal key={title} className="py-14 sm:py-20 grid lg:grid-cols-5 gap-8 lg:gap-12 items-center">
              <div id={id} className={`lg:col-span-2 scroll-mt-20 ${i % 2 ? 'lg:order-2' : ''}`}>
                <H2>{title}</H2>
                <p className="mt-3 text-slate-600 leading-relaxed">{text}</p>
                <ul className="mt-5 space-y-2.5">
                  {points.map((p) => (
                    <li key={p} className="flex gap-2.5 text-sm text-slate-700"><Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />{p}</li>
                  ))}
                </ul>
              </div>
              <div className="lg:col-span-3 min-w-0"><Preview /></div>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="workflow" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20">
        <Reveal className="max-w-6xl mx-auto">
          <H2>How SwiftDesk works</H2>
          <ol className="mt-8 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
            {FLOW.map(([title, text], i) => (
              <li key={title} className="sd-panel p-4">
                <span className="text-xs font-semibold text-blue-600">Step {i + 1}</span>
                <p className="mt-1 text-sm font-semibold text-slate-900">{title}</p>
                <p className="mt-1 text-xs text-slate-500">{text}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section id="pricing" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20 bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
                        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
              Plans and pricing
            </h2>
            <div className="mt-5 inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  billingCycle === 'monthly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  billingCycle === 'yearly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                Yearly
              </button>
            </div>
          </div>

          {plans.length === 0 && (
            <p className="text-center text-sm text-slate-500">Plan details are loading. If they don't appear, contact us below.</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
              return (
                <div
                  key={plan.code}
                  className={`sd-card p-6 flex flex-col ${
                    plan.isHighlighted ? '!border-blue-600' : ''
                  }`}
                >
                  {plan.isHighlighted && (
                    <span className="self-start text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 mb-3">
                      Recommended
                    </span>
                  )}
                  <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                  <p className="text-xs text-slate-500 mt-1">{plan.description}</p>
                  <div className="mt-5 mb-4">
                    <span className="text-3xl font-bold text-slate-900">₹{Number(price).toLocaleString('en-IN')}</span>
                    <span className="text-xs text-slate-500"> / {billingCycle === 'yearly' ? 'year' : 'month'}</span>
                    {plan.trialDays > 0 && (
                      <p className="text-[11px] text-blue-600 font-medium mt-1">
                        Includes {plan.trialDays}-day free trial
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 mb-3 text-center">
                    <div className="rounded-lg bg-slate-50 border border-slate-100 py-1.5">
                      <p className="text-xs font-bold text-slate-900 tabular-nums">{plan.limits?.maxStaff || '-'}</p>
                      <p className="text-[10px] text-slate-500">Staff</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-100 py-1.5">
                      <p className="text-xs font-bold text-slate-900 tabular-nums">{plan.limits?.maxTables || '-'}</p>
                      <p className="text-[10px] text-slate-500">Tables</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-100 py-1.5">
                      <p className="text-xs font-bold text-slate-900 tabular-nums">{plan.limits?.maxMenuItems || '-'}</p>
                      <p className="text-[10px] text-slate-500">Dishes</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${plan.modules?.kds ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                      {plan.modules?.kds ? '✓ Kitchen Screen' : 'No KDS'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${plan.modules?.exports ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                      {plan.modules?.exports ? '✓ Excel/CSV' : 'No Exports'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${plan.modules?.mobileApp ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                      {plan.modules?.mobileApp ? '✓ Branded App' : 'No App'}
                    </span>
                  </div>
                  <ul className="space-y-2.5 flex-1 mb-6">
                    {(plan.features || []).map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to={`/register?plan=${plan.code}`}
                    className={plan.isHighlighted ? 'sd-btn-primary w-full' : 'sd-btn-secondary w-full'}
                  >
                    Get Started
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>


      <section id="faq" className="scroll-mt-16 px-4 sm:px-6 py-16">
        <Reveal className="max-w-3xl mx-auto">
          <H2>Common questions</H2>
          <div className="mt-6 sd-panel divide-y divide-slate-100">
            {FAQS.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="cursor-pointer text-sm font-semibold text-slate-900">{f.q}</summary>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </section>

      <section id="contact" className="scroll-mt-16 px-4 sm:px-6 py-16 bg-white border-t border-slate-200">
        <Reveal className="max-w-6xl mx-auto grid lg:grid-cols-5 gap-10">
          <div className="lg:col-span-2">
            <H2>Talk to us</H2>
            <p className="mt-3 text-slate-600">Questions about setting up your restaurant? Reach us directly or send a message.</p>
            <ul className="mt-6 space-y-3">
              {CONTACTS.map(({ icon: Icon, label, value, href }) => (
                <li key={label}>
                  <a href={href} target={href.startsWith('https') ? '_blank' : undefined} rel="noreferrer" className="sd-panel flex items-center gap-3 p-3.5 hover:!border-blue-300">
                    <Icon className="w-5 h-5 text-blue-600 shrink-0" />
                    <span className="min-w-0"><span className="block text-xs text-slate-500">{label}</span><span className="block text-sm font-semibold break-all">{value}</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-3">
          <form onSubmit={handleSupportSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="sd-label">Your Name *</label>
              <input
                required
                className="sd-input"
                placeholder="Full name"
                value={supportForm.name}
                onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="sd-label">Email Address *</label>
              <input
                required
                type="email"
                className="sd-input"
                placeholder="you@restaurant.com"
                value={supportForm.email}
                onChange={(e) => setSupportForm({ ...supportForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className="sd-label">Phone</label>
              <input
                className="sd-input"
                placeholder="+91 ..."
                value={supportForm.phone}
                onChange={(e) => setSupportForm({ ...supportForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="sd-label">Restaurant / Café Name</label>
              <input
                className="sd-input"
                placeholder="Your business name"
                value={supportForm.businessName}
                onChange={(e) => setSupportForm({ ...supportForm, businessName: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="sd-label">Subject *</label>
              <input
                required
                className="sd-input"
                placeholder="How can we help?"
                value={supportForm.subject}
                onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="sd-label">Message *</label>
              <textarea
                required
                rows={4}
                className="sd-input resize-none"
                placeholder="Share details about your question or setup needs..."
                value={supportForm.message}
                onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" disabled={submitting} className="sd-btn-primary !px-6">
                <Send className="w-4 h-4" />
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </div>
          </form>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-slate-200 px-4 sm:px-6 py-8">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-slate-600">
          <SwiftDeskLogo size="sm" theme="light" />
          <nav className="flex flex-wrap justify-center gap-5">
            {NAV.map(([href, label]) => <a key={href} href={href} className="hover:text-slate-900">{label}</a>)}
            <Link to="/login" className="hover:text-slate-900">Login</Link>
            <Link to="/super-admin/login" className="hover:text-slate-900">Platform Admin</Link>
          </nav>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} SwiftDesk</p>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
}

export default LandingPage;
