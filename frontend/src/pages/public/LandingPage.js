import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Grid3X3,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  QrCode,
  Send,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import ChaosToOrder from '../../components/marketing/ChaosToOrder';
import Hero3DStage from '../../components/marketing/Hero3DStage';
import Tilt3DCard from '../../components/marketing/Tilt3DCard';
import { usePageMeta } from '../../utils/seo';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import {
  DashboardPreview,
  KdsDemo,
  OrdersPreview,
  PosDemo,
  QrPreview,
  TablesPreview,
} from '../../components/marketing/previews';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { getEmailSuggestion } from '../../utils/emailValidation';

const EASE_OUT = [0.23, 1, 0.32, 1];

const FAQS = [
  {
    q: 'Do I need a credit card or commitment for the 14-day trial?',
    a: 'No. Start with your restaurant email and phone, explore every feature for 14 days, and pay only when you choose to continue. Zero auto-debit.',
  },
  {
    q: 'Do customers need to install an app or sign up to order via QR?',
    a: 'No. Guests simply scan the table QR code with their phone camera, pick dishes, place their order, and track preparation live.',
  },
  {
    q: 'Will my cashier and kitchen staff actually find it easy to use?',
    a: 'Yes. The POS is built for one-tap billing, Live Orders keeps active tickets clean, and the Cashier / To Pay desk shows only served bills ready to collect.',
  },
  {
    q: 'Is my restaurant data kept private from other businesses?',
    a: 'Yes. Every restaurant runs in a strictly isolated workspace verified on the backend — your orders, bills, menu, tables, and staff are visible only to your team.',
  },
  {
    q: 'What devices does SwiftDesk work on?',
    a: 'Any desktop, laptop, tablet, or mobile phone with a browser. Growth and Pro plans also include branded phone app access.',
  },
];

const NAV = [
  ['#product', 'Features'],
  ['#workflow', 'How It Works'],
  ['#pricing', 'Pricing'],
  ['#faq', 'FAQ'],
  ['#contact', 'Contact'],
];

const EMAIL = 'swiftdeskcontact@gmail.com';
const PHONE = '+91 8708878008';
const CONTACTS = [
  { icon: Mail, label: 'Email', value: EMAIL, href: `mailto:${EMAIL}` },
  { icon: Phone, label: 'Call', value: PHONE, href: 'tel:+918708878008' },
  { icon: MessageCircle, label: 'WhatsApp', value: PHONE, href: 'https://wa.me/918708878008' },
];

const ROLE_HIGHLIGHTS = [
  { icon: QrCode, label: 'Digital QR Menu', text: 'Bestsellers, filters & zero app' },
  { icon: CreditCard, label: 'Fast Counter POS', text: 'One-tap GST billing & receipts' },
  { icon: ChefHat, label: 'Kitchen Screen', text: 'Live tickets on every plan' },
  { icon: Wallet, label: 'Cashier / To Pay', text: 'Collect served bills in 1 tap' },
];

