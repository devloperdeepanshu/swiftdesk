import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CreditCard,
  UtensilsCrossed,
  QrCode,
  ChefHat,
  Users,
  BarChart3,
  Grid3X3,
  ShieldCheck,
  ArrowRight,
  Check,
  ChevronDown,
  Send,
  Zap,
  Clock,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import SwiftDeskLogo from '../../components/brand/SwiftDeskLogo';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

const FEATURES = [
  {
    icon: CreditCard,
    title: 'Fast POS & Billing',
    desc: 'Generate accurate bills in seconds with variants, add-ons, item & bill discounts, GST/tax calculation, and instant thermal receipt printing.',
  },
  {
    icon: QrCode,
    title: 'Table QR Ordering',
    desc: 'Every table gets its own unique QR code. Guests browse your digital menu and send orders directly to your kitchen without creating an account.',
  },
  {
    icon: ChefHat,
    title: 'Live Kitchen Display (KDS)',
    desc: 'Real-time order cards synced via WebSockets. Kitchen staff accept, prepare, and mark orders ready from any tablet or display screen.',
  },
  {
    icon: Grid3X3,
    title: 'Table Management',
    desc: 'See available, occupied, and reserved tables at a glance. Assign orders, monitor active bills, and close completed tables cleanly.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Menu & Category Control',
    desc: 'Create categories, upload dish photos, configure sizes and add-ons, toggle availability, and keep POS & QR menus instantly synced.',
  },
  {
    icon: Users,
    title: 'Staff & Role Permissions',
    desc: 'Add owners, managers, cashiers, and kitchen staff with backend-enforced permissions tailored to every restaurant role.',
  },
  {
    icon: BarChart3,
    title: 'Sales Reports & Exports',
    desc: 'Track daily, weekly, monthly, and custom date-range sales, payment breakdowns, best sellers, taxes, and export to CSV or Excel.',
  },
  {
    icon: ShieldCheck,
    title: 'Multi-Tenant Security',
    desc: 'Every business operates inside a strictly isolated workspace with JWT authentication, password hashing, rate limiting, and audit logs.',
  },
];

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

const STEPS = [
  {
    step: '01',
    title: 'Create your workspace',
    desc: 'Register your restaurant or café and complete the guided setup for business info, currency, tax, and tables.',
  },
  {
    step: '02',
    title: 'Add your menu & QR codes',
    desc: 'Organize categories, add dishes with variants and add-ons, and download table-specific QR codes ready to print.',
  },
  {
    step: '03',
    title: 'Take orders & bill faster',
    desc: 'Run POS counters, sync live orders to the kitchen display, and review real sales reports every single day.',
  },
];

