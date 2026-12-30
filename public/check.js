const out = document.getElementById('out');
const log = (s) => { out.textContent += s + '\n'; };

(async () => {
  try {
    const res = await fetch('/', { cache: 'no-store' });
    log('GET / -> ' + res.status + ' ' + res.headers.get('content-type'));
    log('CSP header: ' + (res.headers.get('content-security-policy') || '(none)'));

    const html = await res.text();
    const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    log('Scripts in index.html: ' + (scripts.join(', ') || '(none!)'));

    for (const src of scripts) {
      const r = await fetch(src, { cache: 'no-store' });
      const body = await r.text();
      log(src + ' -> ' + r.status + ' ' + r.headers.get('content-type') + ', ' + body.length + ' chars');
      log('  starts with: ' + body.slice(0, 50).replace(/\n/g, ' '));
      log('  contains a supabase.co URL: ' + /https:\/\/[a-z0-9]+\.supabase\.co/.test(body));
      log('  contains an sb_publishable_ key: ' + body.includes('sb_publishable_'));
      log('  contains the debug helper: ' + body.includes('securitypolicyviolation'));
    }
  } catch (e) {
    log('Check failed: ' + e);
  }
})();