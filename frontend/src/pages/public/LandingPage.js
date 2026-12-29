import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowRight, Check, ChevronDown, ChevronRight, Mail, Menu, MessageCircle, Phone, Send, X } from 'lucide-react';
import ChaosToOrder from '../../components/marketing/ChaosToOrder';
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
    a: 'Yes. The entire platform is responsive across desktop billing counters, kitchen tablets, and mobile phones, with branded phone app support on Growth & Pro plans.',
  },
  {
    q: 'How does billing and receipt sharing work?',
    a: 'SwiftDesk supports Cash, UPI, Card, and manual payment methods with automatic tax, discount, and round-off math, printable 80mm thermal receipts, text download, and one-tap sharing.',
  },
];

const NAV = [
  ['#product', 'Features'],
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

const SHOWCASE = [
  {
    id: 'pos',
    label: 'POS Billing',
    title: 'One-Touch Fast POS Billing',
    text: 'Tap dishes, pick Cash/UPI/Card, and finish the bill in seconds — with automatic GST, discounts, and printable 80mm receipts.',
    points: ['One-tap item add with sizes & extras', 'Item & bill discounts with GST', 'Instant Cash, UPI, Card or Other billing'],
    Preview: PosDemo,
  },
  {
    id: 'qr',
    label: 'QR Menu',
    title: 'Table-Specific QR Ordering',
    text: 'Guests scan the code at their table, browse your live menu, place orders with zero app download, and track food live.',
    points: ['Orders auto-attach to the exact table', 'No app install or customer sign-up', 'Live menu updates straight from your dashboard'],
    Preview: QrPreview,
  },
  {
    id: 'orders',
    label: 'Cashier & Orders',
    title: 'Clean Live Orders & Cashier Desk',
    text: 'Keep active kitchen orders separate from served bills waiting to pay. Collect payment in one tap once the food is served.',
    points: ['Separate Live Orders, To Pay & Paid Bills', 'One-tap Cash / UPI / Card collection', 'Instant receipt preview & reprint'],
    Preview: OrdersPreview,
  },
  {
    id: 'kds',
    label: 'Kitchen Screen',
    title: 'Live Kitchen Display System (KDS)',
    text: 'Every QR or counter-sent ticket lands in the kitchen live. Cooks move orders from New → Preparing → Ready with one tap.',
    points: ['Big readable table headers & notes', 'Included on Starter, Growth & Pro', 'Runs smoothly on any tablet or phone'],
    Preview: KdsDemo,
  },
  {
    id: 'tables',
    label: 'Tables',
    title: 'Smart Table Management',
    text: 'See which tables are free, occupied, or waiting to pay. Every table comes with its own unique printable QR code.',
    points: ['Zones, seating & live status', 'Unpaid tables stay open until settled', 'Downloadable QR code per table'],
    Preview: TablesPreview,
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Clear Daily Overview',
    text: 'Open SwiftDesk and immediately see today’s revenue, total orders, pending bills, and payment split — zero clutter.',
    points: ['Real figures straight from your database', 'Staff-wise & date-range sales reports', 'CSV & Excel exports on Growth & Pro'],
    Preview: DashboardPreview,
  },
];

const FLOW = [
  ['1', 'Guest orders', 'Scans table QR or orders at the counter'],
  ['2', 'Kitchen cooks', 'Ticket appears live on Kitchen Screen'],
  ['3', 'Waiter serves', 'Marks Serve & Complete from Live Orders'],
  ['4', 'Cashier collects', '1-tap Cash, UPI, or Card bill & receipt'],
];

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

// Same blocks as a pricing card, so the page doesn't jump when plans arrive.
function PlanSkeleton() {
  const bar = 'rounded bg-slate-200';
  return (
    <div className="sd-card p-6 flex flex-col animate-pulse" aria-hidden="true">
      <div className={`${bar} h-6 w-24`} />
      <div className={`${bar} h-3 w-3/4 mt-3`} />
      <div className={`${bar} h-9 w-36 mt-6`} />
      <div className={`${bar} h-3 w-32 mt-2 mb-4`} />
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-lg bg-slate-100" />)}
      </div>
      <div className={`${bar} h-5 w-4/5 mb-4`} />
      <div className="space-y-3.5 flex-1 mb-6">
        {['w-5/6', 'w-2/3', 'w-3/4', 'w-1/2', 'w-4/5', 'w-2/3'].map((w, i) => <div key={i} className={`${bar} h-3 ${w}`} />)}
      </div>
      <div className={`${bar} h-10 w-full`} />
    </div>
  );
}

function LandingPage() {
  usePageMeta(SEO);
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [activeFeature, setActiveFeature] = useState('pos');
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

  const currentTab = SHOWCASE.find((s) => s.id === activeFeature) || SHOWCASE[0];
  const ActivePreview = currentTab.Preview;

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="sd-light min-h-screen overflow-x-clip">
        {/* Sticky Clean Header */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <a href="#top"><SwiftDeskLogo size="sm" theme="light" /></a>
            <nav className="hidden md:flex gap-7 text-sm font-medium text-slate-600">
              {NAV.map(([href, label]) => (
                <a key={href} href={href} className="hover:text-slate-900 transition">{label}</a>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <Link to="/login" className="sd-btn-ghost">Login</Link>
              <Link to="/register" className="sd-btn-primary !py-2 hidden sm:inline-flex">Start Free Trial</Link>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded-lg hover:bg-slate-100"
                aria-label="Menu"
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <AnimatePresence>
            {menuOpen && (
              <motion.nav
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="md:hidden overflow-hidden border-t border-slate-100 bg-white"
              >
                <div className="px-4 py-3 space-y-1">
                  {NAV.map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      onClick={() => setMenuOpen(false)}
                      className="block py-2 text-sm font-medium text-slate-700"
                    >
                      {label}
                    </a>
                  ))}
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="sd-btn-primary w-full mt-2"
                  >
                    Start Free Trial
                  </Link>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Crisp Hero */}
        <section className="px-4 sm:px-6 pt-12 sm:pt-16 pb-14 text-center">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700 mb-4">
              For Restaurants, Cafés & Bakeries
            </span>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 max-w-4xl mx-auto">
              One Platform. Every Order.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
              Fast POS billing, table QR ordering, live kitchen screen, and simple daily reports — built so any staff member can use it on day one.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
              <Link to="/register" className="sd-btn-primary !px-6 !py-3">
                Start 14-Day Free Trial <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="#pricing" className="sd-btn-secondary !px-6 !py-3">See Pricing</a>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-600" /> 14-day free trial</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-600" /> No card required</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-600" /> Works on phone, tablet & PC</span>
            </div>
          </motion.div>
          <div className="max-w-5xl mx-auto mt-10"><DashboardPreview /></div>
        </section>

        {/* Simple Interactive Before / After (No Scroll Trap!) */}
        <ChaosToOrder />

        {/* Clean Tabbed Product Tour (Zero Scroll Fatigue) */}
        <section id="product" className="scroll-mt-16 px-4 sm:px-6 py-14 sm:py-16">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Everything you need, nothing confusing
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Pick a module below to preview how your team runs daily operations.
              </p>
            </div>

            <div className="mt-7 flex gap-2 overflow-x-auto pb-2 justify-start sm:justify-center">
              {SHOWCASE.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFeature(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap border transition ${
                    activeFeature === tab.id
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <motion.div
              key={currentTab.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="mt-6 sd-panel p-5 sm:p-8 grid lg:grid-cols-5 gap-8 items-center"
            >
              <div className="lg:col-span-2 space-y-4">
                <h3 className="text-2xl font-bold tracking-tight text-slate-900">{currentTab.title}</h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{currentTab.text}</p>
                <ul className="space-y-2.5">
                  {currentTab.points.map((p) => (
                    <li key={p} className="flex gap-2.5 text-sm text-slate-700">
                      <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2">
                  <Link to="/register" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline">
                    Try this free for 14 days <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
              <div className="lg:col-span-3 min-w-0">
                <ActivePreview />
              </div>
            </motion.div>
          </div>
        </section>

        {/* Simple 4-Step Workflow */}
        <section id="workflow" className="scroll-mt-16 px-4 sm:px-6 py-12 sm:py-16 bg-slate-50 border-t border-slate-200">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-center">
              How one order flows in SwiftDesk
            </h2>
            <ol className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FLOW.map(([num, title, text], i) => (
                <li key={num} className="sd-panel p-5 relative">
                  {i < FLOW.length - 1 && (
                    <>
                      {/* Side by side: line and arrow to the next step number. Stacked: a short drop line. */}
                      <span
                        aria-hidden="true"
                        className={`absolute z-10 top-9 -translate-y-1/2 left-[3.75rem] -right-8 hidden items-center text-blue-300 ${
                          i % 2 === 0 ? 'sm:flex' : 'lg:flex'
                        }`}
                      >
                        <span className="h-0.5 flex-1 bg-blue-200" />
                        <ChevronRight className="w-4 h-4 -ml-2.5 shrink-0" />
                      </span>
                      <span aria-hidden="true" className="absolute top-full left-9 h-4 w-0.5 bg-blue-200 sm:hidden" />
                    </>
                  )}
                  <span className="inline-flex w-8 h-8 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-bold text-sm items-center justify-center">
                    {num}
                  </span>
                  <p className="mt-3 text-base font-bold text-slate-900">{title}</p>
                  <p className="mt-1 text-sm text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20 bg-white border-y border-slate-200">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">Simple, transparent pricing</h2>
              <p className="mt-2 text-sm text-slate-600">Every plan includes a 14-day free trial and Kitchen Screen (KDS).</p>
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
                  Yearly (Save 2 mo)
                </button>
              </div>
            </div>

            {plans.length === 0 && <p className="sr-only" role="status">Loading plans...</p>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {plans.length === 0 && [0, 1, 2].map((i) => <PlanSkeleton key={i} />)}
              {plans.map((plan) => {
                const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
                return (
                  <div
                    key={plan.code}
                    className={`sd-card p-6 flex flex-col ${plan.isHighlighted ? '!border-blue-600 ring-1 ring-blue-100' : ''}`}
                  >
                    {plan.isHighlighted && (
                      <span className="self-start text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 mb-3">
                        Most Popular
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
                      Start Free Trial
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 px-4 sm:px-6 py-14">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Common questions</h2>
            <div className="mt-6 sd-panel divide-y divide-slate-100">
              {FAQS.map((f) => (
                <details key={f.q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 text-sm font-semibold text-slate-900">
                    {f.q}
                    <ChevronDown aria-hidden="true" className="w-4 h-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-16 px-4 sm:px-6 py-14 bg-white border-t border-slate-200">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-5 gap-10">
            <div className="lg:col-span-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Talk to us</h2>
              <p className="mt-2 text-sm text-slate-600">Questions about setting up your restaurant? Reach us directly or send a message.</p>
              <ul className="mt-5 space-y-3">
                {CONTACTS.map(({ icon: Icon, label, value, href }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target={href.startsWith('https') ? '_blank' : undefined}
                      rel="noreferrer"
                      className="sd-panel flex items-center gap-3 p-3.5 hover:!border-blue-300"
                    >
                      <Icon className="w-5 h-5 text-blue-600 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-xs text-slate-500">{label}</span>
                        <span className="block text-sm font-semibold break-all">{value}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-3">
              <form onSubmit={handleSupportSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="sd-label">Your Name *</label>
                  <input required className="sd-input" placeholder="Full name" value={supportForm.name} onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Email Address *</label>
                  <input required type="email" className="sd-input" placeholder="you@restaurant.com" value={supportForm.email} onChange={(e) => setSupportForm({ ...supportForm, email: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Phone</label>
                  <input className="sd-input" placeholder="+91 ..." value={supportForm.phone} onChange={(e) => setSupportForm({ ...supportForm, phone: e.target.value })} />
                </div>
                <div>
                  <label className="sd-label">Restaurant / Café Name</label>
                  <input className="sd-input" placeholder="Your business name" value={supportForm.businessName} onChange={(e) => setSupportForm({ ...supportForm, businessName: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="sd-label">Subject *</label>
                  <input required className="sd-input" placeholder="How can we help?" value={supportForm.subject} onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="sd-label">Message *</label>
                  <textarea required rows={4} className="sd-input resize-none" placeholder="Share details about your question or setup needs..." value={supportForm.message} onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })} />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" disabled={submitting} className="sd-btn-primary !px-6">
                    <Send className="w-4 h-4" />
                    {submitting ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        <footer className="border-t border-slate-200 px-4 sm:px-6 py-8">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-slate-600">
            <SwiftDeskLogo size="sm" theme="light" />
            <nav className="flex flex-wrap justify-center gap-5">
              {NAV.map(([href, label]) => <a key={href} href={href} className="hover:text-slate-900">{label}</a>)}
              <Link to="/login" className="hover:text-slate-900">Login</Link>
              <Link to="/super-admin/login" className="hover:text-slate-900">Platform Admin</Link>
            </nav>
            <p className="text-xs text-slate-500">© {new Date().getFullYear()} SwiftDesk · Run Smart. Serve Better.</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

export default LandingPage;
