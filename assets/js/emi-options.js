(function () {
 "use strict";
 var initialized = new WeakSet(), instance = 0;
 function element(tag, text, className) { var el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; }
 function init(root) {
  if (initialized.has(root)) return;
  initialized.add(root);
  var body = root.querySelector('.wpemi-options-body'), api = window.wpemiOptionsConfig ? window.wpemiOptionsConfig.apiUrl : '', sequence = 0, timer, controller, selected, catalog, buttons = [], input, select, heading, tbody, status, note, currency, currencySymbol, amountLabel;
  var amountId = 'wpemi-options-amount-' + (++instance);
  function request(path, options) {
   return fetch(api + path, Object.assign({cache: 'no-store', credentials: 'omit'}, options || {})).then(function (response) { return response.json().then(function (data) { if (!response.ok) { var error = new Error(data.message || 'Unable to load EMI options.'); error.code = data.code; throw error; } return data; }); });
  }
  function money(value) { try { return new Intl.NumberFormat('en-BD', {style: 'currency', currency: currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 0}).format(value); } catch (e) { return currency + ' ' + Math.round(Number(value)).toLocaleString('en'); } }
  function message(text, error, fieldError) {
   status.textContent = text; status.classList.toggle('is-error', !!error);
   var invalid = fieldError === undefined ? !!error : !!fieldError;
   input.classList.toggle('is-invalid', invalid); input.setAttribute('aria-invalid', String(invalid));
   if (invalid) { input.setAttribute('aria-describedby', status.id); input.setAttribute('aria-errormessage', status.id); }
   else { input.removeAttribute('aria-describedby'); input.removeAttribute('aria-errormessage'); }
  }
  function rows(plans, calculated) {
   tbody.replaceChildren();
   plans.forEach(function (plan) {
    var row = element('tr'), months = element('th', String(plan.months)); months.scope = 'row';
    var rate = element('td', Number(plan.rate).toLocaleString('en', {maximumFractionDigits: 4}) + '%', 'wpemi-options-rate');
    var monthly = element('td', calculated ? money(plan.monthly) : '—', 'wpemi-options-monthly');
    var total = element('td', calculated ? money(plan.total) : '—', 'wpemi-options-total');
    if (calculated) monthly.title = 'Final installment: ' + money(plan.final);
    var gatewayRate = calculated ? plan.gateway_rate : catalog.settings.gateway_enabled ? catalog.settings.gateway_rate : 0;
    var gateway = element('td', Number(gatewayRate || 0).toLocaleString('en', {maximumFractionDigits: 4}) + '%', 'wpemi-options-gateway');
    if (calculated) { gateway.title = 'Gateway charge: ' + money(plan.gateway_charge); rate.title = 'Bank charge: ' + money(plan.charge); }
    row.append(months, monthly, rate, gateway, total); tbody.append(row);
   });
  }
  function cancel() { sequence++; clearTimeout(timer); if (controller) controller.abort(); }
  function calculate(immediate) {
   cancel(); var current = sequence;
   var bank = catalog.banks.find(function (bank) { return bank.id === selected; });
   rows(bank.plans, false); note.textContent = catalog.settings.disclaimer || '';
   var raw = input.value.trim(), amount = Number(raw);
   if (!raw) { message('', false); return; }
   if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000 || input.validity.badInput) { message('Enter an amount from 1 to 1,000,000,000.', true); return; }
   if (!Number.isInteger(amount)) { message('Enter a whole amount without decimals.', true); return; }
   var minimum = Math.max(Number(catalog.settings.minimum), Number(bank.minimum));
   if (amount < minimum) { message('Minimum EMI amount for this bank is ' + money(Math.ceil(minimum)) + '.', true); return; }
   message('', false);
   timer = setTimeout(function () {
    controller = new AbortController();
    request('calculate-plans', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({amount: raw, bank: selected}), signal: controller.signal}).then(function (result) {
     if (current !== sequence) return;
     currency = result.currency;
     try { currencySymbol = new Intl.NumberFormat('en-BD', {style: 'currency', currency: currency, currencyDisplay: 'narrowSymbol'}).formatToParts(0).find(function (part) { return part.type === 'currency'; }).value; } catch (e) { currencySymbol = currency; }
     amountLabel.textContent = 'Enter Amount (' + currencySymbol + ')'; heading.textContent = result.bank.name; rows(result.plans, true); note.textContent = result.disclaimer || '';
     message('', false);
    }).catch(function (error) {
     if (current !== sequence || error.name === 'AbortError') return;
     message(error.message, true, error.code === 'minimum' || error.code === 'amount');
     if (error.code === 'unavailable') { var reload = element('button', 'Reload banks', 'wpemi-options-retry'); reload.type = 'button'; reload.onclick = load; status.append(document.createTextNode(' '), reload); }
    });
   }, immediate ? 0 : 180);
  }
  function choose(id, immediate) {
   selected = id; select.value = id;
   var bank = catalog.banks.find(function (bank) { return bank.id === id; });
   heading.textContent = bank.name;
   buttons.forEach(function (button) { var active = button.dataset.bank === id; button.classList.toggle('is-selected', active); button.setAttribute('aria-pressed', String(active)); });
   calculate(immediate);
  }
  function render(data) {
   data.banks.sort(function (a, b) { return a.name.localeCompare(b.name); });
   catalog = data; body.replaceChildren(); buttons = []; input = null;
   if (!data.banks.length) { body.append(element('p', 'EMI options are currently unavailable.', 'wpemi-options-empty')); return; }
   currency = data.settings.currency;
   try { currencySymbol = new Intl.NumberFormat('en-BD', {style: 'currency', currency: currency, currencyDisplay: 'narrowSymbol'}).formatToParts(0).find(function (part) { return part.type === 'currency'; }).value; } catch (e) { currencySymbol = currency; }
   var layout = element('div', undefined, 'wpemi-options-layout'), banks = element('nav', undefined, 'wpemi-options-banks'), main = element('div', undefined, 'wpemi-options-main'); banks.setAttribute('aria-label', 'EMI banks');
   var mobile = element('div', undefined, 'wpemi-options-mobile-bank'), bankLabel = element('label', 'Select bank'); select = element('select'); select.id = amountId + '-bank'; bankLabel.htmlFor = select.id; mobile.append(bankLabel, select);
   var searchBar = element('div', undefined, 'wpemi-options-bank-search-bar'), search = element('input', undefined, 'wpemi-options-bank-search'), mobileSearch = element('input', undefined, 'wpemi-options-bank-search');
   [search, mobileSearch].forEach(function (field) { field.type = 'search'; field.placeholder = 'Search banks…'; field.setAttribute('aria-label', 'Search banks'); field.autocomplete = 'off'; });
   var emptyBanks = element('p', 'No banks found.', 'wpemi-options-bank-empty'), mobileEmpty = element('p', 'No banks found.', 'wpemi-options-bank-empty');
   emptyBanks.hidden = true; mobileEmpty.hidden = true; emptyBanks.setAttribute('role', 'status'); mobileEmpty.setAttribute('role', 'status');
   searchBar.append(search); banks.append(searchBar, emptyBanks); mobile.insertBefore(mobileSearch, bankLabel); mobile.append(mobileEmpty);
   function filterBanks(value) {
    search.value = value; mobileSearch.value = value;
    var query = value.trim().toLocaleLowerCase(), matches = data.banks.filter(function (bank) { return bank.name.toLocaleLowerCase().includes(query); });
    buttons.forEach(function (button) { button.hidden = !matches.some(function (bank) { return bank.id === button.dataset.bank; }); });
    select.replaceChildren();
    if (!matches.some(function (bank) { return bank.id === selected; })) { var placeholder = element('option', matches.length ? 'Select bank' : 'No banks found'); placeholder.value = ''; placeholder.disabled = true; select.append(placeholder); }
    matches.forEach(function (bank) { var option = element('option', bank.name); option.value = bank.id; select.append(option); });
    select.value = matches.some(function (bank) { return bank.id === selected; }) ? selected : '';
    select.disabled = !matches.length; emptyBanks.hidden = !!matches.length; mobileEmpty.hidden = !!matches.length;
   }
   search.oninput = function () { filterBanks(search.value); }; mobileSearch.oninput = function () { filterBanks(mobileSearch.value); };
   search.onkeydown = function (event) { if (event.key === 'ArrowDown') { var first = buttons.find(function (button) { return !button.hidden; }); if (first) { event.preventDefault(); first.focus(); } } };
   data.banks.forEach(function (bank) {
    var button = element('button', bank.name, 'wpemi-options-bank'); button.type = 'button'; button.dataset.bank = bank.id; button.onclick = function () { choose(bank.id, true); };
    banks.append(button); buttons.push(button);
    var option = element('option', bank.name); option.value = bank.id; select.append(option);
   });
   select.onchange = function () { choose(select.value, true); };
   banks.onkeydown = function (event) {
    var visibleButtons = buttons.filter(function (button) { return !button.hidden; }), index = visibleButtons.indexOf(event.target), next;
    if (index < 0) return;
    if (event.key === 'ArrowDown') next = (index + 1) % visibleButtons.length;
    else if (event.key === 'ArrowUp') next = (index + visibleButtons.length - 1) % visibleButtons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = visibleButtons.length - 1;
    if (next !== undefined) { event.preventDefault(); visibleButtons[next].focus(); choose(visibleButtons[next].dataset.bank, true); }
   };
   amountLabel = element('label', 'Enter Amount (' + currencySymbol + ')', 'wpemi-options-amount-label'); amountLabel.htmlFor = amountId;
   input = element('input'); input.id = amountId; input.type = 'number'; input.inputMode = 'numeric'; input.min = '1'; input.max = '1000000000'; input.step = '1'; input.autocomplete = 'off'; input.value = root.dataset.amount !== undefined && root.dataset.amount !== '' && Number.isFinite(Number(root.dataset.amount)) ? String(Math.round(Number(root.dataset.amount))) : ''; input.className = 'wpemi-options-amount';
   input.oninput = function () { root.dataset.amount = input.value; calculate(false); };
   heading = element('h3', '', 'wpemi-options-bank-title wpemi-options-sr-only');
   status = element('p', '', 'wpemi-options-status'); status.id = amountId + '-error'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true');
   var wrap = element('div', undefined, 'wpemi-options-table-wrap'), table = element('table', undefined, 'wpemi-options-table'), caption = element('caption', 'EMI plans for the selected bank', 'wpemi-options-sr-only'), thead = element('thead'), tr = element('tr');
   ['Months', 'Monthly EMI', 'Bank Charge', 'Gateway Charge', 'Total'].forEach(function (title) { var th = element('th', title); th.scope = 'col'; tr.append(th); }); thead.append(tr); tbody = element('tbody'); table.append(caption, thead, tbody); wrap.append(table);
   note = element('p', '', 'wpemi-options-disclaimer'); main.append(mobile, amountLabel, input, status, heading, wrap, note); layout.append(banks, main); body.append(layout);
   choose(data.banks.some(function (bank) { return bank.id === selected; }) ? selected : data.banks[0].id, true);
   root.dispatchEvent(new CustomEvent('wpemi:ready'));
  }
  function load() {
   cancel(); input = null; body.replaceChildren(element('p', 'Loading EMI options…', 'wpemi-options-empty'));
   request('catalog').then(render).catch(function (error) { body.replaceChildren(element('p', error.message, 'wpemi-options-empty')); var retry = element('button', 'Retry', 'wpemi-options-retry'); retry.type = 'button'; retry.onclick = load; body.append(retry); });
  }
  root.addEventListener('wpemi:default', function () { root.dataset.amount = ''; load(); });
  root.addEventListener('wpemi:refresh', load);
  root.addEventListener('wpemi:amount', function (event) {
   if (!event.detail) return;
   var value = event.detail.amount;
   root.dataset.amount = value === '' || value === null ? '' : Number.isFinite(Number(value)) ? String(Math.round(Number(value))) : '';
   if (input) { input.value = root.dataset.amount; calculate(true); }
  });
  load();
 }
 function initCards(root) {
  if (initialized.has(root)) return;
  initialized.add(root);
  var body = root.querySelector('.wpemi-options-cards-body');
  function load() {
   body.replaceChildren(element('p', 'Loading EMI plans…'));
   fetch(window.wpemiOptionsConfig.apiUrl + 'catalog', {cache: 'no-store', credentials: 'omit'}).then(function (response) {
    if (!response.ok) throw new Error('Unable to load bank EMI plans.');
    return response.json();
   }).then(function (data) {
    body.replaceChildren();
    if (!data.banks.length) { body.append(element('p', 'EMI plans are currently unavailable.')); return; }
    var grid = element('div', undefined, 'wpemi-options-card-grid');
    data.banks.sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (bank) {
     var card = element('article', undefined, 'wpemi-options-card'), title = element('h3', bank.name), table = element('table'), thead = element('thead'), head = element('tr'), tbody = element('tbody');
     ['Tenure', 'Bank Charge'].forEach(function (text) { var th = element('th', text); th.scope = 'col'; head.append(th); }); thead.append(head);
     bank.plans.forEach(function (plan) { var row = element('tr'), months = element('th', plan.months + ' months'); months.scope = 'row'; row.append(months, element('td', Number(plan.rate).toLocaleString('en', {maximumFractionDigits: 4}) + '%')); tbody.append(row); });
     table.append(thead, tbody); card.append(title, table); grid.append(card);
    });
    body.append(grid);
   }).catch(function (error) {
    body.replaceChildren(element('p', error.message));
    var retry = element('button', 'Retry', 'button'); retry.type = 'button'; retry.onclick = load; body.append(retry);
   });
  }
  root.addEventListener('wpemi:refresh', load);
  load();
 }
 var variationPrices = new WeakMap();
 function productAmount() {
  var product = window.wpemiOptionsConfig && window.wpemiOptionsConfig.product;
  if (!product) return '';
  if (!product.variable) return product.amount === null ? '' : product.amount;
  var forms = document.querySelectorAll('form.variations_form');
  for (var i = 0; i < forms.length; i++) {
   var form = forms[i];
   if (String(form.dataset.product_id) !== String(product.id)) continue;
   var field = form.querySelector('input[name="variation_id"]'), id = field ? Number(field.value) : 0;
   if (!id) continue;
   var current = variationPrices.get(form);
   if (current && Number(current.variation_id) === id && Number.isFinite(Number(current.display_price))) return current.display_price;
   var variations = window.jQuery ? window.jQuery(form).data('product_variations') : null;
   if (Array.isArray(variations)) {
    var variation = variations.find(function (item) { return Number(item.variation_id) === id; });
    if (variation && Number.isFinite(Number(variation.display_price))) return variation.display_price;
   }
  }
  return '';
 }
 function trackVariations() {
  if (!window.jQuery) return;
  window.jQuery(document).on('found_variation.wpemi', 'form.variations_form', function (event, variation) {
   variationPrices.set(this, variation);
   if (modal && modal.open) modalRoot.dispatchEvent(new CustomEvent('wpemi:amount', {detail: {amount: productAmount()}}));
  }).on('reset_data.wpemi hide_variation.wpemi', 'form.variations_form', function () {
   variationPrices.delete(this);
   if (modal && modal.open) modalRoot.dispatchEvent(new CustomEvent('wpemi:amount', {detail: {amount: ''}}));
  });
 }
 var modal, modalRoot, opener, oldOverflow, fallbackBackdrop;
 var triggerSelector = '[id="wp-emi-options-modal"],.wp-emi-options-modal';
 function decorateTriggers(container) {
  var items = [];
  if (container.matches && container.matches(triggerSelector)) items.push(container);
  container.querySelectorAll(triggerSelector).forEach(function (item) { items.push(item); });
  items.forEach(function (trigger) {
   trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-controls', 'wpemi-options-dialog');
   if (!trigger.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded', 'false');
   if (!trigger.matches('button,a[href],input,select,textarea')) { if (!trigger.hasAttribute('role')) trigger.setAttribute('role', 'button'); if (!trigger.hasAttribute('tabindex')) trigger.tabIndex = 0; }
  });
 }
 function finishClose() {
  if (oldOverflow !== undefined) { document.body.style.overflow = oldOverflow; oldOverflow = undefined; }
  if (fallbackBackdrop) fallbackBackdrop.hidden = true;
  if (opener) { opener.setAttribute('aria-expanded', 'false'); if (opener.isConnected && opener.focus) opener.focus({preventScroll: true}); opener = null; }
 }
 function closeModal() {
  if (!modal || !modal.open) return;
  if (typeof modal.close === 'function') modal.close();
  else modal.removeAttribute('open');
  finishClose();
 }
 function createModal() {
  modal = element('dialog', undefined, 'wpemi-options-dialog'); modal.id = 'wpemi-options-dialog'; modal.setAttribute('aria-labelledby', 'wpemi-options-dialog-title');
  var header = element('div', undefined, 'wpemi-options-dialog-header'), title = element('h2', 'EMI Options'), close = element('button', '×', 'wpemi-options-dialog-close');
  title.id = 'wpemi-options-dialog-title'; close.type = 'button'; close.onclick = closeModal; close.setAttribute('aria-label', 'Close EMI options'); header.append(title, close);
  modalRoot = element('section', undefined, 'wpemi-options'); modalRoot.setAttribute('aria-label', 'EMI options'); modalRoot.dataset.amount = ''; modalRoot.append(element('div', 'Loading EMI options…', 'wpemi-options-body'));
  modal.append(header, modalRoot); document.body.append(modal);
  modal.addEventListener('cancel', function (event) { event.preventDefault(); closeModal(); });
  modal.addEventListener('close', function () { if (!modal.open) finishClose(); });
  modal.addEventListener('click', function (event) { var r = modal.getBoundingClientRect(); if (event.target === modal && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) closeModal(); });
  modalRoot.addEventListener('wpemi:ready', function () { if (modal.open) { var field = modalRoot.querySelector('.wpemi-options-amount'); if (field) field.focus({preventScroll: true}); } });
 }
 function openModal(options, trigger) {
  options = options || {};
  if (!modal) createModal();
  var alreadyOpen = modal.open, first = !initialized.has(modalRoot);
  if (!alreadyOpen) opener = trigger || document.activeElement;
  else if (trigger) opener = trigger;
  var amount = productAmount();
  modalRoot.dataset.amount = amount === '' ? '' : String(Math.round(Number(amount)));
  if (!alreadyOpen) {
   oldOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
   if (typeof modal.showModal === 'function') modal.showModal();
   else { modal.setAttribute('open', ''); modal.classList.add('is-fallback'); if (!fallbackBackdrop) { fallbackBackdrop = element('div', undefined, 'wpemi-options-dialog-backdrop'); fallbackBackdrop.onclick = closeModal; document.body.append(fallbackBackdrop); } fallbackBackdrop.hidden = false; }
  }
  if (opener) opener.setAttribute('aria-expanded', 'true');
  if (first) init(modalRoot);
  else modalRoot.dispatchEvent(new CustomEvent('wpemi:refresh'));
 }
 document.addEventListener('click', function (event) {
  var trigger = event.target instanceof Element ? event.target.closest(triggerSelector) : null;
  if (!trigger || trigger.matches('[disabled],[aria-disabled="true"]')) return;
  event.preventDefault(); decorateTriggers(trigger);
  openModal({}, trigger);
 });
 document.addEventListener('keydown', function (event) {
  if (modal && modal.open) {
   if (event.key === 'Escape') { event.preventDefault(); closeModal(); return; }
   if (event.key === 'Tab') {
    var focusable = Array.from(modal.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')).filter(function (el) { return !el.disabled && el.getClientRects().length > 0; });
    if (focusable.length) { var first = focusable[0], last = focusable[focusable.length - 1]; if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) { event.preventDefault(); first.focus(); } }
   }
   return;
  }
  var trigger = event.target instanceof Element ? event.target.closest(triggerSelector) : null;
  if (trigger && !trigger.matches('button,a[href],input,select,textarea') && (event.key === 'Enter' || event.key === ' ') && !trigger.matches('[disabled],[aria-disabled="true"]')) { event.preventDefault(); openModal({}, trigger); }
 });

 window.WPEMIOptions = {init: function (container) {
  var target = container || document;
  if (target.matches && target.matches('.wpemi-options')) init(target);
  target.querySelectorAll('.wpemi-options').forEach(init);
  if (target.matches && target.matches('.wpemi-options-cards')) initCards(target);
  target.querySelectorAll('.wpemi-options-cards').forEach(initCards);
  decorateTriggers(target);
 }, open: openModal, close: closeModal};
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { trackVariations(); window.WPEMIOptions.init(); }); else { trackVariations(); window.WPEMIOptions.init(); }
}());
