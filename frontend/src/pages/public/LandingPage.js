import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Flame,
  Grid3X3,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  QrCode,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import ChaosToOrder from '../../components/marketing/ChaosToOrder';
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

// Emil Kowalski's crisp ease-out curve for purposeful, responsive motion
const EASE_OUT = [0.23, 1, 0.32, 1];

const LIVE_TICKER = [
  'Table 4 scanned QR → Kitchen got ticket live',
  'Counter bill #0047 printed with GST in one tap',
  'Cashier settled served Table 4 via UPI → Table free',
  'Cook marked Table 2 Ready → Waiter notified',
];

const FAQS = [
  {
    q: 'Do I need a credit card or commitment for the 14-day trial?',
    a: 'No. Start with your restaurant email and phone, explore every feature for 14 days, and pay only when you choose to continue. There is zero auto-debit.',
  },
  {
    q: 'Do customers need to install an app or sign up to order via QR?',
    a: 'No. Guests simply scan the table QR code with their phone camera, pick dishes, place their order, and track preparation live.',
  },
  {
    q: 'Will my cashier and kitchen staff actually find it easy to use?',
    a: 'Yes. The POS is built for one-tap billing, Live Orders keeps incoming tickets clean, and the Cashier / To Pay desk only shows served bills ready to collect.',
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
  { icon: Mail, label: 'Email', value: EMAIL, href: `mailto:${EMAIL}`, tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  { icon: Phone, label: 'Call', value: PHONE, href: 'tel:+918708878008', tone: 'bg-orange-50 text-orange-700 border-orange-200' },
  { icon: MessageCircle, label: 'WhatsApp', value: PHONE, href: 'https://wa.me/918708878008', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

const ROLE_HIGHLIGHTS = [
  { icon: CreditCard, label: 'Fast Counter POS', text: 'One-tap GST billing & receipts', iconBg: 'bg-blue-600 text-white shadow-blue-200' },
  { icon: QrCode, label: 'Table QR Ordering', text: 'Zero app install for guests', iconBg: 'bg-violet-600 text-white shadow-violet-200' },
  { icon: ChefHat, label: 'Kitchen Screen', text: 'Live tickets on every plan', iconBg: 'bg-orange-600 text-white shadow-orange-200' },
  { icon: Wallet, label: 'Cashier / To Pay', text: 'Collect served bills in 1 tap', iconBg: 'bg-emerald-600 text-white shadow-emerald-200' },
];

const SHOWCASE = [
  {
    id: 'pos',
    label: 'POS Billing',
    icon: CreditCard,
    pillActive: 'bg-blue-600 shadow-blue-200',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    title: 'One-Touch Fast POS Billing',
    text: 'Tap dishes, pick Cash, UPI, or Card, and complete the bill in seconds — with automatic GST, discounts, and printable 80mm receipts.',
    points: [
      'One-tap item add with sizes & extras',
      'Instant counter completion (zero kitchen clutter)',
      'Cash, UPI, Card & Other payment tracking',
    ],
    Preview: PosDemo,
  },
  {
    id: 'qr',
    label: 'QR Menu',
    icon: QrCode,
    pillActive: 'bg-violet-600 shadow-violet-200',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    title: 'Table-Specific QR Ordering',
    text: 'Guests scan their table QR code, browse your live menu, place orders without signing up, and track preparation in real time.',
    points: [
      'Orders automatically attach to the right table',
      'Optional area check to stop fake outside orders',
      'Menu updates appear live straight away',
    ],
    Preview: QrPreview,
  },
  {
    id: 'orders',
    label: 'Cashier & Orders',
    icon: Wallet,
    pillActive: 'bg-emerald-600 shadow-emerald-200',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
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
    pillActive: 'bg-orange-600 shadow-orange-200',
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    title: 'Live Kitchen Display System (KDS)',
    text: 'Incoming QR and counter-sent orders land straight on the kitchen screen. Cooks move tickets from New to Preparing to Ready in one tap.',
    points: [
      'Huge readable table headers & order notes',
      'Included on Starter, Growth & Pro plans',
      'Works on any tablet, phone, or monitor',
    ],
    Preview: KdsDemo,
  },
  {
    id: 'tables',
    label: 'Tables',
    icon: Grid3X3,
    pillActive: 'bg-sky-600 shadow-sky-200',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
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
    pillActive: 'bg-indigo-600 shadow-indigo-200',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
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
  ['1', 'Guest orders', 'Scans table QR or orders at the counter', 'from-blue-600 to-sky-500'],
  ['2', 'Kitchen cooks', 'Ticket appears live on Kitchen Screen', 'from-orange-500 to-amber-500'],
  ['3', 'Waiter serves', 'Marks Serve & Complete from Live Orders', 'from-violet-600 to-purple-500'],
  ['4', 'Cashier collects', '1-tap Cash, UPI, or Card bill & receipt', 'from-emerald-600 to-teal-500'],
];

const HOOKS = [
  {
    icon: Flame,
    title: 'Zero lost slips',
    text: 'Every QR & counter order lands cleanly on the Kitchen Screen with notes, add-ons, and table number.',
    accent: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
  },
  {
    icon: Wallet,
    title: 'Zero wrong table payments',
    text: 'Cashier only sees served bills ready to collect — cooking tables stay neatly out of the way.',
    accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
  },
  {
    icon: Smartphone,
    title: 'Zero app install for guests',
    text: 'Scan the table QR, order from the live menu, and track food status straight in the phone browser.',
    accent: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
  },
];

const SEO = {
  title: 'SwiftDesk — Restaurant POS, QR Ordering & Kitchen Display Software',
  description: 'Simple restaurant and café software: fast POS billing with GST, table QR ordering, kitchen display screen, cashier desk and sales reports.',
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
    <div className="sd-card p-6 flex flex-col animate-pulse" aria-hidden="true">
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
      <div className={`${bar} h-11 w-full`} />
    </div>
  );
}

function LandingPage() {
  usePageMeta(SEO);
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [plansError, setPlansError] = useState(false);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [activeFeature, setActiveFeature] = useState('pos');
  const [tickerIdx, setTickerIdx] = useState(0);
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

  // Subtle GPU-composited reading progress hairline
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  const contactEmailSuggestion = useMemo(() => getEmailSuggestion(supportForm.email), [supportForm.email]);

  useEffect(() => {
    const id = setInterval(() => {
      setTickerIdx((i) => (i + 1) % LIVE_TICKER.length);
    }, 3200);
    return () => clearInterval(id);
  }, []);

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
      <div id="top" className="sd-light min-h-screen overflow-x-clip">
        {/* Sticky Frosted Header + Scroll Progress Bar */}
        <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <a href="#top" aria-label="SwiftDesk Home"><SwiftDeskLogo size="sm" theme="light" /></a>
            <nav className="hidden md:flex gap-7 text-sm font-medium text-slate-600" aria-label="Main navigation">
              {NAV.map(([href, label]) => (
                <a key={href} href={href} className="hover:text-blue-700 transition-colors">{label}</a>
              ))}
            </nav>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link to="/login" className="sd-btn-ghost !px-2.5 sm:!px-3">Login</Link>
              <Link to="/register" className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold sd-cta-flame">
                <span className="sm:hidden">Start Free</span>
                <span className="hidden sm:inline">Start Free Trial</span>
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="md:hidden p-2 rounded-lg hover:bg-slate-100"
                aria-label="Toggle menu"
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <motion.div
            style={{ scaleX, transformOrigin: '0% 50%' }}
            aria-hidden="true"
            className="h-[2.5px] bg-gradient-to-r from-blue-600 via-sky-500 to-orange-500"
          />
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
                    className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold sd-cta-flame"
                  >
                    Start 14-Day Free Trial
                  </Link>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Rich Gradient Mesh Hero */}
        <section className="relative sd-hero-mesh overflow-hidden px-4 sm:px-6 pt-12 sm:pt-16 pb-16 text-center">
          <div aria-hidden="true" className="absolute inset-0 sd-dot-grid [mask-image:radial-gradient(ellipse_75%_60%_at_50%_20%,#000_55%,transparent_100%)] pointer-events-none" />

          <div className="relative max-w-6xl mx-auto">
            {/* Live Workflow Hook Pill */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur border border-blue-200/80 shadow-sm text-xs font-semibold text-slate-700 mb-5 max-w-full"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <AnimatePresence mode="wait">
                <motion.span
                  key={tickerIdx}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="truncate"
                >
                  {LIVE_TICKER[tickerIdx]}
                </motion.span>
              </AnimatePresence>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.05, ease: EASE_OUT }}
              className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 max-w-4xl mx-auto leading-[1.08]"
            >
              One Platform.{' '}
              <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-orange-500 bg-clip-text text-transparent">
                Every Order.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.12, ease: EASE_OUT }}
              className="mt-5 text-base sm:text-lg text-slate-600 max-w-[60ch] mx-auto leading-relaxed"
            >
              Run fast counter billing, table QR ordering, kitchen tickets, and 1-tap cashier payments from one vibrant, easy screen your team learns in minutes.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18, ease: EASE_OUT }}
              className="mt-8 flex flex-col sm:flex-row justify-center gap-3"
            >
              <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-base font-bold sd-cta-flame">
                Start 14-Day Free Trial <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#product"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/90 backdrop-blur hover:bg-white border border-slate-300 text-slate-800 font-semibold px-6 py-3.5 text-base shadow-sm transition active:scale-[0.97]"
              >
                Try Interactive Demo
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.25 }}
              className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs sm:text-sm font-medium text-slate-600"
            >
              <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-600" /> 14-day free trial</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-600" /> No credit card needed</span>
              <span className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-600" /> Setup in 5 minutes</span>
            </motion.div>

            {/* Colorful Elevated Role Cards */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.28, ease: EASE_OUT }}
              className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3 text-left"
            >
              {ROLE_HIGHLIGHTS.map(({ icon: Icon, label, text, iconBg }) => (
                <div
                  key={label}
                  className="rounded-2xl bg-white/85 backdrop-blur border border-white shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] hover:shadow-[0_14px_30px_-12px_rgba(37,99,235,0.2)] hover:-translate-y-0.5 transition-all p-3.5 sm:p-4 flex items-start gap-3"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md ${iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 leading-snug">{label}</p>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">{text}</p>
                  </div>
                </div>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.34, ease: EASE_OUT }}
              className="max-w-5xl mx-auto mt-10"
            >
              <DashboardPreview />
            </motion.div>
          </div>
        </section>

        {/* Rich Midnight Navy Hooks Band */}
        <section className="sd-dark-band px-4 sm:px-6 py-14 sm:py-16">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-sky-300">
                <Sparkles className="w-3.5 h-3.5" /> Built for Real Rush Hours
              </span>
              <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">
                Stop losing orders, time, and peace of mind
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {HOOKS.map(({ icon: Icon, title, text, accent }, i) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: i * 0.08, ease: EASE_OUT }}
                  className="rounded-2xl bg-white/[0.06] border border-white/10 backdrop-blur-sm p-6 hover:bg-white/[0.09] transition"
                >
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-4 ${accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold !text-white">{title}</h3>
                  <p className="mt-2 text-sm text-[#cbd5e1] leading-relaxed">{text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Before / After */}
        <ChaosToOrder />

        {/* Colorful Interactive Tabbed Product Tour */}
        <section id="product" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20 bg-[#f8fafc]">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
                Interactive Product Tour
              </span>
              <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                Try how SwiftDesk works
              </h2>
              <p className="mt-2 text-base text-slate-600 leading-relaxed">
                Tap any module below — <strong className="text-slate-900">POS Billing</strong> and <strong className="text-slate-900">Cashier &amp; Orders</strong> are live clickable previews.
              </p>
            </div>

            <div className="mt-8 flex gap-2 overflow-x-auto pb-2 justify-start sm:justify-center" role="tablist" aria-label="Product modules">
              {SHOWCASE.map((tab) => {
                const active = activeFeature === tab.id;
                const TabIcon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveFeature(tab.id)}
                    className={`relative inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap border transition active:scale-[0.97] ${
                      active
                        ? 'border-transparent text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeFeatureTab"
                        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                        className={`absolute inset-0 rounded-full shadow-md ${tab.pillActive}`}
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
                initial={{ opacity: 0, y: 10, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.99 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="mt-7 rounded-2xl bg-white border border-slate-200 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.16)] p-5 sm:p-8 grid lg:grid-cols-5 gap-8 items-center"
              >
                <div className="lg:col-span-2 space-y-4">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${currentTab.badge}`}>
                    {currentTab.label}
                  </span>
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900 leading-tight">{currentTab.title}</h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{currentTab.text}</p>
                  <ul className="space-y-2.5">
                    {currentTab.points.map((p) => (
                      <li key={p} className="flex gap-2.5 text-sm text-slate-700 leading-snug">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 flex flex-wrap items-center gap-4">
                    <Link to="/register" className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold sd-cta-flame">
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

        {/* Colorful 4-Step Flow with Arrow Connectors */}
        <section id="workflow" className="scroll-mt-16 px-4 sm:px-6 py-14 sm:py-20 bg-white border-t border-slate-200">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-center">
              How one order flows in SwiftDesk
            </h2>
            <ol className="mt-9 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FLOW.map(([num, title, text, grad], i) => (
                <motion.li
                  key={num}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: i * 0.07, ease: EASE_OUT }}
                  className="sd-panel p-5 relative hover:shadow-md hover:-translate-y-0.5 transition-all"
                >
                  {i < FLOW.length - 1 && (
                    <>
                      <span
                        aria-hidden="true"
                        className={`absolute z-10 top-9 -translate-y-1/2 left-[3.75rem] -right-8 hidden items-center text-blue-400 ${
                          i % 2 === 0 ? 'sm:flex' : 'lg:flex'
                        }`}
                      >
                        <span className="h-0.5 flex-1 bg-gradient-to-r from-blue-300 to-orange-300" />
                        <ChevronRight className="w-4 h-4 -ml-2.5 shrink-0" />
                      </span>
                      <span aria-hidden="true" className="absolute top-full left-9 h-4 w-0.5 bg-blue-200 sm:hidden" />
                    </>
                  )}
                  <span className={`inline-flex w-9 h-9 rounded-xl bg-gradient-to-br ${grad} text-white font-bold text-sm items-center justify-center shadow-sm`}>
                    {num}
                  </span>
                  <p className="mt-3.5 text-base font-bold text-slate-900">{title}</p>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{text}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* Rich Pricing Section */}
        <section id="pricing" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20 bg-gradient-to-b from-slate-50 via-blue-50/30 to-slate-50 border-y border-slate-200">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                14-Day Free Trial on Every Plan
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Simple, transparent pricing
              </h2>
              <p className="mt-2 text-base text-slate-600 max-w-xl mx-auto">
                Table QR ordering and the Kitchen Screen (KDS) are included right from Starter.
              </p>
              <div className="mt-6 inline-flex items-center p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition active:scale-[0.97] ${
                    billingCycle === 'monthly' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition active:scale-[0.97] ${
                    billingCycle === 'yearly' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Yearly <span className={billingCycle === 'yearly' ? 'text-amber-200' : 'text-emerald-700'}>· Save 2 mo</span>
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
                {plans.map((plan, idx) => {
                  const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
                  const monthlyEq = Math.round(Number(plan.yearlyPrice || 0) / 12);
                  const savings = Math.max(0, Number(plan.monthlyPrice || 0) * 12 - Number(plan.yearlyPrice || 0));

                  return (
                    <motion.div
                      key={plan.code}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.35, delay: idx * 0.08, ease: EASE_OUT }}
                      className={`relative bg-white rounded-2xl p-6 flex flex-col border transition-all ${
                        plan.isHighlighted
                          ? 'border-2 border-blue-600 shadow-[0_24px_60px_-20px_rgba(37,99,235,0.28)] md:-translate-y-2'
                          : 'border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5'
                      }`}
                    >
                      {plan.isHighlighted && (
                        <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#c2410c] to-[#ea580c] text-white text-[11px] font-bold uppercase tracking-wider shadow-md whitespace-nowrap">
                          Most Popular
                        </span>
                      )}

                      <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed min-h-[42px]">{plan.description}</p>

                      <div className="mt-5 mb-4">
                        <div className="flex items-baseline gap-1">
                          <span className="text-4xl font-extrabold text-slate-900 tabular-nums">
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
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 py-2">
                          <p className="text-sm font-bold text-slate-900 tabular-nums">{plan.limits?.maxStaff || '-'}</p>
                          <p className="text-[11px] text-slate-500">Staff</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 py-2">
                          <p className="text-sm font-bold text-slate-900 tabular-nums">{plan.limits?.maxTables || '-'}</p>
                          <p className="text-[11px] text-slate-500">Tables</p>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 py-2">
                          <p className="text-sm font-bold text-slate-900 tabular-nums">{plan.limits?.maxMenuItems || '-'}</p>
                          <p className="text-[11px] text-slate-500">Dishes</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 mb-5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${plan.modules?.kds ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                          {plan.modules?.kds ? '✓ Kitchen Screen' : 'No KDS'}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${plan.modules?.exports ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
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
                        className={
                          plan.isHighlighted
                            ? 'w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold sd-cta-flame'
                            : 'sd-btn-secondary w-full !py-3 !font-semibold'
                        }
                      >
                        Start 14-Day Free Trial
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            )}

            <div className="mt-9 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-600 font-medium">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Zero auto-debit</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Cancel anytime</span>
              <span className="inline-flex items-center gap-1.5"><Smartphone className="w-4 h-4 text-emerald-600" /> Works on phone, tablet &amp; PC</span>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-16 px-4 sm:px-6 py-16 sm:py-20 bg-white">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-center">Common questions</h2>
            <div className="mt-7 sd-panel divide-y divide-slate-100 overflow-hidden">
              {FAQS.map((f) => (
                <details key={f.q} className="group px-5 py-4 hover:bg-slate-50/70 transition-colors">
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-slate-900">
                    {f.q}
                    <ChevronDown aria-hidden="true" className="w-4 h-4 shrink-0 text-blue-600 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-[65ch]">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-16 px-4 sm:px-6 py-16 bg-[#f8fafc] border-t border-slate-200">
          <div className="max-w-6xl mx-auto grid lg:grid-cols-5 gap-10">
            <div className="lg:col-span-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Talk to us</h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
                Questions about setup, migration, or choosing the right plan? Reach us directly.
              </p>
              <ul className="mt-6 space-y-3">
                {CONTACTS.map(({ icon: Icon, label, value, href, tone }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target={href.startsWith('https') ? '_blank' : undefined}
                      rel="noreferrer"
                      className="sd-panel flex items-center gap-3.5 p-3.5 hover:!border-blue-300 hover:shadow-md transition-all"
                    >
                      <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${tone}`}>
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs text-slate-500">{label}</span>
                        <span className="block text-sm font-semibold text-slate-900 break-all">{value}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-3">
              {supportSent ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="sd-panel p-8 text-center space-y-3 bg-emerald-50/50 border-emerald-200"
                >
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
                </motion.div>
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

        {/* Rich Midnight Navy Final Conversion Band */}
        <section className="sd-dark-band px-4 sm:px-6 py-16 text-center">
          <div className="max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight !text-white">
              Ready to run a calmer, faster counter?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#cbd5e1]">
              Launch your private restaurant workspace in 5 minutes — free for 14 days, zero card required.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
              <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-sm sm:text-base font-bold sd-cta-flame">
                Start 14-Day Free Trial <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/login" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 hover:bg-white/10 text-[#f8fafc] font-semibold px-6 py-3.5 text-sm sm:text-base transition active:scale-[0.97]">
                Sign in
              </Link>
            </div>
          </div>
        </section>

        <footer className="border-t border-slate-200 px-4 sm:px-6 py-8 bg-white">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-slate-600">
            <SwiftDeskLogo size="sm" theme="light" />
            <nav className="flex flex-wrap justify-center gap-5" aria-label="Footer navigation">
              {NAV.map(([href, label]) => <a key={href} href={href} className="hover:text-blue-700 transition-colors">{label}</a>)}
              <Link to="/login" className="hover:text-blue-700 transition-colors">Login</Link>
              <Link to="/super-admin/login" className="hover:text-blue-700 transition-colors">Platform Admin</Link>
            </nav>
            <p className="text-xs text-slate-500">© {new Date().getFullYear()} SwiftDesk · Run Smart. Serve Better.</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

export default LandingPage;
