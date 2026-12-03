
  installShadowRootLocalization();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
  observe();
  setTimeout(run, 250);
  setTimeout(run, 1000);
  setTimeout(run, 3000);
