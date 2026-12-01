(function () {
  const urlInput = document.getElementById('url-input');
  const htmlInput = document.getElementById('html-input');
  const auditBtn = document.getElementById('audit-btn');
  const results = document.getElementById('results');
  const scoreEl = document.getElementById('score');
  const checksEl = document.getElementById('checks');

  const URL_SAFELIST = [
    'https://example.com',
    'https://github.com',
    'https://cloudflare.com',
    'https://github.io',
    'https://horizon-inc.example.com'
  ];

  function isUrlAllowed(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      return URL_SAFELIST.some(base => parsed.origin === base || parsed.hostname.endsWith('.' + base.replace('https://', '').replace('http://', '')));
    } catch (e) {
      return false;
    }
  }

  auditBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    const html = htmlInput.value.trim();
    let pageHtml = '';

    if (html) {
      pageHtml = html;
    } else if (url) {
      if (!isUrlAllowed(url)) {
        alert('URL not allowed. Only whitelisted origins may be fetched.');
        return;
      }
      try {
        const res = await fetch(url);
        pageHtml = await res.text();
      } catch (err) {
        alert('Could not fetch URL. Try pasting HTML instead.');
        return;
      }
    } else {
      alert('Please enter a URL or paste HTML.');
      return;
    }

    const doc = new DOMParser().parseFromString(pageHtml, 'text/html');
    const checks = [];
    let score = 100;

    // Title
    const title = doc.querySelector('title');
    if (title && title.textContent.trim().length > 0) {
      checks.push({ name: 'Title tag present', pass: true });
    } else {
      checks.push({ name: 'Title tag present', pass: false });
      score -= 20;
    }

    // Meta description
    const desc = doc.querySelector('meta[name="description"]');
    if (desc && desc.content.trim().length > 0) {
      checks.push({ name: 'Meta description present', pass: true });
    } else {
      checks.push({ name: 'Meta description present', pass: false });
      score -= 15;
    }

    // H1
    const h1 = doc.querySelector('h1');
    if (h1) {
      checks.push({ name: 'H1 heading present', pass: true });
    } else {
      checks.push({ name: 'H1 heading present', pass: false });
      score -= 15;
    }

    // Image alt text
    const imgs = doc.querySelectorAll('img');
    const missingAlt = Array.from(imgs).filter(img => !img.alt);
    if (missingAlt.length === 0) {
      checks.push({ name: 'All images have alt text', pass: true });
    } else {
      checks.push({ name: 'All images have alt text', pass: false, detail: `${missingAlt.length} missing` });
      score -= 20;
    }

    // Links
    const links = doc.querySelectorAll('a[href]');
    const broken = Array.from(links).filter(a => a.href.startsWith('#') || a.href === '');
    if (broken.length === 0) {
      checks.push({ name: 'No empty or anchor-only links', pass: true });
    } else {
      checks.push({ name: 'No empty or anchor-only links', pass: false, detail: `${broken.length} found` });
      score -= 10;
    }

    // Viewport
    const viewport = doc.querySelector('meta[name="viewport"]');
    if (viewport) {
      checks.push({ name: 'Viewport meta tag present', pass: true });
    } else {
      checks.push({ name: 'Viewport meta tag present', pass: false });
      score -= 10;
    }

    if (score < 0) score = 0;

    scoreEl.textContent = `${score}/100`;
    checksEl.innerHTML = '';
    checks.forEach(function (c) {
      const div = document.createElement('div');
      div.className = 'check';
      const span = document.createElement('span');
      span.className = c.pass ? 'pass' : 'fail';
      span.textContent = c.pass ? '✓' : '✗';
      div.appendChild(span);
      div.appendChild(document.createTextNode(c.name));
      if (c.detail) {
        div.appendChild(document.createTextNode(' — ' + c.detail));
      }
      checksEl.appendChild(div);
    });

    results.classList.remove('hidden');
    results.scrollIntoView({ behavior: 'smooth' });
  });
})();