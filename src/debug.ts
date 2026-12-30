if (import.meta.env.DEV) {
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
}