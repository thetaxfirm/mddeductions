(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.MDCampaign = api;
    api.current(root);
    document.addEventListener('click', function (event) {
      var link = event.target.closest && event.target.closest('a[href]');
      if (link) link.href = api.bookingLink(link.href, api.current(root));
    });
    function updateLinks() {
      document.querySelectorAll('a[href*="calendly.com"]').forEach(function (link) {
        link.href = api.bookingLink(link.href, api.current(root));
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updateLinks);
    else updateLinks();
  }
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  var key = 'md-campaign-v1', lifetime = 30 * 60 * 1000;
  function validate(value) {
    if (!value || typeof value !== 'object' || value.utm_source !== 'linkedin' ||
        ['organic_social', 'paid_social'].indexOf(value.utm_medium) < 0 ||
        ['md_deductions_20261208_21d', 'md_deductions_20261208_14d'].indexOf(value.utm_campaign) < 0 ||
        typeof value.utm_content !== 'string' || !/^(md0[1-8]|md_paid0[12])$/.test(value.utm_content)) return null;
    return { utm_source: value.utm_source, utm_medium: value.utm_medium,
      utm_campaign: value.utm_campaign, utm_content: value.utm_content };
  }
  function resolve(search, storage, now, disabled) {
    var params = new URLSearchParams(search);
    function clear() { try { if (storage) storage.removeItem(key); } catch (_) {} }
    if (disabled || params.get('measurement') === 'off') { clear(); return null; }
    if (Array.from(params.keys()).some(function (name) { return name.indexOf('utm_') === 0; })) {
      var current = validate(Object.fromEntries(params)); clear();
      if (current) { try { if (storage) storage.setItem(key, JSON.stringify({ value: current, expires: now + lifetime })); } catch (_) {} }
      return current;
    }
    try {
      var saved = JSON.parse(storage && storage.getItem(key) || 'null');
      if (saved && typeof saved.expires === 'number' && saved.expires > now && saved.expires <= now + lifetime) {
        var valid = validate(saved.value); if (valid) return valid;
      }
    } catch (_) {}
    clear(); return null;
  }
  function current(win) {
    var storage; try { storage = win.sessionStorage; } catch (_) {}
    return resolve(win.location.search, storage, Date.now(),
      win.navigator.doNotTrack === '1' || win.navigator.globalPrivacyControl === true);
  }
  function bookingLink(href, campaign) {
    try {
      var url = new URL(href);
      if (url.origin !== 'https://calendly.com' || url.pathname !== '/chriscraig702/medical-device-tax-strategy') return href;
      Array.from(url.searchParams.keys()).forEach(function (name) {
        if (name.indexOf('utm_') === 0) url.searchParams.delete(name);
      });
      var valid = validate(campaign);
      if (valid) Object.keys(valid).forEach(function (name) { url.searchParams.set(name, valid[name]); });
      return url.href;
    } catch (_) { return href; }
  }
  return { validate: validate, resolve: resolve, current: current, bookingLink: bookingLink };
});
