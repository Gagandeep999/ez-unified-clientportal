import Image from "next/image";
import styles from "./BrandLogo.module.css";

/** The EzPath Consulting logo used in headers and on the sign-in pages. */
export function BrandLogo({ size = 40 }: { size?: number }) {
  return (
    <Image
      className={styles.logo}
      src="/ezpath-logo.png"
      alt=""
      width={size}
      height={size}
      priority
    />
  );
}
