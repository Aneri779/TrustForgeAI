// Global Framer Motion Variants and Spring Configs
import { m } from 'framer-motion';

// Common spring configuration for fluid enterprise motion
export const springConfig = {
  type: 'spring',
  stiffness: 260,
  damping: 25,
  mass: 1.2
};

export const slowSpringConfig = {
  type: 'spring',
  stiffness: 100,
  damping: 20
};

// Fade up animation for cards, elements
export const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: springConfig
  },
  exit: {
    opacity: 0,
    y: -20,
    transition: { duration: 0.2, ease: "easeInOut" }
  }
};

// Fade in
export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { 
    opacity: 1,
    transition: { duration: 0.4, ease: "easeOut" }
  },
  exit: { opacity: 0, transition: { duration: 0.2 } }
};

// Stagger container for lists, dashboard cards
export const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    }
  }
};

// Page transition
export const pageTransition = {
  hidden: { opacity: 0, filter: 'blur(10px)', scale: 0.98 },
  visible: { 
    opacity: 1, 
    filter: 'blur(0px)', 
    scale: 1,
    transition: slowSpringConfig
  },
  exit: { 
    opacity: 0, 
    filter: 'blur(10px)', 
    scale: 1.02,
    transition: { duration: 0.3, ease: 'easeIn' }
  }
};

// Hover glow and elevation for cards
export const hoverCard = {
  rest: { scale: 1, boxShadow: '0px 0px 0px rgba(0,255,0,0)' },
  hover: { 
    scale: 1.02, 
    boxShadow: '0px 8px 30px rgba(0, 255, 128, 0.15)',
    transition: { type: 'spring', stiffness: 300, damping: 20 }
  }
};

// Magnetic button hover
export const hoverButton = {
  rest: { scale: 1 },
  hover: { scale: 1.05, transition: { type: 'spring', stiffness: 400, damping: 10 } },
  tap: { scale: 0.95 }
};
