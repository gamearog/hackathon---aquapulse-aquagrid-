import React from 'react';
import { useLocation } from 'react-router-dom';
import './pageTransition.css';

export const PageTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="ap-page-transition">
      {children}
    </div>
  );
};
