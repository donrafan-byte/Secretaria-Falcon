import React from 'react';

interface DroneIconProps {
  className?: string;
}

export const DroneIcon: React.FC<DroneIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Four rotor rings */}
    <circle cx="5.5" cy="5.5" r="2.7" />
    <circle cx="18.5" cy="5.5" r="2.7" />
    <circle cx="5.5" cy="18.5" r="2.7" />
    <circle cx="18.5" cy="18.5" r="2.7" />
    {/* Diagonal arms */}
    <path d="M7.5 7.5 10 10" />
    <path d="M16.5 7.5 14 10" />
    <path d="M7.5 16.5 10 14" />
    <path d="M16.5 16.5 14 14" />
    {/* Central UAV fuselage & camera lens */}
    <rect x="9.5" y="9.5" width="5" height="5" rx="1.2" />
    <circle cx="12" cy="12" r="0.8" fill="currentColor" />
  </svg>
);
