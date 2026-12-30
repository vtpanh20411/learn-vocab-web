const enabled =
  import.meta.env.DEV || new URLSearchParams(location.search).has('debug');

if (enabled) {
  const show = (text: string) => {
    const pre = document.createElement('pre');
    pre.style.cssText = 'color:#b00020;white-space:pre-wrap;padding:8px';
    pre.textContent = text;
    document.body.prepend(pre);
  };
  window.addEventListener('error', (e) => show(`Error: ${e.message}`));
  window.addEventListener('unhandledrejection', (e) =>
    show(`Promise error: ${String(e.reason)}`),
  );
  document.addEventListener('securitypolicyviolation', (e) =>
    show(`Blocked by CSP: ${e.violatedDirective} -> ${e.blockedURI}`),
  );
}