// Finds an "allow or deny?" prompt: an approving button with a refusing button
// nearby. Matching words rather than class names survives most redesigns.
(function (root) {
  const ALLOW = /^(allow( once| always| for this chat)?|always allow|approve|accept|confirm|yes, (allow|proceed|continue))$/i;
  const DENY = /^(deny|decline|reject|don[’']?t allow|no, .*)$/i;

  const label = (button) => (button.textContent || "").replace(/\s+/g, " ").trim().replace(/\s*[⌘⌃⇧↵⏎].*$/, "");

  function ancestors(node) {
    const list = [];
    for (let i = 0; node && i < 5; i++, node = node.parentElement) list.push(node);
    return list;
  }

  function hasApprovalPrompt(buttons) {
    const refusing = buttons.filter((b) => DENY.test(label(b))).map(ancestors);
    return buttons.some((button) => {
      if (!ALLOW.test(label(button))) return false;
      return ancestors(button).some((box) =>
        !/cookie/i.test(box.textContent || "") && refusing.some((list) => list.includes(box)));
    });
  }

  root.hasApprovalPrompt = hasApprovalPrompt;
  if (typeof module !== "undefined") module.exports = { hasApprovalPrompt };
})(globalThis);