const SHOWCASE = [
  {
    id: 'qr',
    label: 'QR Menu',
    icon: QrCode,
    title: 'A QR Menu Guests Actually Enjoy',
    text: 'Beautiful grouped categories, Bestsellers carousel, Veg / Non-Veg / Drinks filters, dish photo previews, and one-tap ordering right in the browser.',
    points: [
      'Classic, Luxury & Playful menu themes',
      'Bestsellers row, offers strip & quick category jump',
      'Call waiter, water & get bill buttons per table',
    ],
    Preview: QrPreview,
  },
  {
    id: 'pos',
    label: 'POS Billing',
    icon: CreditCard,
    title: 'One-Touch Fast POS Billing',
    text: 'Tap dishes, pick Cash, UPI, or Card, and finish the bill in seconds — with automatic GST, discounts, and printable 80mm receipts.',
    points: [
      'One-tap item add with sizes & extras',
      'Instant counter completion (zero kitchen clutter)',
      'Cash, UPI, Card & Other payment tracking',
    ],
    Preview: PosDemo,
  },
  {
    id: 'orders',
    label: 'Cashier & Orders',
    icon: Wallet,
    title: 'Clean Live Orders & Cashier Desk',
    text: 'Cooking tickets stay in Live Orders. Only served unpaid bills move to Cashier / To Pay — so counter staff never get confused.',
    points: [
      'Separate Live Orders, To Pay & Paid Bills',
      '1-tap Cash, UPI, or Card collection',
      'Unpaid tables stay open until settled',
    ],
    Preview: OrdersPreview,
  },
  {
    id: 'kds',
    label: 'Kitchen Screen',
    icon: ChefHat,
    title: 'Live Kitchen Display System (KDS)',
    text: 'Incoming QR and counter-sent orders land straight on the kitchen screen. Cooks move tickets from New to Preparing to Ready in one tap.',
    points: [
      'Readable table headers & order notes',
      'Included on Starter, Growth & Pro plans',
      'Works on any tablet, phone, or monitor',
    ],
    Preview: KdsDemo,
  },
  {
    id: 'tables',
    label: 'Tables',
    icon: Grid3X3,
    title: 'Smart Table Management',
    text: 'Track which tables are free, cooking, or ready to collect. Every table comes with a unique printable QR code.',
    points: [
      'Zones, seating & real-time table status',
      'Unpaid bill alerts prevent missed payments',
      'Downloadable QR code for every table',
    ],
    Preview: TablesPreview,
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: BarChart3,
    title: 'Clear Daily Overview',
    text: 'Sign in and immediately see today’s revenue, total orders, pending bills, and payment split — built with zero clutter.',
    points: [
      'Real numbers directly from your database',
      'Date-range & staff-wise sales reports',
      'CSV & Excel exports on Growth & Pro',
    ],
    Preview: DashboardPreview,
  },
];

const FLOW = [
  ['1', 'Guest scans QR', 'Browses Bestsellers & orders on their phone'],
  ['2', 'Kitchen cooks', 'Ticket appears live on Kitchen Screen'],
  ['3', 'Waiter serves', 'Marks Serve & Complete from Live Orders'],
  ['4', 'Cashier collects', '1-tap Cash, UPI, or Card bill & receipt'],
];

const SEO = {
  title: 'SwiftDesk — QR Menu, Restaurant POS & Kitchen Display Software',
  description: 'Calm, simple restaurant and café software: modern table QR ordering, fast POS billing with GST, kitchen display screen, cashier desk and sales reports.',
  path: '/',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  },
};

function PlanSkeleton() {
  const bar = 'rounded bg-slate-200';
  return (
    <div className="sd-panel p-6 flex flex-col animate-pulse" aria-hidden="true">
      <div className={`${bar} h-6 w-24`} />
      <div className={`${bar} h-3.5 w-4/5 mt-3`} />
      <div className={`${bar} h-9 w-36 mt-6`} />
      <div className={`${bar} h-3 w-36 mt-2 mb-4`} />
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-lg bg-slate-100" />)}
      </div>
      <div className={`${bar} h-5 w-4/5 mb-5`} />
      <div className="space-y-3 flex-1 mb-6">
        {['w-5/6', 'w-2/3', 'w-3/4', 'w-1/2', 'w-4/5'].map((w, i) => <div key={i} className={`${bar} h-3.5 ${w}`} />)}
      </div>
      <div className={`${bar} h-11 w-full rounded-xl`} />
    </div>
  );
}

