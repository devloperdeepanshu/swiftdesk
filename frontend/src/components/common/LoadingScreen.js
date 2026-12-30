import React from 'react';
import { useLocation } from 'react-router-dom';
import BrandLoader from './BrandLoader';

function LoadingScreen({ label = 'Loading SwiftDesk' }) {
  const { pathname } = useLocation();
  const isLight = /^\/(app|m|track)(\/|$)/.test(pathname);
  const text = label.replace(/\.+$/, '');

  return (
    <div className={`${isLight ? 'sd-light sd-auth' : 'bg-navy-950'} min-h-screen flex items-center justify-center p-6`}>
      <BrandLoader label={text} dark={!isLight} />
    </div>
  );
}

export default LoadingScreen;
