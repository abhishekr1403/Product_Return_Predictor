import { motion, useReducedMotion } from 'motion/react';

// Adapted from the Magic UI Blur Fade pattern.
export function BlurFade({ children, className }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 8, filter: 'blur(5px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: reduced ? 0 : 0.32, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}
