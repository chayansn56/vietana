import React from 'react';
import { motion } from 'motion/react';

export default function SantaSleigh() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-16 sm:top-20 z-10 overflow-hidden h-24"
    >
      <motion.div
        initial={{ x: '-220px', y: 12, opacity: 0 }}
        animate={{
          x: ['-220px', '110vw'],
          y: [12, 0, 14, 4, 10],
          opacity: [0, 0.85, 0.9, 0.85, 0],
        }}
        transition={{
          duration: 16,
          repeat: Infinity,
          repeatDelay: 18,
          ease: 'linear',
        }}
        className="inline-flex items-center gap-1.5 drop-shadow-[0_2px_10px_rgba(229,193,120,0.45)]"
      >
        {/* Faint gold stardust trail */}
        <span className="h-0.5 w-14 rounded-full bg-gradient-to-r from-transparent via-[#E5C178]/60 to-[#E5C178]" />
        {/* Sleek Santa Sleigh & Reindeer SVG */}
        <svg
          width="116"
          height="36"
          viewBox="0 0 116 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="text-[#FBF9F5]/90"
        >
          {/* Sleigh */}
          <path
            d="M8 24C8 24 10 30 18 30H34C39 30 42 26 42 26M12 24H36L39 17H28L25 20H14L12 24Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Santa */}
          <circle cx="22" cy="14" r="3" fill="currentColor" />
          <path d="M19 14L22 9L25 14" fill="#C5A059" />
          {/* Reins */}
          <path
            d="M39 20C50 21 62 19 72 17"
            stroke="#E5C178"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          {/* Reindeer 1 */}
          <path
            d="M72 20L76 15L80 15L82 12M76 15L75 23M80 15L82 23M73 14L71 11M81 12L83 9"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Reindeer 2 (lead) */}
          <path
            d="M93 18L97 13L101 13L103 10M97 13L96 21M101 13L103 21M94 12L92 9M102 10L104 7"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Rudolph's subtle warm nose */}
          <circle cx="105" cy="11" r="1.4" fill="#E5C178" />
        </svg>
      </motion.div>
    </div>
  );
}
