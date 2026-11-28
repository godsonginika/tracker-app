// @ts-nocheck
let trackerPwaStarted = false;

export function startPwaFeatures() {
  if (trackerPwaStarted) return;
  trackerPwaStarted = true;
  var status = document.getElementById("pwaStatus");
  var deferredInstall = null;
  var waitingWorker = null;
  var refreshing = false;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isStandalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
  if (navigator.standalone) isStandalone = true;
  window.trackerInstallAvailable = false;
  window.trackerShowIOSInstallHint = !!(isIOS && !isStandalone);

  function renderStatus(message, actionLabel, action) {
    if (!status) return;
    status.innerHTML = "";
    if (!message) { status.hidden = true; return; }
    var text = document.createElement("span");
    text.textContent = message;
    status.appendChild(text);
    if (actionLabel && action) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = actionLabel;
      button.addEventListener("click", action);
      status.appendChild(button);
    }
    status.hidden = false;
  }
  function updateStatus() {
    if (!navigator.onLine) {
      renderStatus("You’re offline. Tracker keeps your saved information on this device.");
    } else if (waitingWorker) {
      renderStatus("A Tracker update is ready to install.", "Update now", function () {
        if (waitingWorker) {
          waitingWorker.postMessage({type:"SKIP_WAITING"});
          renderStatus("Updating Tracker…");
        }
      });
    } else {
      renderStatus("");
    }
  }
  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);
  updateStatus();

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredInstall = event;
    window.trackerInstallAvailable = !isStandalone;
    var button = document.getElementById("installAppBtn");
    if (button) button.hidden = !window.trackerInstallAvailable;
  });
  document.addEventListener("click", async function (event) {
    var button = event.target && event.target.closest ? event.target.closest("#installAppBtn") : null;
    if (!button || !deferredInstall) return;
    var promptEvent = deferredInstall;
    deferredInstall = null;
    button.disabled = true;
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch (e) {}
    // A prompt event is single-use, whether accepted or dismissed.
    window.trackerInstallAvailable = false;
    button.hidden = true;
    button.disabled = false;
  });
  window.addEventListener("appinstalled", function () {
    isStandalone = true;
    deferredInstall = null;
    window.trackerInstallAvailable = false;
    window.trackerShowIOSInstallHint = false;
    var button = document.getElementById("installAppBtn");
    var hint = document.getElementById("iosInstallHint");
    if (button) button.hidden = true;
    if (hint) hint.hidden = true;
    renderStatus("Tracker has been installed on this device.");
  });

  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
  // The app mounts after the page "load" event has usually fired, so register immediately in that case.
  function registerWorker() {
    navigator.serviceWorker.register("./sw.js").then(function (registration) {
      function checkWaiting() {
        if (registration.waiting && navigator.serviceWorker.controller) {
          waitingWorker = registration.waiting;
          updateStatus();
        }
      }
      checkWaiting();
      registration.addEventListener("updatefound", function () {
        var installing = registration.installing;
        if (!installing) return;
        installing.addEventListener("statechange", function () {
          if (installing.state === "installed") checkWaiting();
        });
      });
      if (registration.update) registration.update().catch(function () {});
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    }).catch(function () {});
  }
  if (document.readyState === "complete") registerWorker();
  else window.addEventListener("load", registerWorker);
}
