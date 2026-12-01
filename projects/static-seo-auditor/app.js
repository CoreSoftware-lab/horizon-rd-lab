console.log("Static SEO Auditor prototype loaded");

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

const reportEl = document.getElementById('report');

function runAudit(html) {
  const checks = [];
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const title = doc.querySelector('title');
  checks.push({ name: 'Title tag', pass: !!title && title.textContent.trim().length > 0, detail: title ? title.textContent.trim() : 'missing' });

  const metaDesc = doc.querySelector('meta[name="description"]');
  checks.push({ name: 'Meta description', pass: !!metaDesc && metaDesc.content.trim().length > 0, detail: metaDesc ? metaDesc.content.trim() : 'missing' });

  const h1 = doc.querySelector('h1');
  checks.push({ name: 'H1 heading', pass: !!h1 && h1.textContent.trim().length > 0, detail: h1 ? h1.textContent.trim() : 'missing' });

  const images = doc.querySelectorAll('img');
  let altMissing = 0;
  images.forEach(img => { if (!img.getAttribute('alt')) altMissing++; });
  checks.push({ name: 'Image alt attributes', pass: altMissing === 0, detail: images.length + ' images, ' + altMissing + ' missing alt' });

  let score = 100;
  checks.forEach(c => { if (!c.pass) score -= 25; });
  if (score < 0) score = 0;

  reportEl.innerHTML = '';
  const h2 = document.createElement('h2');
  h2.textContent = 'SEO Score: ' + score + '/100';
  reportEl.appendChild(h2);

  const ul = document.createElement('ul');
  checks.forEach(function (c) {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.className = c.pass ? 'pass' : 'fail';
    span.textContent = c.pass ? '✓' : '✗';
    li.appendChild(span);
    li.appendChild(document.createTextNode(' ' + c.name));
    if (c.detail) {
      li.appendChild(document.createTextNode(' — ' + c.detail));
    }
    ul.appendChild(li);
  });
  reportEl.appendChild(ul);
}

async function loadFromUrl(url) {
  if (!isUrlAllowed(url)) {
    reportEl.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = 'URL not allowed. Only whitelisted origins may be fetched.';
    reportEl.appendChild(p);
    return;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const html = await res.text();
    runAudit(html);
  } catch (e) {
    reportEl.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = 'Fetch failed: ' + e.message;
    reportEl.appendChild(p);
  }
}
