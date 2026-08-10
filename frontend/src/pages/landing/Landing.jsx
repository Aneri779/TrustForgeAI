import React, { useState, useEffect, useRef, useReducer } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { m, useMotionValue, useTransform, animate, useInView, AnimatePresence } from 'framer-motion';
import {
  FiBriefcase,
  FiMic,
  FiVideo,
  FiCreditCard,
  FiImage,
  FiUpload,
  FiCpu,
  FiSearch,
  FiShield,
  FiFileText
} from 'react-icons/fi';
import Footer from '../../components/layout/Footer/Footer';
import styles from './Landing.module.css';
import { useAuth } from '../../context/AuthContext';
import { LogoSVG } from '../../components/layout/Navbar/Navbar';

// ── Reduced-motion detection (Disabled to force enterprise animations) ────
const prefersReducedMotion = false;

// ── Counter component ─────────────────────────────────────────────────────
function Counter({ value, duration = 1.2 }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-50px' });
  const count = useMotionValue(0);
  const [displayValue, setDisplayValue] = useState('0');

  useEffect(() => {
    if (!isInView) return;
    const numericPart = value.replace(/[^0-9.]/g, '');
    const suffix = value.replace(/[0-9.]/g, '');
    const target = parseFloat(numericPart);

    if (isNaN(target)) {
      setDisplayValue(value);
      return;
    }

    if (prefersReducedMotion) {
      setDisplayValue(value);
      return;
    }

    const controls = animate(count, target, {
      duration,
      ease: 'easeOut',
      onUpdate: (latest) => {
        const rounded = Number.isInteger(target)
          ? Math.round(latest)
          : latest.toFixed(1);
        setDisplayValue(rounded + suffix);
      },
    });
    return () => controls.stop();
  }, [value, duration, count, isInView]);

  return <span ref={ref}>{displayValue}</span>;
}

// ── Timeline line draw (SVG stroke-dashoffset) ────────────────────────────
function TimelineLine() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  
  if (prefersReducedMotion) {
    return <div ref={ref} className={styles.timelineProgressLine} style={{ width: '100%' }} />;
  }

  return (
    <div ref={ref} style={{ position: 'absolute', top: 30, left: 0, right: 0, height: 2, zIndex: 2 }}>
      {/* Animated Progress Line */}
      <m.div
        className={styles.timelineProgressLine}
        initial={{ width: '0%' }}
        animate={isInView ? { width: '100%' } : {}}
        transition={{ duration: 1.5, ease: 'easeInOut', delay: 0.2 }}
        style={{ top: 0 }}
      />
      
      {/* Continuous Processing Pulse */}
      {isInView && (
        <m.div
          style={{
            position: 'absolute',
            top: -2,
            left: 0,
            width: '100%',
            height: '6px',
            background: 'linear-gradient(90deg, transparent, rgba(63, 203, 137, 0.8), transparent)',
            filter: 'blur(4px)',
            zIndex: 3
          }}
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 2.5, ease: 'linear', repeat: Infinity, delay: 1.7 }}
        />
      )}
    </div>
  );
}

// ── Per-model idle icon animation variants ────────────────────────────────
const modelIdleVariants = {
  // Voice → waveform pulse (scale Y)
  1: {
    animate: prefersReducedMotion ? {} : {
      scaleY: [1, 1.12, 0.92, 1.08, 1],
      transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
    },
  },
  // Deepfake → soft flicker / scan brightness
  2: {
    animate: prefersReducedMotion ? {} : {
      opacity: [1, 0.65, 1, 0.8, 1],
      transition: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
    },
  },
  // Banking → gentle tilt shine
  3: {
    animate: prefersReducedMotion ? {} : {
      rotate: [0, 4, 0, -4, 0],
      transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
    },
  },
  // Romance → soft glow pulse (scale)
  4: {
    animate: prefersReducedMotion ? {} : {
      scale: [1, 1.08, 1],
      transition: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
    },
  },
  // Recruitment → lift
  5: {
    animate: prefersReducedMotion ? {} : {
      y: [0, -4, 0],
      transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
    },
  },
  // APK → rotating scan
  6: {
    animate: prefersReducedMotion ? {} : {
      scale: [1, 1.08, 1],
      rotate: 0,
      transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
    },
  },
};