function LandingPage() {
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [openFaq, setOpenFaq] = useState(0);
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
    <div className="min-h-screen bg-navy-950 text-slate-100 overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-subtle bg-navy-950/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="shrink-0">
            <SwiftDeskLogo size="sm" />
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-white transition">Features</a>
            <a href="#preview" className="hover:text-white transition">Product</a>
            <a href="#how-it-works" className="hover:text-white transition">How It Works</a>
            <a href="#pricing" className="hover:text-white transition">Pricing</a>
            <a href="#faq" className="hover:text-white transition">FAQ</a>
            <a href="#contact" className="hover:text-white transition">Contact</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link to="/login" className="sd-btn-ghost !text-xs sm:!text-sm">
              Login
            </Link>
            <Link to="/register" className="sd-btn-primary !py-2 !px-3.5 !text-xs sm:!text-sm">
              Start Free Trial
              <ArrowRight className="w-4 h-4 hidden sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="relative pt-14 pb-20 sm:pt-20 sm:pb-24 px-4 sm:px-6">
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[420px] bg-gradient-to-b from-brand-blue/20 via-brand-electric/10 to-transparent blur-3xl rounded-full" />
        <div className="max-w-6xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-blue/10 border border-brand-blue/30 text-xs font-semibold text-brand-cyan mb-6"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Restaurant & Café Management Software
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="flex justify-center mb-6"
          >
            <SwiftDeskLogo size="xl" stacked />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.1]"
          >
            One Platform.{' '}
            <span className="bg-gradient-to-r from-brand-electric via-brand-cyan to-sky-300 bg-clip-text text-transparent">
              Every Order.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto mt-5 leading-relaxed"
          >
            Smart management for restaurants, cafés and growing food businesses. Run fast POS billing,
            table-specific QR ordering, live kitchen displays, staff permissions and sales reports from one
            simple workspace. <strong className="text-white">Run Smart. Serve Better.</strong>
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <Link to="/register" className="sd-btn-primary !px-7 !py-3.5 !text-base w-full sm:w-auto">
              Start Free Trial
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/login" className="sd-btn-secondary !px-7 !py-3.5 !text-base w-full sm:w-auto">
              Sign in to Workspace
            </Link>
          </motion.div>

          {/* Brand Essence Pills from Brand Sheet */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {['Simple', 'Fast', 'Reliable', 'Modern', 'For Restaurants'].map((pill) => (
              <span
                key={pill}
                className="px-3.5 py-1 rounded-full text-xs font-medium text-slate-300 bg-navy-800/80 border border-subtle"
              >
                {pill}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Interface Preview Mockup */}
      <section id="preview" className="px-4 sm:px-6 pb-20">
        <div className="max-w-6xl mx-auto">
          <div className="sd-card p-2 sm:p-3 border-brand-blue/30 shadow-glow">
            <div className="rounded-xl bg-navy-950 border border-subtle overflow-hidden">
              <div className="h-10 bg-navy-900 border-b border-subtle px-4 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
                </div>
                <span className="text-[11px] font-medium text-slate-400">
                  SwiftDesk Workspace — Product Interface Preview
                </span>
                <span className="text-[10px] text-brand-cyan font-semibold uppercase tracking-wider">Live UI</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-6">
                <div className="lg:col-span-3 space-y-2.5">
                  <div className="rounded-xl bg-brand-blue/15 border border-brand-blue/30 px-3 py-2 text-xs font-semibold text-white">
                    Fast POS & Billing
                  </div>
                  <div className="rounded-xl bg-navy-800/60 border border-subtle px-3 py-2 text-xs text-slate-400">
                    Active Orders Workflow
                  </div>
                  <div className="rounded-xl bg-navy-800/60 border border-subtle px-3 py-2 text-xs text-slate-400">
                    Kitchen Display (KDS)
                  </div>
                  <div className="rounded-xl bg-navy-800/60 border border-subtle px-3 py-2 text-xs text-slate-400">
                    Table QR Codes
                  </div>
                  <div className="rounded-xl bg-navy-800/60 border border-subtle px-3 py-2 text-xs text-slate-400">
                    Sales Reports & Exports
                  </div>
                </div>
                <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-navy-850 border border-subtle p-4">
                    <div className="flex items-center gap-2 text-brand-cyan text-xs font-semibold">
                      <Zap className="w-4 h-4" /> Fast Checkout
                    </div>
                    <p className="text-sm font-bold text-white mt-2">Minimum-Click Billing</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Tap items, apply discounts or variants, pick Cash / UPI / Card and print receipts in seconds.
                    </p>
                  </div>
                  <div className="rounded-xl bg-navy-850 border border-subtle p-4">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                      <Clock className="w-4 h-4" /> Real-Time Sync
                    </div>
                    <p className="text-sm font-bold text-white mt-2">Pending → Ready Flow</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Orders placed at POS or scanned from Table QR appear on the kitchen screen immediately.
                    </p>
                  </div>
                  <div className="rounded-xl bg-navy-850 border border-subtle p-4">
                    <div className="flex items-center gap-2 text-sky-400 text-xs font-semibold">
                      <Smartphone className="w-4 h-4" /> QR Ordering
                    </div>
                    <p className="text-sm font-bold text-white mt-2">Table-Linked Menus</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Each table carries a unique secure QR link so every guest order routes accurately.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-4 sm:px-6 py-20 border-t border-subtle bg-navy-900/40">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-cyan">Core Platform</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
              Smart Restaurant Management. <span className="text-brand-electric">Made Simple.</span>
            </h2>
            <p className="text-slate-400 mt-3 text-sm sm:text-base">
              Built strictly around everyday restaurant and café operations — orders, billing, tables, kitchen, staff, and reports.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="sd-card-hover p-5 flex flex-col">
                  <div className="w-11 h-11 rounded-xl bg-brand-blue/15 border border-brand-blue/30 text-brand-cyan flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">{feat.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Use Cases */}
      <section className="px-4 sm:px-6 py-20">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'Cafés & Bakeries',
              desc: 'Speed up morning queues with quick-add beverage variants, add-ons, and instant takeaway receipts.',
            },
            {
              title: 'Dine-In Restaurants',
              desc: 'Manage floor tables, table-specific QR ordering, kitchen ticket status, and smooth table settlement.',
            },
            {
              title: 'Growing Food Brands',
              desc: 'Empower managers, cashiers and kitchen staff with isolated roles, clean analytics, and exportable sales reports.',
            },
          ].map((uc) => (
            <div key={uc.title} className="sd-card p-6 border-subtle">
              <div className="h-1 w-12 rounded-full bg-gradient-to-r from-brand-blue to-brand-cyan mb-4" />
              <h3 className="text-lg font-bold text-white">{uc.title}</h3>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">{uc.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="px-4 sm:px-6 py-20 border-t border-subtle bg-navy-900/40">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-cyan">How It Works</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
              Go digital in three clear steps
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((s) => (
              <div key={s.step} className="sd-card p-6 relative">
                <span className="text-3xl font-extrabold text-brand-blue/35">{s.step}</span>
                <h3 className="text-lg font-bold text-white mt-2">{s.title}</h3>
                <p className="text-sm text-slate-400 mt-2 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="px-4 sm:px-6 py-20">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-cyan">Pricing & Plans</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2">
              Simple SaaS pricing for every stage
            </h2>
            <div className="mt-5 inline-flex items-center p-1 rounded-xl bg-navy-800 border border-subtle">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  billingCycle === 'monthly' ? 'bg-brand-blue text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  billingCycle === 'yearly' ? 'bg-brand-blue text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Yearly
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
              return (
                <div
                  key={plan.code}
                  className={`sd-card p-6 flex flex-col ${
                    plan.isHighlighted ? 'border-brand-electric shadow-glow relative' : ''
                  }`}
                >
                  {plan.isHighlighted && (
                    <span className="self-start text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-brand-blue text-white mb-3">
                      Recommended
                    </span>
                  )}
                  <h3 className="text-xl font-bold text-white">{plan.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">{plan.description}</p>
                  <div className="mt-5 mb-5">
                    <span className="text-3xl font-extrabold text-white">₹{Number(price).toLocaleString('en-IN')}</span>
                    <span className="text-xs text-slate-400"> / {billingCycle === 'yearly' ? 'year' : 'month'}</span>
                    {plan.trialDays > 0 && (
                      <p className="text-[11px] text-brand-cyan font-medium mt-1">
                        Includes {plan.trialDays}-day free trial
                      </p>
                    )}
                  </div>
                  <ul className="space-y-2.5 flex-1 mb-6">
                    {(plan.features || []).map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-slate-300">
                        <Check className="w-4 h-4 text-brand-cyan shrink-0 mt-0.5" />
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
      <section id="faq" className="px-4 sm:px-6 py-20 border-t border-subtle bg-navy-900/40">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-cyan">FAQ</p>
            <h2 className="text-3xl font-extrabold text-white mt-2">Frequently asked questions</h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((item, idx) => (
              <div key={item.q} className="sd-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left gap-4"
                >
                  <span className="text-sm font-semibold text-white">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180 text-brand-cyan' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="px-5 pb-4 text-sm text-slate-400 leading-relaxed">{item.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact / Support */}
      <section id="contact" className="px-4 sm:px-6 py-20">
        <div className="max-w-4xl mx-auto sd-card p-6 sm:p-10 border-brand-blue/25">
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-cyan">Contact & Support</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-2">Have questions about SwiftDesk?</h2>
            <p className="text-sm text-slate-400 mt-1">Send us a message and it goes directly to our platform support desk.</p>
          </div>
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
      </section>

      {/* Footer */}
      <footer className="border-t border-subtle bg-navy-900/70 px-4 sm:px-6 py-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <SwiftDeskLogo size="sm" showTagline />
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-400">
            <Link to="/login" className="hover:text-white transition">Login</Link>
            <Link to="/register" className="hover:text-white transition">Start Free Trial</Link>
            <Link to="/super-admin/login" className="hover:text-white transition">Platform Admin</Link>
          </div>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} SwiftDesk. Run Smart. Serve Better.</p>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
