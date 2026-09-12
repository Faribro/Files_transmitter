'use client'

import React from 'react'

interface RocketOrbitAnimationProps {
  size?: 'xs' | 'sm' | 'md' | 'lg'
  speed?: 'normal' | 'fast' | 'turbo'
  isActive?: boolean
  className?: string
}

export default function RocketOrbitAnimation({
  size = 'sm',
  speed = 'normal',
  isActive = true,
  className = '',
}: RocketOrbitAnimationProps) {
  // Dimensions & scale mapping (increased size as requested by user)
  const sizeMap = {
    xs: { width: 48, height: 48, planetR: 14, rocketScale: 0.32, orbitRadius: 20 },
    sm: { width: 64, height: 64, planetR: 19, rocketScale: 0.42, orbitRadius: 26 },
    md: { width: 110, height: 110, planetR: 34, rocketScale: 0.65, orbitRadius: 44 },
    lg: { width: 200, height: 200, planetR: 58, rocketScale: 1.0, orbitRadius: 78 },
  }

  const durationMap = {
    normal: '3s',
    fast: '1.8s',
    turbo: '0.8s',
  }

  const currentSize = sizeMap[size] || sizeMap.sm
  const duration = durationMap[speed] || '3s'

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: currentSize.width, height: currentSize.height }}
      title={isActive ? 'Quantum Pipeline Active' : 'Pipeline Idle'}
    >
      <style jsx>{`
        @keyframes rocketOrbit {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
        @keyframes planetPulse {
          0%, 100% {
            filter: drop-shadow(0 0 6px rgba(56, 189, 248, 0.45));
          }
          50% {
            filter: drop-shadow(0 0 14px rgba(14, 165, 233, 0.75));
          }
        }
        .orbit-container {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          animation: ${isActive ? `rocketOrbit ${duration} linear infinite` : 'none'};
        }
      `}</style>

      {/* BACKGROUND ORBIT PATH RING */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-60"
        viewBox="0 0 100 100"
      >
        <circle
          cx="50"
          cy="50"
          r="38"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="3 3"
          className="text-sky-400"
        />
      </svg>

      {/* PLANET / MOON SVG (svg2) - Luminous White Moon with Soft Craters */}
      <div
        className="relative z-10 flex items-center justify-center"
        style={{
          width: currentSize.planetR * 2,
          height: currentSize.planetR * 2,
          animation: isActive ? 'planetPulse 2.5s ease-in-out infinite' : 'none',
        }}
      >
        <svg
          viewBox="0 0 200 200"
          className="w-full h-full drop-shadow-md"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Main Moon Sphere - Pure Luminous White with Cyan Glow Outline */}
          <circle cx="99.6" cy="101.7" r="71.5" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="3.5" />
          
          {/* Moon Craters - Silver / Soft Gray */}
          <ellipse cx="66.5" cy="79.7" rx="8.1" ry="8.8" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
          <ellipse cx="141" cy="111.1" rx="5.8" ry="5.2" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
          <ellipse cx="113.6" cy="79.7" rx="6.1" ry="5.6" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="102.7" cy="127.9" r="5.8" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="81.1" cy="105.9" r="4" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="69.9" cy="143.1" r="7.2" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
          
          {/* Atmosphere Highlight */}
          <circle cx="99.6" cy="101.7" r="69" fill="none" stroke="rgba(56, 189, 248, 0.4)" strokeWidth="3" />
        </svg>
      </div>

      {/* ORBITING ROCKET SVG (svg1) */}
      <div className="orbit-container pointer-events-none">
        <div
          style={{
            position: 'absolute',
            top: 0,
            transform: 'translateY(-20%) rotate(90deg)',
          }}
        >
          <svg
            viewBox="0 0 200 200"
            style={{
              width: currentSize.width * currentSize.rocketScale,
              height: currentSize.height * currentSize.rocketScale,
            }}
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-lg"
          >
            <defs>
              <linearGradient id="rocketBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EF4444" />
                <stop offset="100%" stopColor="#DC2626" />
              </linearGradient>
              <linearGradient id="rocketFlame" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
              </linearGradient>
            </defs>

            <g id="rocketGroup">
              {/* Main Rocket Body */}
              <path
                fill="url(#rocketBodyGrad)"
                stroke="#1E293B"
                strokeWidth="3"
                strokeMiterlimit="10"
                d="M131.8,105.6L131.8,105.6c2.4-6.2,4-12.5,4.2-18.1h-6c-2.3-1.1-8.7-5.7-11.2-6.1c-3.2-0.5-15.4,3.1-16.3,6.1
                c0,0.1-0.1,0.3-0.1,0.4c-0.8-0.1-1.5-0.2-2.3-0.4c-5.6-1.5-10.5-6.2-16.2-5.2c-3.4,0.6-6.1,3.2-9.1,4.7c-0.3,0.2-0.7,0.3-1.1,0.5
                c-2,0.7-4.4,0.8-6.2,0h-1c-1-5.7-1.5-11.6-1.4-17.8C65.7,42.9,80.7,8.5,100.6,6c11.7-0.5,30.3,16.4,35.5,63.7
                C137.6,83.4,136,95.3,131.8,105.6z"
              />

              {/* Porthole Window */}
              <circle cx="100.5" cy="51.3" r="14.6" fill="#0EA5E9" stroke="#38BDF8" strokeWidth="2.5" />
              <circle cx="100.5" cy="51.3" r="10.5" fill="#38BDF8" />
              <circle cx="98.5" cy="49" r="3.5" fill="#FFFFFF" opacity="0.85" />

              {/* Wings / Booster Fins */}
              <path
                fill="#64748B"
                stroke="#1E293B"
                strokeWidth="2.5"
                strokeMiterlimit="10"
                d="M140.7,159.2c-7.3-8.3-14.6-33.7-16-38.7c-6.5,9.7-15.1,16.1-24,16.1h0c-0.4,0-0.8,0.1-1.2,0.1
                c-0.7,0-1.4-0.1-2.1-0.2c-4.6-0.8-8.5-3.2-12-6.1c-0.2-0.2-0.5-0.4-0.7-0.6c0.2,0.2,0.4,0.4,0.6,0.6c-2.8-2.5-4.9-5.8-7.9-9.6
                c0,0,0,0,0,0c0-0.5-0.6-1.1-0.9-1.7l0,0c0.1,0.2,0.1,0.4,0.2,0.6c0,0,0,0,0,0.1c-0.6,2.1-8.4,30.5-16.2,39.4
                c-8.1,9.2-6.2-12.7-6.2-12.7c1.7-2.7,10.1-41,17.4-36.9c0.2,0.1,0.4,0.2,0.5,0.4c-2.8-6.3-3.9-11.3-5.3-19.2c-0.2-1-0.4-2.2-0.5-3.2
                h1c1.7,1,4.1,1,6.2,0.2c0.4-0.1,0.7-0.2,1.1-0.4c3.1-1.7,5.7-4.3,9.1-5c5.7-1.1,10.6,4,16.2,5.5c0.8,0.2,1.5,0.4,2.3,0.4
                c0-0.1,0.1-0.3,0.1-0.4c1-3.2,13.1-7.2,16.3-6.7c2.5,0.4,8.9,5.3,11.2,6.3c-1,0,1.1,1,0,0h6c-0.2,6-1.7,12.8-4.3,19.4l0.1,0.1
                c-0.6,1.6-1.3,3.2-1.9,4.7c7.5-7.6,15.4,32,17.1,34.8C147,146.5,148.8,168.4,140.7,159.2z"
              />

              {/* Engine Exhaust Pipe */}
              <path
                fill="#334155"
                stroke="#0F172A"
                strokeWidth="2"
                strokeMiterlimit="10"
                d="M100.5,161.4L100.5,161.4c1.5,0,2.8-1.3,2.7-2.8l-0.8-44.3c0-1.5-1.3-2.8-2.8-2.7h0c-1.5,0-2.8,1.3-2.7,2.8
                l0.8,44.3C97.7,160.2,99,161.4,100.5,161.4z"
              />

              {/* Rocket Thruster Glow / Exhaust Plume */}
              {isActive && (
                <path
                  d="M95,161 Q100,185 105,161 Z"
                  fill="url(#rocketFlame)"
                  className="animate-pulse"
                />
              )}
            </g>
          </svg>
        </div>
      </div>
    </div>
  )
}