function LandingPage() {
  usePageMeta(SEO);
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [plansError, setPlansError] = useState(false);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [activeFeature, setActiveFeature] = useState('qr');
  const [menuOpen, setMenuOpen] = useState(false);
  const [supportSent, setSupportSent] = useState(false);
  const [supportForm, setSupportForm] = useState({
    name: '',
    email: '',
    phone: '',
    businessName: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const contactEmailSuggestion = useMemo(() => getEmailSuggestion(supportForm.email), [supportForm.email]);

  function loadPlans() {
    setPlansError(false);
    api
      .get('/subscriptions/plans')
      .then((res) => {
        if (res.data?.success) setPlans(res.data.data || []);
        else setPlansError(true);
      })
      .catch(() => setPlansError(true));
  }

  useEffect(() => {
    loadPlans();
  }, []);

  async function handleSupportSubmit(e) {
    e.preventDefault();
    if (contactEmailSuggestion) {
      toast.error(`Did you mean ${contactEmailSuggestion.suggestedEmail}? Please fix the email typo.`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/support', supportForm);
      setSupportSent(true);
      toast.success(res.data?.message || 'Message sent to SwiftDesk support.');
      setSupportForm({ name: '', email: '', phone: '', businessName: '', subject: '', message: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const currentIdx = SHOWCASE.findIndex((s) => s.id === activeFeature);
  const currentTab = SHOWCASE[currentIdx >= 0 ? currentIdx : 0];
  const nextTab = SHOWCASE[(currentIdx + 1) % SHOWCASE.length];
  const ActivePreview = currentTab.Preview;

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="sd-light min-h-screen bg-white overflow-x-clip">
        {/* Calm Sticky White Header */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/90">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <a href="#top" aria-label="SwiftDesk™ Home">
              <SwiftDeskLogo size="sm" theme="light" />
            </a>
            <nav className="hidden md:flex gap-7 text-sm font-medium text-slate-600" aria-label="Main navigation">
              {NAV.map(([href, label]) => (
                <a key={href} href={href} className="hover:text-slate-900 transition-colors">
                  {label}
                </a>
              ))}
            </nav>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link to="/login" className="sd-btn-ghost !px-2.5 sm:!px-3">Login</Link>
              <Link to="/register" className="sd-btn-primary !py-2 !px-3 sm:!px-4 !text-xs sm:!text-sm">
                <span className="sm:hidden">Start Free</span>
                <span className="hidden sm:inline">Start Free Trial</span>
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
                aria-label="Toggle menu"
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
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="md:hidden overflow-hidden border-t border-slate-100 bg-white"
                aria-label="Mobile navigation"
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
                    Start 14-Day Free Trial
                  </Link>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Calm White Hero with QR Menu Centerpiece */}
        <section className="px-4 sm:px-6 pt-12 sm:pt-16 pb-16 bg-gradient-to-b from-white to-[#f8fafc] text-center">
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            >
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 mb-5">
                For Restaurants, Cafés &amp; Bakeries
              </span>
              <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-slate-900 max-w-3xl mx-auto leading-[1.12]">
                One Platform. <span className="text-blue-600">Every Order.</span>
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-[56ch] mx-auto leading-relaxed">
                A calm, appetizing QR menu your guests love to order from — connected live to your kitchen screen, POS billing, and cashier desk.
              </p>
              <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
                <Link to="/register" className="sd-btn-primary !px-6 !py-3 !text-base">
                  Start 14-Day Free Trial <ArrowRight className="w-4 h-4" />
                </Link>
                <a href="#product" className="sd-btn-secondary !px-6 !py-3 !text-base">
                  Explore QR Menu &amp; POS
                </a>
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs sm:text-sm font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-blue-600" /> 14-day free trial</span>
                <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-blue-600" /> No card required</span>
                <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-blue-600" /> Setup in 5 minutes</span>
              </div>
            </motion.div>

            {/* Subtle 3D QR Menu Hero Stage */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: EASE_OUT }}
              className="mt-10"
            >
              <Hero3DStage />
            </motion.div>

            {/* 4 Clean Calm Role Cards */}
            <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3 text-left">
              {ROLE_HIGHLIGHTS.map(({ icon: Icon, label, text }) => (
                <Tilt3DCard key={label} maxTilt={3} className="sd-panel p-4 h-full">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-3">
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-bold text-slate-900">{label}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-snug">{text}</p>
                </Tilt3DCard>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Before / After */}
        <ChaosToOrder />

        {/* Clean Tabbed Product Tour (QR Menu default!) */}
        <section id="product" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20 bg-white">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Simple on every screen
              </h2>
              <p className="mt-2 text-base text-slate-600 leading-relaxed">
                Tap a tab to try the live <strong className="text-slate-900">QR Menu</strong>, <strong className="text-slate-900">POS</strong>, and <strong className="text-slate-900">Cashier Desk</strong>.
              </p>
            </div>

            <div className="mt-7 flex gap-2 overflow-x-auto pb-2 justify-start sm:justify-center" role="tablist" aria-label="Product modules">
              {SHOWCASE.map((tab) => {
                const active = activeFeature === tab.id;
                const TabIcon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="panel-feature"
                    onClick={() => setActiveFeature(tab.id)}
                    className={`relative inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap border transition ${
                      active
                        ? 'border-blue-600 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeFeatureTab"
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-blue-600"
                      />
                    )}
                    <TabIcon className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentTab.id}
                id="panel-feature"
                role="tabpanel"
                aria-labelledby={`tab-${currentTab.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="mt-7 sd-panel p-5 sm:p-8 grid lg:grid-cols-5 gap-8 items-center"
              >
                <div className="lg:col-span-2 space-y-4">
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900 leading-tight">{currentTab.title}</h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{currentTab.text}</p>
                  <ul className="space-y-2.5">
                    {currentTab.points.map((p) => (
                      <li key={p} className="flex gap-2.5 text-sm text-slate-700 leading-snug">
                        <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 flex flex-wrap items-center gap-4">
                    <Link to="/register" className="sd-btn-primary !py-2 !px-4 !text-sm">
                      Try Free <ArrowRight className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveFeature(nextTab.id)}
                      className="text-sm font-semibold text-blue-700 hover:underline"
                    >
                      Next: {nextTab.label} →
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-3 min-w-0">
                  <ActivePreview />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* Clean 4-Step Flow */}
        <section id="workflow" className="scroll-mt-16 px-4 sm:px-6 py-16 bg-[#f8fafc] border-t border-slate-200">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-center">
              How one order flows in SwiftDesk
            </h2>
            <ol className="mt-9 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FLOW.map(([num, title, text], i) => (
                <li key={num} className="sd-panel p-5 relative">
                  {i < FLOW.length - 1 && (
                    <>
                      <span
                        aria-hidden="true"
                        className={`absolute z-10 top-9 -translate-y-1/2 left-[3.75rem] -right-8 hidden items-center text-slate-300 ${
                          i % 2 === 0 ? 'sm:flex' : 'lg:flex'
                        }`}
                      >
                        <span className="h-px flex-1 bg-slate-300" />
                        <ChevronRight className="w-4 h-4 -ml-2.5 shrink-0" />
                      </span>
                      <span aria-hidden="true" className="absolute top-full left-9 h-4 w-px bg-slate-300 sm:hidden" />
                    </>
                  )}
                  <span className="inline-flex w-8 h-8 rounded-full bg-blue-50 border border-blue-200 text-blue-900 font-bold text-sm items-center justify-center">
                    {num}
                  </span>
                  <p className="mt-3 text-base font-bold text-slate-900">{title}</p>
                  <p className="mt-1 text-base text-slate-600 leading-relaxed">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Calm Pricing */}
        <section id="pricing" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20 bg-white border-y border-slate-200">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Simple, transparent pricing
              </h2>
              <p className="mt-2 text-base text-slate-600 max-w-xl mx-auto">
                Every plan includes a 14-day free trial, modern QR menu, and Kitchen Screen (KDS).
              </p>
              <div className="mt-5 inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    billingCycle === 'monthly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    billingCycle === 'yearly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-800'
                  }`}
                >
                  Yearly <span className="text-emerald-800">· Save 2 months</span>
                </button>
              </div>
            </div>

            {plans.length === 0 && !plansError && (
              <>
                <p className="sr-only" role="status">Loading plans...</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[0, 1, 2].map((i) => <PlanSkeleton key={i} />)}
                </div>
              </>
            )}

            {plansError && plans.length === 0 && (
              <div className="sd-panel p-8 text-center space-y-3 max-w-md mx-auto">
                <p className="text-sm font-semibold text-slate-900">Could not load live plans right now.</p>
                <button type="button" onClick={loadPlans} className="sd-btn-secondary">
                  Retry loading plans
                </button>
              </div>
            )}

            {plans.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {plans.map((plan) => {
                  const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
                  const monthlyEq = Math.round(Number(plan.yearlyPrice || 0) / 12);
                  const savings = Math.max(0, Number(plan.monthlyPrice || 0) * 12 - Number(plan.yearlyPrice || 0));

                  return (
                    <div
                      key={plan.code}
                      className={`rounded-2xl bg-white p-6 flex flex-col border transition ${
                        plan.isHighlighted
                          ? 'border-2 border-blue-600 shadow-[0_16px_40px_-20px_rgba(37,99,235,0.2)]'
                          : 'border-slate-200 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 min-h-[24px] mb-2">
                        <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                        {plan.isHighlighted && (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                            Most Popular
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed min-h-[42px]">{plan.description}</p>

                      <div className="mt-5 mb-4">
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-bold text-slate-900 tabular-nums">
                            ₹{Number(price).toLocaleString('en-IN')}
                          </span>
                          <span className="text-sm text-slate-500">
                            / {billingCycle === 'yearly' ? 'year' : 'month'}
                          </span>
                        </div>
                        {billingCycle === 'yearly' && savings > 0 ? (
                          <p className="text-xs font-semibold text-emerald-700 mt-1">
                            ₹{monthlyEq.toLocaleString('en-IN')}/mo effective · Save ₹{savings.toLocaleString('en-IN')}
                          </p>
                        ) : (
                          plan.trialDays > 0 && (
                            <p className="text-xs font-semibold text-blue-700 mt-1">
                              Includes {plan.trialDays}-day free trial
                            </p>
                          )
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 mb-4 text-center">
                        <div className="rounded-lg bg-slate-50 border border-slate-100 py-2">
                          <p className="text-sm font-bold text-slate-900 tabular-nums">{plan.limits?.maxStaff || '-'}</p>
                          <p className="text-[11px] text-slate-500">Staff</p>
                        </div>
                        <div className="rounded-lg bg-slate-50 border border-slate-100 py-2">
                          <p className="text-sm font-bold text-slate-900 tabular-nums">{plan.limits?.maxTables || '-'}</p>
                          <p className="text-[11px] text-slate-500">Tables</p>
                        </div>
                        <div className="rounded-lg bg-slate-50 border border-slate-100 py-2">
                          <p className="text-sm font-bold text-slate-900 tabular-nums">{plan.limits?.maxMenuItems || '-'}</p>
                          <p className="text-[11px] text-slate-500">Dishes</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 mb-5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${plan.modules?.kds ? 'bg-slate-50 text-slate-800 border-slate-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                          {plan.modules?.kds ? '✓ Kitchen Screen' : 'No KDS'}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${plan.modules?.exports ? 'bg-slate-50 text-slate-800 border-slate-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                          {plan.modules?.exports ? '✓ Excel/CSV' : 'No Exports'}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${plan.modules?.mobileApp ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                          {plan.modules?.mobileApp ? '✓ Branded App' : 'No App'}
                        </span>
                      </div>

                      <ul className="space-y-2.5 flex-1 mb-6">
                        {(plan.features || []).map((f) => (
                          <li key={f} className="flex items-start gap-2.5 text-sm text-slate-700 leading-snug">
                            <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>

                      <Link
                        to={`/register?plan=${plan.code}`}
                        className={plan.isHighlighted ? 'sd-btn-primary w-full !py-3' : 'sd-btn-secondary w-full !py-3'}
                      >
                        Start 14-Day Free Trial
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-600 font-medium">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-blue-600" /> Zero auto-debit</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-blue-600" /> Cancel anytime</span>
              <span className="inline-flex items-center gap-1.5"><Smartphone className="w-4 h-4 text-blue-600" /> Works on phone, tablet &amp; PC</span>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 px-4 sm:px-6 py-16 bg-[#f8fafc]">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-center">Common questions</h2>
            <div className="mt-7 sd-panel divide-y divide-slate-100 overflow-hidden">
              {FAQS.map((f) => (
                <details key={f.q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-slate-900">
                    {f.q}
                    <ChevronDown aria-hidden="true" className="w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-base text-slate-600 leading-relaxed max-w-[65ch]">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-16 px-4 sm:px-6 py-16 bg-white border-t border-slate-200">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-5 gap-10">
            <div className="lg:col-span-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Talk to us</h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                Questions about setting up your QR menu or choosing a plan? Reach us directly.
              </p>
              <ul className="mt-6 space-y-3">
                {CONTACTS.map(({ icon: Icon, label, value, href }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target={href.startsWith('https') ? '_blank' : undefined}
                      rel="noreferrer"
                      title={href.startsWith('https') ? 'Opens in a new window' : undefined}
                      className="sd-panel flex items-center gap-3.5 p-3.5 hover:!border-blue-300 transition"
                    >
                      <span className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 text-blue-700 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs text-slate-600">{label}</span>
                        <span className="block text-sm font-semibold text-slate-900 break-all">
                          {value}
                          {href.startsWith('https') && <span className="sr-only"> (opens in a new window)</span>}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-3">
              {supportSent ? (
                <div className="sd-panel p-8 text-center space-y-3 bg-emerald-50/40 border-emerald-200">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">Message sent!</h3>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Thanks for reaching out. Our team will get back to you on email or phone shortly.
                  </p>
                  <button type="button" onClick={() => setSupportSent(false)} className="sd-btn-secondary">
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSupportSubmit} className="sd-panel p-5 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="sd-label" htmlFor="c-name">Your Name *</label>
                    <input id="c-name" required className="sd-input" placeholder="Full name" value={supportForm.name} onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })} />
                  </div>
                  <div>
                    <label className="sd-label" htmlFor="c-email">Email Address *</label>
                    <input id="c-email" required type="email" className={`sd-input ${contactEmailSuggestion ? '!border-amber-400' : ''}`} placeholder="you@gmail.com" value={supportForm.email} onChange={(e) => setSupportForm({ ...supportForm, email: e.target.value })} />
                    {contactEmailSuggestion && (
                      <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs text-amber-900">
                        <span>Did you mean <strong>{contactEmailSuggestion.suggestedEmail}</strong>?</span>
                        <button type="button" onClick={() => setSupportForm({ ...supportForm, email: contactEmailSuggestion.suggestedEmail })} className="font-bold text-blue-700 hover:underline">
                          Fix it
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="sd-label" htmlFor="c-phone">Phone</label>
                    <input id="c-phone" className="sd-input" placeholder="+91 ..." value={supportForm.phone} onChange={(e) => setSupportForm({ ...supportForm, phone: e.target.value })} />
                  </div>
                  <div>
                    <label className="sd-label" htmlFor="c-biz">Restaurant / Café Name</label>
                    <input id="c-biz" className="sd-input" placeholder="Your business name" value={supportForm.businessName} onChange={(e) => setSupportForm({ ...supportForm, businessName: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="sd-label" htmlFor="c-sub">Subject *</label>
                    <input id="c-sub" required className="sd-input" placeholder="How can we help?" value={supportForm.subject} onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="sd-label" htmlFor="c-msg">Message *</label>
                    <textarea id="c-msg" required rows={4} className="sd-input resize-none" placeholder="Share details about your question or setup needs..." value={supportForm.message} onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <button type="submit" disabled={submitting} className="sd-btn-primary !px-6 !py-3">
                      <Send className="w-4 h-4" />
                      {submitting ? 'Sending...' : 'Send Message'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        <footer className="border-t border-slate-200 px-4 sm:px-6 py-8 bg-[#f8fafc]">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-slate-600">
            <SwiftDeskLogo size="sm" theme="light" />
            <nav className="flex flex-wrap justify-center gap-5" aria-label="Footer navigation">
              {NAV.map(([href, label]) => <a key={href} href={href} className="hover:text-slate-900">{label}</a>)}
              <Link to="/login" className="hover:text-slate-900">Login</Link>
              <a href="/sitemap.html" className="hover:text-slate-900">Sitemap</a>
              <Link to="/super-admin/login" className="hover:text-slate-900">Platform Admin</Link>
            </nav>
            <p className="text-xs text-slate-600">© {new Date().getFullYear()} SwiftDesk · Run Smart. Serve Better.</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

export default LandingPage;