// ── Orbit card with pause-on-hover ────────────────────────────────────────
function OrbitCard({ model, onNavigate }) {
  const [hovered, setHovered] = useState(false);
  const Icon = model.icon;
  return (
    <div
      className={`${styles.orbitCardWrapper} ${hovered ? styles.orbitPaused : ''}`}
      style={{ '--init-angle': model.angle }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <m.div
        className={styles.orbitCard}
        onClick={onNavigate}
        animate={
          prefersReducedMotion
            ? {}
            : hovered
            ? { scale: 1.08 }
            : { scale: 1 }
        }
        transition={{ duration: 0.2, ease: 'easeOut' }}
      >
        <div
          className={`${styles.orbitCardIconBox} ${hovered ? styles.orbitCardIconHovered : ''}`}
        >
          <m.div
            animate={
              prefersReducedMotion
                ? {}
                : hovered
                ? { scale: [1, 1.25, 1], rotate: [0, -12, 12, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={
              hovered
                ? { duration: 0.5, ease: 'easeOut' }
                : { duration: 0.2 }
            }
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon />
          </m.div>
        </div>
        <span className={styles.orbitCardLabel}>{model.title}</span>
      </m.div>
    </div>
  );
}

// ── Halo ring behind shield ───────────────────────────────────────────────
function HaloRing() {
  if (prefersReducedMotion) return null;
  return (
    <m.div
      className={styles.haloRing}
      animate={{ rotate: 360 }}
      transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
      aria-hidden="true"
    />
  );
}

// ── Radar scan-light sweep ───────────────────────────────────────────────
// Two conic-gradient discs (gold + teal), each masked to a tight ring band
// at the shield's outer edge using a radial-gradient mask.
// Both rotate at 3 s linear — constant speed, mechanical feel.
// z-index 6 & 7 — below emblemWrapper (z: 10), above haloRing (z: 5).
function RadarSweep() {
  if (prefersReducedMotion) return null;
  return (
    <>
      {/* Teal secondary beam — 180° opposite gold */}
      <div className={styles.radarSweepTeal} aria-hidden="true" />
      {/* Primary beam — leading edge at 12 o'clock */}
      <div className={styles.radarSweepGold}  aria-hidden="true" />
    </>
  );
}

// ── Main Landing component ────────────────────────────────────────────────
export default function Landing() {
  const navigate = useNavigate();
  const location = useLocation();
  const heroRef = useRef(null);
  const { user } = useAuth();

  useEffect(() => {
    if (location.state && location.state.scrollTo) {
      const id = location.state.scrollTo;
      navigate(location.pathname, { replace: true, state: {} });
      setTimeout(() => {
        const element = document.getElementById(id);
        if (element) {
          const offset = 90;
          const bodyRect = document.body.getBoundingClientRect().top;
          const elementRect = element.getBoundingClientRect().top;
          const elementPosition = elementRect - bodyRect;
          const offsetPosition = elementPosition - offset;
          window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
        } else if (id === 'hero') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);
    }
  }, [location, navigate]);

  const [particles, setParticles] = useState([]);
  const [stars, setStars] = useState([]);
  const [activeStep, setActiveStep] = useState(null);
  const [hoveredModelId, setHoveredModelId] = useState(null);
  const [heroKey, setHeroKey] = useState(0);

  // Global Mouse Tracking for Parallax
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const handleMouseMove = (e) => {
    const { clientX, clientY } = e;
    const { innerWidth, innerHeight } = window;
    // Normalize to -1 to 1
    const x = (clientX / innerWidth) * 2 - 1;
    const y = (clientY / innerHeight) * 2 - 1;
    mouseX.set(x);
    mouseY.set(y);
  };

  useEffect(() => {
    const handleReplay = () => {
      setHeroKey((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('replay-hero', handleReplay);
    return () => window.removeEventListener('replay-hero', handleReplay);
  }, []);

  useEffect(() => {
    const tempParticles = Array.from({ length: 30 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 2 + 1,
      duration: Math.random() * 15 + 15,
      delay: Math.random() * -30,
    }));
    const tempStars = Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 1.5 + 0.5,
      duration: Math.random() * 5 + 4,
      delay: Math.random() * -10,
    }));
    setParticles(tempParticles);
    setStars(tempStars);
  }, []);

  // ── Data (unchanged) ──────────────────────────────────────────────────
  const featureCards = [
    { id: 1, title: '6 AI Models', description: 'Specialized Scam Detection' },
    { id: 2, title: 'Privacy First', description: 'Secure In-Memory Data Scans' },
    { id: 3, title: 'Real-Time Scan', description: 'Deep Threat Telemetry' },
    { id: 4, title: 'Explainable Verdicts', description: 'Transparent Trust Indexing' },
  ];

  const statCards = [
    { id: 1, value: '6', label: 'Specialized Detection Models' },
    { id: 2, value: '100%', label: 'Secure Chain of Custody' },
    { id: 3, value: '99.2%', label: 'AI Threat Classification Accuracy' },
    { id: 4, value: 'Real-Time', label: 'Scanning Engine' },
  ];

  const modelCards = [
    { id: 1, title: 'Recruitment', icon: FiBriefcase, angle: '0deg', path: '/dashboard/recruitment' },
    { id: 2, title: 'Voice Clone', icon: FiMic, angle: '60deg', path: '/dashboard/voice' },
    { id: 3, title: 'Deepfake', icon: FiVideo, angle: '120deg', path: '/dashboard/deepfake' },
    { id: 4, title: 'Banking Scam', icon: FiCreditCard, angle: '180deg', path: '/dashboard/banking' },
    { id: 5, title: 'Romance Scam', icon: FiImage, angle: '240deg', path: '/dashboard/romance' },
    { id: 6, title: 'APK Malware', icon: FiShield, angle: '300deg', path: '/dashboard/apk' },
  ];

  const howItWorksSteps = [
    { id: 1, step: 'Step 1', title: 'Upload Payload', description: 'Submit audio, video, chat screenshots, logs, or APK binaries.', icon: FiUpload },
    { id: 2, step: 'Step 2', title: 'Verify Schema', description: 'Automatic type validation checks alignment with specific scanner protocols.', icon: FiCpu },
    { id: 3, step: 'Step 3', title: 'AI Analysis', description: 'Isolated models perform OCR, voice spectrum matching, or metadata analysis.', icon: FiSearch },
    { id: 4, step: 'Step 4', title: 'Trust Engine Check', description: 'Synthesizes indicators into a global trust score (0 to 100).', icon: FiShield },
    { id: 5, step: 'Step 5', title: 'Forensic Report', description: 'Provides clear breakdown, evidence logs, and safety recommendations.', icon: FiFileText },
  ];

  const modelsDetails = [
    { id: 1, title: 'Voice Clone Detection', description: 'Upload audio files (.mp3, .wav, .ogg) or record voice clips. Evaluates acoustic harmonics and formant frequency shifts to identify AI-generated clones.', icon: FiMic, path: '/dashboard/voice' },
    { id: 2, title: 'Deepfake Detection', description: 'Upload videos or paste URLs. Runs face boundary analysis and temporal consistency tests to flag lip-sync edits or face-swaps.', icon: FiVideo, path: '/dashboard/deepfake' },
    { id: 3, title: 'Banking Scam Detection', description: 'Analyze financial messages, links, screenshots, or URLs. Flags credit card phishing, routing scams, and malicious redirects.', icon: FiCreditCard, path: '/dashboard/banking' },
    { id: 4, title: 'Romance Scam Detection', description: 'Inspects chat logs or dating profile screenshots. Tracks emotional manipulation hooks, wire transfer solicitations, and coercive timelines.', icon: FiImage, path: '/dashboard/romance' },
    { id: 5, title: 'Recruitment Scam Detection', description: 'Cross-checks job postings, offer letters, or company website credentials. Flags unregistered businesses and prepayment collateral requests.', icon: FiBriefcase, path: '/dashboard/recruitment' },
    { id: 6, title: 'APK Scanner', description: 'Direct scan of Android APK binaries. Reports permission risk profiles, C2 network connections, and Banker Trojan overlays.', icon: FiShield, path: '/dashboard/apk' },
  ];

  const [ripples, setRipples] = useState([]);
  const handlePrimaryClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setRipples((prev) => [...prev, { id: Date.now(), x, y }]);
    setTimeout(() => {
      if (user) {
        navigate('/dashboard');
      } else {
        navigate('/login');
      }
    }, 300);
  };

  // Hero headline word-by-word stagger
  const heroWordVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 22 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
    },
  };

  const heroContainerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: prefersReducedMotion ? 0 : 0.08 },
    },
  };

  return (
    <div className={styles.landingPage} onMouseMove={handleMouseMove}>
      {/* Background container with subtle global parallax */}
      <m.div 
        className={styles.backgroundContainer}
        style={{
          x: useTransform(mouseX, [-1, 1], [-20, 20]),
          y: useTransform(mouseY, [-1, 1], [-20, 20])
        }}
      >
        <div className={styles.cyberGrid} />
        <div className={styles.gradientMesh} />
        
        {/* SVG Neural Network Paths */}
        <svg className={styles.neuralNetwork} viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <m.path 
            d="M 100 200 L 300 400 L 250 600 L 500 700 L 700 300 L 900 500" 
            stroke="url(#nnGrad)" strokeWidth="1.5" fill="none"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 0], opacity: [0.1, 0.5, 0.1] }}
            transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}
          />
          <m.path 
            d="M 150 700 L 400 500 L 600 800 L 800 600" 
            stroke="url(#nnGrad)" strokeWidth="1.5" fill="none"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [1, 0, 1], opacity: [0.1, 0.5, 0.1] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
          />
          <defs>
            <linearGradient id="nnGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3FCB89" />
              <stop offset="100%" stopColor="#C8A45A" />
            </linearGradient>
          </defs>
        </svg>

        <div className={styles.auroraGreen} />
        <div className={styles.auroraForest} />
        <div className={styles.auroraGoldRay} />

        {stars.map((star) => (
          <m.div
            key={star.id}
            className={styles.star}
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
            }}
            animate={prefersReducedMotion ? { opacity: 0.4 } : { opacity: [0.08, 0.8, 0.08] }}
            transition={{ duration: star.duration, repeat: Infinity, delay: star.delay, ease: 'easeInOut' }}
          />
        ))}

        {particles.map((p) => (
          <m.div
            key={p.id}
            className={styles.particle}
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
            }}
            animate={prefersReducedMotion ? { opacity: 0.3 } : { y: [0, -140, 0], opacity: [0, 0.5, 0] }}
            transition={{ duration: p.duration, repeat: Infinity, delay: p.delay, ease: 'linear' }}
          />
        ))}
      </m.div>

      {/* ── HERO SECTION ── */}
      <section id="hero" ref={heroRef} className={styles.heroSection}>
        <div className={styles.container}>
          <div className={styles.heroGrid} key={heroKey}>

            {/* Left: headline stagger */}
            <m.div
              className={styles.heroLeft}
              initial="hidden"
              animate="visible"
              variants={heroContainerVariants}
            >
              <h1 className={styles.heroTitle}>
                <span style={{ display: 'block' }}>
                  {['Digital', 'Scam', 'Detect'].map((word, i) => (
                    <m.span key={i} style={{ display: 'inline-block', marginRight: '0.25em' }} variants={heroWordVariants}>
                      {word}
                    </m.span>
                  ))}
                </span>
                <span className={styles.goldEmeraldGradient} style={{ display: 'block' }}>
                  {['before', 'they', 'detect', 'you.'].map((word, i) => (
                    <m.span key={i} style={{ display: 'inline-block', marginRight: '0.25em' }} variants={heroWordVariants}>
                      {word}
                    </m.span>
                  ))}
                </span>
              </h1>

              <m.p 
                className={styles.heroSubheadline} 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1, delay: 0.8, ease: 'easeOut' }}
              >
                TrustForge AI uses advanced artificial intelligence to verify real humans,
                detect fraud, and protect digital ecosystems in real time.
              </m.p>

              <m.div className={styles.heroBtns} variants={heroWordVariants}>
                <m.button
                  onClick={handlePrimaryClick}
                  className={styles.primaryBtn}
                  whileHover={{ y: -3, scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  Explore Platform
                  {ripples.map((ripple) => (
                    <span
                      key={ripple.id}
                      className={styles.ripple}
                      style={{ left: ripple.x, top: ripple.y }}
                    />
                  ))}
                </m.button>
              </m.div>
            </m.div>

            {/* Right: shield + orbit */}
            <div className={styles.heroRight}>
              <div className={styles.haloOrbitContainer}>
                <div className={styles.futuristicPlatform} />

                {/* Halo ring */}
                <HaloRing />

                {/* Radar scan-sweep — BEHIND the shield emblem */}
                <RadarSweep />

                {/* Shield with breathing pulse — 5 s independent */}
                <m.div
                  className={styles.emblemWrapper}
                  animate={
                    prefersReducedMotion
                      ? {}
                      : { scale: [1, 1.02, 1] }
                  }
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <LogoSVG size={180} className={styles.glowingShieldLogo} />
                  <div className={styles.volumetricGlow} />
                </m.div>

                {/* Orbit ring SVG */}
                <svg className={styles.orbitLines} viewBox="0 0 500 500">
                  <circle
                    cx="250" cy="250" r="180"
                    stroke="rgba(200,164,90,0.12)"
                    strokeWidth="1.5"
                    fill="none"
                  />
                </svg>


              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURE STRIP ── */}
      <section id="features" className={styles.featureSection}>
        <div className={styles.container}>
          <m.div
            className={styles.featureStrip}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.1 } },
            }}
          >
            {featureCards.map((feat) => (
              <m.div
                key={feat.id}
                className={styles.featureCard}
                variants={{
                  hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 20 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.5, ease: 'easeOut' },
                  },
                }}
                whileHover={{ y: -4 }}
              >
                <h4 className={styles.featTitle}>{feat.title}</h4>
                <p className={styles.featDesc}>{feat.description}</p>
              </m.div>
            ))}
          </m.div>
        </div>
      </section>

      {/* ── STATS SECTION ── */}
      <section className={styles.statsSection}>
        <div className={styles.container}>
          <m.div
            className={styles.statsStrip}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.1 } },
            }}
          >
            {statCards.map((stat) => (
              <m.div
                key={stat.id}
                className={styles.statCard}
                variants={{
                  hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 20 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.5, ease: 'easeOut' },
                  },
                }}
                whileHover={{ y: -3 }}
              >
                <h2 className={styles.statValue}>
                  <Counter value={stat.value} duration={1.2} />
                </h2>
                <p className={styles.statLabel}>{stat.label}</p>
              </m.div>
            ))}
          </m.div>
        </div>
      </section>

      {/* ── CHAIN OF CUSTODY / HOW IT WORKS ── */}
      <section id="how-it-works" className={styles.howItWorksSection}>
        <div className={styles.container}>
          <m.div
            className={styles.sectionHeader}
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <span className={styles.sectionBadge}>Enterprise Workflow</span>
            <h2 className={styles.sectionTitle}>Chain of Custody Processing</h2>
            <p className={styles.sectionSubtitle}>
              Every module follows a consistent operational pipeline that processes payloads securely.
            </p>
          </m.div>

          <div className={styles.timelineWrapper}>
            {/* Animated draw line (replaces static background line) */}
            <div className={styles.timelineBackgroundLine} />
            <TimelineLine stepCount={howItWorksSteps.length} />

            <m.div
              className={styles.stepsGrid}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: 0.12 } },
              }}
            >
              {howItWorksSteps.map((step, idx) => {
                const Icon = step.icon;
                const isActive = activeStep === step.id;
                return (
                  <m.div
                    key={step.id}
                    className={styles.stepCardWrapper}
                    onMouseEnter={() => setActiveStep(step.id)}
                    onMouseLeave={() => setActiveStep(null)}
                    variants={{
                      hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 30 },
                      visible: {
                        opacity: 1,
                        y: 0,
                        transition: { type: 'spring', stiffness: 100 },
                      },
                    }}
                  >
                    <div className={styles.timelineNodeWrapper}>
                      <m.div
                        className={`${styles.timelineNode} ${isActive ? styles.activeNode : ''}`}
                        animate={
                          isActive && !prefersReducedMotion
                            ? { scale: [1, 1.15, 1] }
                            : { scale: 1 }
                        }
                        transition={{ duration: 0.35, ease: 'easeOut' }}
                      >
                        <Icon className={styles.stepIcon} />
                      </m.div>
                    </div>
                    <div className={`${styles.stepCard} ${isActive ? styles.activeStepCard : ''}`}>
                      <span className={styles.stepNumber}>{step.step}</span>
                      <h4 className={styles.stepTitle}>{step.title}</h4>
                      <p className={styles.stepDescription}>{step.description}</p>
                    </div>
                  </m.div>
                );
              })}
            </m.div>
          </div>
        </div>
      </section>

      {/* ── SPECIALIZED AI ENGINES ── */}
      <section id="models" className={styles.modelsSection}>
        <div className={styles.container}>
          <m.div
            className={styles.sectionHeader}
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <span className={styles.sectionBadge}>Detection Suite</span>
            <h2 className={styles.sectionTitle}>Specialized AI Engines</h2>
            <p className={styles.sectionSubtitle}>
              Six deep learning classifiers trained on millions of scam signatures.
            </p>
          </m.div>

          <m.div
            className={styles.modelsGrid}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
            }}
          >
            {modelsDetails.map((model) => {
              const Icon = model.icon;
              const idleAnim = modelIdleVariants[model.id] || {};
              const isHovered = hoveredModelId === model.id;
              return (
                <m.div
                  key={model.id}
                  className={styles.modelDetailCard}
                  onClick={() => navigate(user ? model.path : '/login')}
                  onMouseEnter={() => setHoveredModelId(model.id)}
                  onMouseLeave={() => setHoveredModelId(null)}
                  variants={{
                    hidden: {
                      opacity: 0,
                      scale: prefersReducedMotion ? 1 : 0.9,
                      y: prefersReducedMotion ? 0 : 20,
                    },
                    visible: {
                      opacity: 1,
                      scale: 1,
                      y: 0,
                      transition: { type: 'spring', stiffness: 100, damping: 18 },
                    },
                  }}
                  whileHover={
                    prefersReducedMotion
                      ? {}
                      : { y: -6, transition: { duration: 0.2, ease: 'easeOut' } }
                  }
                  style={{
                    borderColor: isHovered
                      ? 'rgba(200,164,90,0.55)'
                      : undefined,
                    boxShadow: isHovered
                      ? '0 20px 45px rgba(0,0,0,0.4), 0 0 30px rgba(200,164,90,0.12)'
                      : undefined,
                  }}
                >
                  {/* Icon container with per-model idle animation */}
                  <m.div
                    className={styles.modelIconContainer}
                    animate={
                      isHovered
                        ? { scale: 1.1, transition: { duration: 0.2, ease: 'easeOut' } }
                        : (prefersReducedMotion ? {} : idleAnim.animate || {})
                    }
                  >
                    <Icon className={styles.modelCardIcon} />
                  </m.div>

                  <h3 className={styles.modelCardTitle}>{model.title}</h3>
                  <p className={styles.modelCardDescription}>{model.description}</p>
                </m.div>
              );
            })}
          </m.div>
        </div>
      </section>

      {/* ── ABOUT US ── */}
      <section id="about-us" className={styles.aboutUsSection}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionBadge}>Who We Are</span>
            <h2 className={styles.sectionTitle}>About TrustForge AI</h2>
            <p className={styles.sectionSubtitle}>
              Pioneering modern visual and auditory digital forensics to safeguard communication security.
            </p>
          </div>

          <m.div
            className={styles.aboutGrid}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { staggerChildren: 0.12 } },
            }}
          >
            <m.div
              className={styles.aboutContentCard}
              variants={{
                hidden: { opacity: 0, x: prefersReducedMotion ? 0 : -30 },
                visible: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 80 } },
              }}
            >
              <h3 className={styles.aboutCardTitle}>Our Mission</h3>
              <p className={styles.aboutCardText}>
                We believe that trust is the foundation of digital interaction. As cybercriminals
                leverage hyper-realistic generative AI to execute audio impersonations, face-swaps,
                and financial scams, we construct the defensive shields necessary to keep
                communities safe.
              </p>
              <p className={styles.aboutCardText}>
                By unifying deep neural networks with classic cryptographic chain of custody
                principles, TrustForge AI delivers immediate verification logs that stand up to
                forensic audit standards.
              </p>
            </m.div>

            <m.div
              className={styles.aboutContentCard}
              variants={{
                hidden: { opacity: 0, x: prefersReducedMotion ? 0 : 30 },
                visible: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 80 } },
              }}
            >
              <h3 className={styles.aboutCardTitle}>Platform Integrity</h3>
              <p className={styles.aboutCardText}>
                Security is not an afterthought; it is built into the bedrock of our architecture.
                Every scan is processed inside secure, isolated sandboxes. No user payload data is
                ever leaked, sold, or used for model fine-tuning without absolute cryptographic
                authorization.
              </p>
              <p className={styles.aboutCardText}>
                Trusted by security operations centers, threat researchers, and personal users
                worldwide, we stay one step ahead of synthetic manipulation.
              </p>
            </m.div>
          </m.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
