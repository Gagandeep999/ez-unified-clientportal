"use client";

import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { getMyProfile, type GetMyProfileData } from "@dataconnect/generated";
import { useEffect, useState } from "react";
import { getFirebaseAuth, getFirebaseDataConnect } from "@/lib/firebase";

type Profile = GetMyProfileData["userProfiles"][number];

export type PortalSession =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "unverified"; user: User }
  | { status: "no-access"; user: User }
  | { status: "error"; user: User | null }
  | { status: "ready"; user: User; profile: Profile };

/** Staff are signed out after this long without using the portal. */
const STAFF_IDLE_LIMIT_MS = 60 * 60 * 1000;

/** Signed-in Firebase user plus their active portal profile. */
export function usePortalSession(): PortalSession {
  const [session, setSession] = useState<PortalSession>({ status: "loading" });

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void Promise.resolve().then(() => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(
        getFirebaseAuth(),
        (user) => {
          if (!user) {
            setSession({ status: "signed-out" });
          } else if (!user.emailVerified) {
            setSession({ status: "unverified", user });
          } else {
            setSession({ status: "loading" });
            getMyProfile(getFirebaseDataConnect())
              .then(({ data }) => {
                if (!active) return;
                const profile = data.userProfiles.find((p) => p.id === user.uid);
                setSession(
                  profile && profile.isActive
                    ? { status: "ready", user, profile }
                    : { status: "no-access", user },
                );
              })
              .catch(() => {
                if (active) setSession({ status: "error", user });
              });
          }
        },
        () => setSession({ status: "error", user: null }),
      );
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  // Staff sessions reach credentials, SINs and every client: sign them out
  // after a period without activity (clients keep the normal Firebase session).
  const isStaff =
    session.status === "ready" &&
    (session.profile.platformRole === "PLATFORM_ADMIN" || session.profile.platformRole === "MANAGER");
  useEffect(() => {
    if (!isStaff) return;
    let lastActivity = Date.now();
    const touch = () => {
      lastActivity = Date.now();
    };
    const events = ["pointerdown", "keydown", "scroll", "visibilitychange"] as const;
    for (const name of events) window.addEventListener(name, touch, { passive: true });
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity > STAFF_IDLE_LIMIT_MS) {
        void signOut(getFirebaseAuth());
      }
    }, 60_000);
    return () => {
      for (const name of events) window.removeEventListener(name, touch);
      window.clearInterval(timer);
    };
  }, [isStaff]);

  return session;
}
