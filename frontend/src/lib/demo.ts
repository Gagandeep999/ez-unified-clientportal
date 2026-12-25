"use client";

import { useEffect, useState } from "react";
import { getFirebaseAuth } from "./firebase";

/**
 * True for the shared marketing demo login (custom claim `demo`). Only hides
 * controls; the server is what actually blocks changes.
 */
export function useIsDemoAccount() {
  const [isDemo, setIsDemo] = useState(false);
  useEffect(() => {
    const user = getFirebaseAuth().currentUser;
    if (!user) return;
    let active = true;
    user
      .getIdTokenResult()
      .then((result) => {
        if (active) setIsDemo(result.claims.demo === true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return isDemo;
}
