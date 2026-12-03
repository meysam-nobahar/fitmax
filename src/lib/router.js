import { useEffect, useState } from 'react';

export function getHash() {
  return window.location.hash.replace(/^#/, '') || '/';
}

export function navigate(to) {
  window.location.hash = to;
}

export function useRoute() {
  const [path, setPath] = useState(getHash());
  useEffect(() => {
    const onChange = () => setPath(getHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const clean = path.startsWith('/') ? path : `/${path}`;
  const parts = clean.split('/').filter(Boolean);
  return { path: clean, parts };
}
