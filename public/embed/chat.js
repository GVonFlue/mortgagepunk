/*!
 * Ask Mortgage Punk — the assistant from mortgagepunk.com, for another site.
 *
 * Paste ONE line before </body> on the other site (Webflow: Site settings ->
 * Custom code -> Footer code):
 *
 *   <script src="https://mortgagepunk.com/embed/chat.js" data-site="mortgagepunklive" defer></script>
 *
 * It adds the red chat button in the bottom-right corner. Tapping it opens
 * the assistant in a frame served by mortgagepunk.com, so it is the same
 * assistant, rules and lead path as on mortgagepunk.com. Nothing is stored in
 * the visitor's browser. Which sites may show it: src/lib/embed.ts.
 */
(function () {
  if (window.__mpChat) return;
  window.__mpChat = true;

  var me = document.currentScript;
  var origin;
  try { origin = new URL(me && me.src ? me.src : "https://mortgagepunk.com/embed/chat.js").origin; }
  catch (e) { origin = "https://mortgagepunk.com"; }
  var site = (me && me.getAttribute("data-site")) || "mortgagepunklive";
  var src = origin + "/embed/chat?site=" + encodeURIComponent(site);

  var css =
    ".mpc-fab{position:fixed;right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:2147483000;" +
    "display:grid;place-items:center;width:58px;height:58px;padding:0;background:#CF0A22;color:#fff;border:2px solid #17110E;border-radius:14px;" +
    "cursor:pointer;transform:rotate(-2deg);box-shadow:3px 4px 0 rgba(23,17,14,.34),0 12px 26px -12px rgba(0,0,0,.6);transition:transform .18s cubic-bezier(.16,1,.3,1),background .18s ease}" +
    ".mpc-fab:hover{background:#B00A1D;transform:rotate(-2deg) translateY(-2px)}" +
    ".mpc-fab:focus-visible{outline:3px solid #17110E;outline-offset:3px}" +
    ".mpc-fab svg{width:52%;height:52%;stroke:currentColor;fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}" +
    ".mpc-frame{position:fixed;right:calc(14px + env(safe-area-inset-right,0px));bottom:calc(90px + env(safe-area-inset-bottom,0px));z-index:2147483001;" +
    "width:min(94vw,460px);height:min(74vh,640px);border:0;background:transparent;filter:drop-shadow(0 18px 34px rgba(0,0,0,.45));display:none}" +
    ".mpc-open .mpc-frame{display:block}" +
    "@media(max-width:760px){.mpc-frame{left:0;right:0;top:0;bottom:0;width:100%;height:100%;filter:none}" +
    ".mpc-open .mpc-fab{display:none}}";

  var ICON_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.5-5.3A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 11.5h7M8.5 15h4"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function start() {
    var style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);

    var root = document.createElement("div");
    root.className = "mpc-root";
    var fab = document.createElement("button");
    fab.type = "button";
    fab.className = "mpc-fab";
    fab.innerHTML = ICON_CHAT;
    fab.setAttribute("aria-label", "Ask Mortgage Punk a question");
    fab.setAttribute("aria-expanded", "false");
    root.appendChild(fab);
    document.body.appendChild(root);

    var frame = null;
    function setOpen(open) {
      if (open && !frame) {
        // Made on first tap, so visitors who never open it load nothing.
        frame = document.createElement("iframe");
        frame.className = "mpc-frame";
        frame.src = src;
        frame.title = "Ask Mortgage Punk";
        frame.allow = "clipboard-write";
        root.appendChild(frame);
      }
      root.classList.toggle("mpc-open", open);
      fab.innerHTML = open ? ICON_X : ICON_CHAT;
      fab.setAttribute("aria-label", open ? "Close the conversation" : "Ask Mortgage Punk a question");
      fab.setAttribute("aria-expanded", String(open));
    }
    fab.addEventListener("click", function () { setOpen(!root.classList.contains("mpc-open")); });
    window.addEventListener("message", function (e) {
      if (e.origin === origin && e.data && e.data.type === "mp-chat:close") setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && root.classList.contains("mpc-open")) setOpen(false);
    });
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
