const shapes = {
  home:'<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2"/>',
  review:'<path d="M3 12a9 9 0 1 1 2.5 6.2M3 12V5m0 7h7"/><path d="M12 7v5l3 2"/>',
  play:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 8 6 4-6 4z"/>',
  questions:'<path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
  book:'<path d="M12 6c-2-2-5.2-3-9-2v15c3.8-1 7 0 9 2 2-2 5.2-3 9-2V4c-3.8-1-7 0-9 2Zm0 0v15"/>',
  chart:'<path d="M4 4v16h16M8 16v-4m5 4V7m5 9V9"/>',
  upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  left:'<path d="m14 6-6 6 6 6"/>',
  right:'<path d="m10 6 6 6-6 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  edit:'<path d="m14 6 4 4M5 19l4-.8 10-10a2.8 2.8 0 1 0-4-4l-10 10z"/>',
  search:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4.5 4.5"/>',
  external:'<path d="M13 4h7v7m0-7-9 9m7 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};

export const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+shapes[key]+'</svg>';
export const esc = value => String(value ?? '').replace(/[&<>"']/g, key=>({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[key]);
export const pageHeading = (title,description,action='') => `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${action}</div>`;
export const empty = (symbol,title,description,action='') => `<div class="empty"><span class="symbol">${icon(symbol)}</span><div><strong>${esc(title)}</strong><p>${esc(description)}</p></div>${action}</div>`;
