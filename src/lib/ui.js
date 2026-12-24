// The page around everything. Styles are in public/meet.css, so a page is only its words.
import { esc, js } from './util.js';

const FAVICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0A0A0A"/><path fill="#FAFAF9" d="M14 22h24v20H14zM41 29l10-6v18l-10-6z"/></svg>')}`;
// the name in the corner: COMPANY from the install's settings, set once per request by the host
let company = '';
export const brand = name => { company = String(name || '').trim(); };

export const page = ({ title, body, cls = '', data, script, status = 200 }) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="robots" content="noindex"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="Join the call in your browser. Nothing to install.">
<link rel="icon" href="${FAVICON}"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"><link rel="stylesheet" href="/meet.css"></head>
<body class="${cls}">${body}${data ? `<script>window.DATA=${js(data)}</script>` : ''}${script ? `<script type="module" src="/${script}"></script>` : ''}</body></html>`,
{ status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'same-origin', 'x-content-type-options': 'nosniff', 'permissions-policy': 'camera=(self), microphone=(self), display-capture=(self)' } });

export const top = (right = '') => `<header class="top"><a class="brand" href="/">${company ? `<span>${esc(company)}</span>` : ''}<span class="micro">Meet</span></a>${right}</header>`;
export const plain = ({ title, text, link, status = 200 }) => page({ title, status, cls: 'solo', body: `${top()}<main class="center"><h1>${esc(title)}</h1><p>${esc(text)}</p>${link ? `<a class="btn" href="${esc(link.url)}">${esc(link.label)}</a>` : ''}</main>` });
