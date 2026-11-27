let started = false;

/** Display unexpected application failures without sending any diagnostics off-device. */
export function startRuntimeDiagnostics(): void {
  if (started || typeof window === "undefined") return;
  started = true;

  let visible = false;
  const show = (): void => {
    if (visible) return;
    const slot = document.getElementById("runtimeNotice");
    if (!slot) return;
    visible = true;
    slot.replaceChildren();
    const message = document.createElement("span");
    message.textContent = "Tracker encountered an unexpected problem. Some actions may not have completed. Check your saved data before continuing.";
    const reload = document.createElement("button");
    reload.type = "button";
    reload.textContent = "Reload Tracker";
    reload.addEventListener("click", () => window.location.reload());
    slot.append(message, reload);
    slot.hidden = false;
  };

  window.addEventListener("error", () => show());
  window.addEventListener("unhandledrejection", () => show());
  window.addEventListener("tracker:vault-warning", () => {
    const vault = document.getElementById("vaultNotice");
    if (!vault) return;
    vault.textContent = "Tracker could not update its extra local safety snapshot. Your main records remain in browser storage; export a backup from Settings as an additional precaution.";
    vault.hidden = false;
  });
}
