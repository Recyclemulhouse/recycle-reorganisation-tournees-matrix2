'use client'
import React, { useState, useEffect } from 'react';
import { useRouter } from "next/navigation";
import RecycleLogo from './ui/recycle-logo';


export default function Home() {
  const router = useRouter();
  const [fade, setFade] = useState(false);

  useEffect(() => {
    // Redirige si en mode "standalone"
    if (typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches) {
      router.replace("/collecteur");
    }
    // Déclenche l'animation de fondu dès le montage du composant
    setFade(true);
  }, [router]);

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      width: '100vw',
      backgroundColor: '#fff'
    }}>
      <div style={{
        opacity: fade ? 1 : 0,
        transition: 'opacity 1.5s ease-in-out'
      }}>
        <RecycleLogo />
      </div>
    </div>
  );
}
