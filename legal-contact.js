// Public contact for /terms and /privacy (corrections, takedowns, permission
// and deletion requests). Change this one string if the address moves to a
// politidex.fyi mailbox. The pages also paint the address in the HTML so it
// still works with JavaScript off; scripts/test-legal-pages.mjs fails if they
// drift from this value.
window.PDX_LEGAL_EMAIL = "hello@politidex.fyi";

(function (email) {
  function paint() {
    var nodes = document.querySelectorAll("[data-pdx-legal-email]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.tagName === "A") {
        el.setAttribute("href", "mailto:" + email);
        if (!el.hasAttribute("data-pdx-keep-label")) el.textContent = email;
      } else {
        el.textContent = email;
      }
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paint);
  else paint();
})(window.PDX_LEGAL_EMAIL);
