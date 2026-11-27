export function AppNotices() {
  return (
    <div id="notices" aria-label="Application notices">
      <div id="pwaStatus" className="pwa-status" role="status" aria-live="polite" hidden/>
      <div id="persistenceNotice" className="persistence-notice" role="alert" aria-live="assertive" hidden/>
      <div id="vaultNotice" className="vault-notice" role="status" aria-live="polite" hidden/>
      <div id="runtimeNotice" className="runtime-notice" role="alert" aria-live="assertive" hidden/>
    </div>
  );
}
