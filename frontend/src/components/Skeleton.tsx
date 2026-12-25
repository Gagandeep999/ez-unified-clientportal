import styles from "./portal.module.css";

/**
 * Grey placeholder blocks shown while a screen loads, so the layout appears
 * at once instead of a "Loading…" line followed by a jump.
 */
export function Skeleton({ label = "Loading…", cards = 2 }: { label?: string; cards?: number }) {
  return (
    <div role="status" aria-live="polite">
      <span className={styles.srOnly}>{label}</span>
      {Array.from({ length: cards }, (_, index) => (
        <div key={index} className={`${styles.card} ${styles.skeletonCard}`} aria-hidden="true">
          <span className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
          <span className={styles.skeletonLine} />
          <span className={`${styles.skeletonLine} ${styles.skeletonShort}`} />
        </div>
      ))}
    </div>
  );
}
