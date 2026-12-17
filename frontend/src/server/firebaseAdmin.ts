import "server-only";

import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDataConnect } from "firebase-admin/data-connect";
import { getStorage } from "firebase-admin/storage";
import { connectorConfig } from "@dataconnect/admin-generated";

// On Firebase App Hosting the Admin SDK authenticates with the backend's
// service account. Locally it uses Application Default Credentials
// (`gcloud auth application-default login`).
function adminApp() {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp({
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  });
}

export function adminAuth() {
  return getAuth(adminApp());
}

export function adminDataConnect() {
  return getDataConnect(connectorConfig, adminApp());
}

/** The private documents bucket. Client rules deny all direct access. */
export function adminBucket() {
  const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!bucketName) {
    throw new Error("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET is not configured.");
  }
  return getStorage(adminApp()).bucket(bucketName);
}
