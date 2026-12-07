(function () {
  "use strict";
  if (!window.wp || !wp.element || !wp.components) { return; }
  var h = wp.element.createElement, Fragment = wp.element.Fragment,
    useState = wp.element.useState, useEffect = wp.element.useEffect;
  var C = wp.components, Button = C.Button, TextControl = C.TextControl,
    TextareaControl = C.TextareaControl, SelectControl = C.SelectControl,
    CheckboxControl = C.CheckboxControl, ToggleControl = C.ToggleControl,
    Panel = C.Panel, PanelBody = C.PanelBody, Modal = C.Modal,
    Spinner = C.Spinner, SearchControl = C.SearchControl,
    ComboboxControl = C.ComboboxControl;
  function post(action, data) {
    return fetch(wpemiAdmin.ajaxUrl, {
      method: "POST", credentials: "same-origin",
      body: new URLSearchParams({action: action, nonce: wpemiAdmin.nonce, data: JSON.stringify(data || {})})
    }).then(function (response) { return response.json(); }).then(function (json) {
      if (!json.success) { throw new Error(json.data && json.data.message ? json.data.message : "Something went wrong."); }
      return json.data;
    });
  }
  function SectionNotice(props) {
    var ref = wp.element.useRef(null);
    useEffect(function () { if (ref.current) { ref.current.scrollIntoView({behavior: "smooth", block: "nearest"}); } }, [props.message, props.status]);
    return h("div", {ref: ref, className: "wpemi-section-notice"}, h(C.Notice, {status: props.status || "success", isDismissible: false}, props.message));
  }
  function Header(props) {
    return h("div", {className: "wpemi-header"},
      h("div", {className: "wpemi-heading"}, props.back ? h(Button, {className: "wpemi-back", variant: "secondary", onClick: props.back, "aria-label": "Back"}, "‹") : null,
        h("div", null, h("h1", null, props.title), h("p", null, props.description))),
      h("div", {className: "wpemi-header-actions"}, props.actions));
  }
  function SearchableSelect(props) {
    return h(ComboboxControl, {
      label: props.label, value: props.value || "", options: props.options || [],
      onChange: function (value) { if (value) { props.onChange(value); } },
      allowReset: false, disabled: !!props.disabled, __next40pxDefaultSize: true
    });
  }
  function ImportJSON(props) {
    var textPair = useState(""), jsonText = textPair[0], setJSONText = textPair[1], exportPair = useState(false), exporting = exportPair[0], setExporting = exportPair[1], sourceRef = wp.element.useRef(0), fileRef = wp.element.useRef(null);
    var filePair = useState(null), file = filePair[0], setFile = filePair[1], docPair = useState(null), documentData = docPair[0], setDocument = docPair[1], previewPair = useState(null), preview = previewPair[0], setPreview = previewPair[1], busyPair = useState(false), busy = busyPair[0], setBusy = busyPair[1], errorPair = useState(""), error = errorPair[0], setError = errorPair[1], messagePair = useState(""), message = messagePair[0], setMessage = messagePair[1];
    useEffect(function () {
      props.onNotice(error ? {status: "error", message: error} : message ? {status: "success", message: message} : preview ? {status: "info", message: "Ready: " + preview.added + " banks to add; " + preview.skipped + " existing banks to skip."} : null);
    }, [error, message, preview, props.onNotice]);
    var example = {version: 1, banks: [{name: "Example Bank", minimum: 0, active: true, plans: [{months: 3, rate: 3, active: true}, {months: 6, rate: 4.5, active: false}]}]};
    function validate() {
      if (!file && !jsonText.trim()) { return; }
      setBusy(true); setError(""); setMessage(""); setPreview(null); setDocument(null);
      var sourceVersion = sourceRef.current;
      if ((file ? file.size : new Blob([jsonText]).size) > 500000) { setError("Choose a JSON file no larger than 500 KB."); setBusy(false); return; }
      (file ? file.text() : Promise.resolve(jsonText)).then(function (text) {
        var doc;
        try { doc = JSON.parse(text.replace(/^\uFEFF/, "")); } catch (e) { throw new Error("Invalid JSON. Check the file syntax: " + e.message); }
        return post("wpemi_validate_import", doc).then(function (result) { if (sourceVersion === sourceRef.current) { setPreview(result); setDocument(doc); } });
      }).catch(function (e) { setError(e.message); }).finally(function () { setBusy(false); });
    }
    function importData() {
      setBusy(true); setError(""); setMessage("");
      post("wpemi_import", documentData).then(function (saved) {
        props.onImported(saved.data);
        setMessage("Import complete: " + saved.result.added + " added, " + saved.result.skipped + " skipped.");
        setPreview(null); setDocument(null);
      }).catch(function (e) { setError(e.message); }).finally(function () { setBusy(false); });
    }
    function exportData() {
      setExporting(true); setError(""); setMessage("");
      post("wpemi_export").then(function (data) {
        var blob = new Blob([JSON.stringify(data, null, 2) + "\n"], {type: "application/json"}), url = URL.createObjectURL(blob), link = window.document.createElement("a");
        link.href = url; link.download = "wp-emi-options-current-data.json"; link.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        setMessage("Current banks and settings exported. Settings in this file are for reference; bank import keeps your current Settings.");
      }).catch(function (e) { setError(e.message); }).finally(function () { setExporting(false); });
    }
    function downloadExample() {
      var blob = new Blob([JSON.stringify(example, null, 2) + "\n"], {type: "application/json"}), url = URL.createObjectURL(blob), link = window.document.createElement("a");
      link.href = url; link.download = "wp-emi-example.json"; link.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }
    return h("div", {className: "wpemi-json-import"},
      h("div", {className: "wpemi-json-actions"}, h(Button, {variant: "secondary", disabled: busy || exporting, isBusy: exporting, onClick: exportData}, "Export Current Data (JSON)")),
      h("p", null, "Upload a JSON file to add banks and their EMI plans. Existing bank names are skipped, including their saved plans. Settings stay unchanged. The entire file is checked before any bank is added."),
      h("label", {className: "components-base-control__label", htmlFor: "wpemi-json-file"}, "JSON file"),
      h("input", {ref: fileRef, id: "wpemi-json-file", type: "file", accept: ".json,application/json", disabled: busy, onChange: function (event) { sourceRef.current++; setFile(event.target.files[0] || null); setJSONText(""); setPreview(null); setDocument(null); setError(""); setMessage(""); }}),
      h(TextareaControl, {label: "Paste JSON data", rows: 10, value: jsonText, disabled: busy, help: "Upload a file or paste JSON here, then validate before importing.", onChange: function (value) { sourceRef.current++; setJSONText(value); setFile(null); if (fileRef.current) fileRef.current.value = ""; setPreview(null); setDocument(null); setError(""); setMessage(""); }}),
      h("div", {className: "wpemi-json-actions"}, h(Button, {variant: "secondary", disabled: busy || (!file && !jsonText.trim()), isBusy: busy, onClick: validate}, "Validate JSON"), preview ? h(Button, {variant: "primary", disabled: busy || !documentData, onClick: importData}, "Import data") : null),
      preview ? h("div", {className: "wpemi-json-preview"},
        h("details", null, h("summary", null, "Preview bank list"), h("ul", null, preview.rows.map(function (row, i) { return h("li", {key: i}, row.name + (row.status === "add" ? " — Add" : " — Skip existing")); })))) : null,
      h("h3", null, "JSON file format"),
      h("p", null, "Save a UTF-8 .json file using this structure. Replace Example Bank and its plans with your own data; add more bank objects inside banks."),
      h("pre", {className: "wpemi-json-example"}, JSON.stringify(example, null, 2)),
      h(Button, {variant: "secondary", onClick: downloadExample}, "Download example JSON"),
      h("ul", {className: "wpemi-json-rules"},
        h("li", null, "Version must be 1. Banks must contain 1–200 uniquely named banks. Maximum file size: 500 KB; maximum saved banks: 200."),
        h("li", null, "Name and a non-empty plans array are required for each bank. minimum is an optional number from 0 to 1,000,000,000; default 0 uses the global minimum."),
        h("li", null, "Each plan needs months (a whole number from 1 to 120) and rate (a one-time charge from 0 to 100%, without the % sign). A tenure can appear only once per bank."),
        h("li", null, "Bank and plan active values are optional: true means enabled, false means disabled. The default is true. Use real JSON numbers and booleans, without quotes."),
        h("li", null, "Use only the fields shown above. Do not include bank IDs. Exports include Settings for reference; importing never applies those Settings. Importing the same file again skips saved names; it never updates or deletes existing banks.")));
  }
  function Settings(props) {
    var pair = useState(function () {
      var form = Object.assign({}, props.data.settings);
      if (!form.country) {
        var country = wpemiAdmin.countries.find(function (c) { return c.currency === form.currency; });
        form.country = form.currency === "BDT" ? "BD" : country ? country.iso2 : "";
      }
      return form;
    }), form = pair[0], setForm = pair[1], basePair = useState(props.data.settings), base = basePair[0], setBase = basePair[1], savingPair = useState(false), saving = savingPair[0], setSaving = savingPair[1], errorPair = useState(""), error = errorPair[0], setError = errorPair[1];
    function patch(key, value) { setForm(Object.assign({}, form, {[key]: value})); }
    function save() {
      setSaving(true); setError("");
      props.save({operation: "settings", settings: form, base: base}).then(function (saved) { setForm(Object.assign({}, saved.settings)); setBase(Object.assign({}, saved.settings)); props.toast("Settings saved."); }).catch(function (e) { setError(e.message); }).finally(function () { setSaving(false); });
    }
    return h(Fragment, null,
      h(Header, {back: props.back, title: "Settings", description: "Configure global defaults for WP EMI Options."}),
      error ? h(SectionNotice, {status: "error", message: error}) : props.notice ? h(SectionNotice, props.notice) : null,
      h(Panel, {className: "wpemi-settings-panel"},
        h(PanelBody, {title: "General defaults", initialOpen: true},
          h(SearchableSelect, {label: "Country", value: form.country,
            options: [{label: "Select country", value: ""}].concat(wpemiAdmin.countries.map(function (c) { return {label: c.name, value: c.iso2}; })),
            onChange: function (value) { var country = wpemiAdmin.countries.find(function (c) { return c.iso2 === value; }); setForm(Object.assign({}, form, {country: value, currency: country ? country.currency : ""})); }}),
          h(TextControl, {label: "Currency code", value: form.currency || "", disabled: true})),
        h(PanelBody, {title: "EMI defaults", initialOpen: true},
          h(TextControl, {label: "Minimum EMI amount", type: "number", min: "0", max: "1000000000", step: "0.01", value: String(form.minimum || 0), onChange: function (v) { patch("minimum", v); }}),
          h(ToggleControl, {label: "Enable gateway charge", help: "Bank charge is added to the purchase amount first. The total is then divided by (1 − gateway percentage / 100).", checked: !!form.gateway_enabled, onChange: function (v) { patch("gateway_enabled", v); }}),
          h(TextControl, {label: "Gateway charge (%)", type: "number", min: "0", max: "99.9999", step: "0.0001", disabled: !form.gateway_enabled, value: String(form.gateway_rate || 0), onChange: function (v) { patch("gateway_rate", v); }}),
          h(TextareaControl, {label: "Disclaimer", value: form.disclaimer || "", onChange: function (v) { patch("disclaimer", v); }})),
        h(PanelBody, {title: "Data management", initialOpen: true},
          h(ToggleControl, {label: "Delete data on uninstall", help: "Permanently delete all banks, EMI plans and settings when this plugin is deleted. Disabled by default. Deactivation keeps your data.", checked: !!form.delete_on_uninstall, onChange: function (v) { patch("delete_on_uninstall", v); }}))),
      h("div", {className: "wpemi-settings-actions"}, h(Button, {variant: "primary", isBusy: saving, disabled: saving, onClick: save}, saving ? "Saving…" : "Save Settings")));
  }
  function BankForm(props) {
    var pair = useState(function () { return JSON.parse(JSON.stringify(props.bank || {id: "bank-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: "", minimum: 0, active: true, plans: []})); }), form = pair[0], setForm = pair[1], savingPair = useState(false), saving = savingPair[0], setSaving = savingPair[1], errorPair = useState(""), error = errorPair[0], setError = errorPair[1], dirtyPair = useState(false), dirty = dirtyPair[0], setDirty = dirtyPair[1];
    function patch(key, value) { setDirty(true); setForm(Object.assign({}, form, {[key]: value})); }
    useEffect(function () { function warn(e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } } window.addEventListener("beforeunload", warn); return function () { window.removeEventListener("beforeunload", warn); }; }, [dirty]);
    function save() {
      setSaving(true); setError("");
      props.save({operation: "bank", bank: form, base: props.bank || null}).then(function () { setDirty(false); props.toast("Bank saved."); props.back(); }).catch(function (e) { setError(e.message); }).finally(function () { setSaving(false); });
    }
    return h(Fragment, null,
      h(Header, {back: saving ? null : props.back, title: props.bank ? "Edit Bank" : "Add Bank", description: "Manage bank details, eligibility and EMI plans."}),
      error ? h(SectionNotice, {status: "error", message: error}) : props.notice ? h(SectionNotice, props.notice) : null,
      h("div", {className: "wpemi-edit-layout"},
        h("div", {className: "wpemi-edit-main"},
          h(Panel, null, h(PanelBody, {title: "Bank details", initialOpen: true},
            h("div", {className: "wpemi-form-grid"},
              h(TextControl, {label: "Bank name", value: form.name, onChange: function (v) { patch("name", v); }}),
              h(TextControl, {label: "Minimum amount", type: "number", min: "0", max: "1000000000", step: "0.01", help: "The larger of the bank and global minimum applies.", value: String(form.minimum), onChange: function (v) { patch("minimum", v); }})))),
          h(Panel, null, h(PanelBody, {title: "EMI plans", initialOpen: true},
            h("p", {className: "description"}, "Each tenure is unique. Charge is applied once to the purchase amount, not annually."),
            form.plans.map(function (plan, i) {
              function change(key, value) { var plans = form.plans.slice(); plans[i] = Object.assign({}, plan, {[key]: value}); patch("plans", plans); }
              return h("div", {className: "wpemi-plan-grid", key: i},
                h(TextControl, {label: "Months", type: "number", min: "1", max: "120", step: "1", value: String(plan.months), onChange: function (v) { change("months", v); }}),
                h(TextControl, {label: "Charge (%)", type: "number", min: "0", max: "100", step: "0.0001", value: String(plan.rate), onChange: function (v) { change("rate", v); }}),
                h("div", {className: "wpemi-plan-control"}, h(ToggleControl, {label: "Active", checked: !!plan.active, onChange: function (v) { change("active", v); }})),
                h("div", {className: "wpemi-plan-control"}, h(Button, {variant: "tertiary", isDestructive: true, onClick: function () { patch("plans", form.plans.filter(function (_, j) { return j !== i; })); }}, "Remove")));
            }),
            h("div", {className: "wpemi-plan-actions"}, h(Button, {variant: "secondary", onClick: function () { patch("plans", form.plans.concat([{months: "", rate: 0, active: true}])); }}, "Add Plan"))))),
        h("aside", null, h(Panel, null, h(PanelBody, {title: "Publishing", initialOpen: true},
          h(SelectControl, {label: "Status", value: form.active ? "active" : "inactive", options: [{label: "Active", value: "active"}, {label: "Inactive", value: "inactive"}], onChange: function (v) { patch("active", v === "active"); }}),
          h("div", {className: "wpemi-publish-actions"}, h(Button, {variant: "primary", isBusy: saving, disabled: saving || !form.name, onClick: save}, saving ? "Saving…" : "Save")))))));
  }
  function Banks(props) {
    var searchPair = useState(""), search = searchPair[0], setSearch = searchPair[1], statusPair = useState(""), status = statusPair[0], setStatus = statusPair[1], selectedPair = useState([]), selected = selectedPair[0], setSelected = selectedPair[1], bulkPair = useState(""), bulk = bulkPair[0], setBulk = bulkPair[1], confirmPair = useState(null), confirm = confirmPair[0], setConfirm = confirmPair[1], busyPair = useState(false), busy = busyPair[0], setBusy = busyPair[1];
    var active = props.data.banks.filter(function (b) { return b.active; }).length;
    var filtered = props.data.banks.filter(function (b) { return (!status || (status === "active") === b.active) && b.name.toLowerCase().includes(search.toLowerCase()); });
    var allSelected = filtered.length > 0 && filtered.every(function (bank) { return selected.includes(bank.id); });
    var someSelected = filtered.some(function (bank) { return selected.includes(bank.id); });
    function mutate(ids, action) {
      var banks = props.data.banks.filter(function (b) { return ids.includes(b.id); });
      setBusy(true);
      props.save({operation: "bulk", action: action, banks: banks}).then(function () { setSelected([]); setConfirm(null); props.toast("Changes saved."); }).catch(function (e) { props.toast(e.message, "error"); }).finally(function () { setBusy(false); });
    }
    return h(Fragment, null,
      h(Header, {title: "WP EMI Options", description: "Manage reusable bank data and EMI plans.", actions: [
        h(Button, {key: "settings", variant: "secondary", onClick: props.settings}, "Settings"),
        h(Button, {key: "add", variant: "primary", onClick: function () { props.edit(null); }}, "Add New")]}),
      props.notice && !confirm ? h(SectionNotice, props.notice) : null,
      h(Panel, null, h(PanelBody, {title: "Banks", initialOpen: true},
        h("div", {className: "wpemi-list-toolbar"},
          h("div", {className: "wpemi-filter-buttons"}, [["", "All", props.data.banks.length], ["active", "Active", active], ["inactive", "Inactive", props.data.banks.length - active]].map(function (f) { return h(Button, {key: f[0] || "all", variant: status === f[0] ? "primary" : "secondary", onClick: function () { setStatus(f[0]); setSelected([]); }}, f[1] + " (" + f[2] + ")"); })),
          h(SearchControl, {value: search, onChange: function (value) { setSearch(value); setSelected([]); }, placeholder: "Search…"})),
        h("div", {className: "wpemi-bulk-toolbar"},
          h(CheckboxControl, {className: "wpemi-select-all", label: "Select all", checked: allSelected, indeterminate: someSelected && !allSelected, disabled: busy || !filtered.length, onChange: function (value) { setSelected(value ? filtered.map(function (bank) { return bank.id; }) : []); }}),
          h(SelectControl, {label: "Bulk action", hideLabelFromVision: true, value: bulk, options: [{label: "Bulk actions", value: ""}, {label: "Activate", value: "activate"}, {label: "Deactivate", value: "deactivate"}, {label: "Delete", value: "delete"}], onChange: setBulk}),
          h(Button, {variant: "secondary", disabled: busy || !bulk || !selected.length, onClick: function () { if (bulk === "delete") { setConfirm({ids: selected}); } else { mutate(selected, bulk); } }}, "Apply"),
          selected.length ? h("span", {className: "description"}, selected.length + " selected") : null),
        !filtered.length ? h("div", {className: "wpemi-empty"}, h("h2", null, search || status ? "No matching items" : "Nothing here yet"), h("p", null, search || status ? "Try changing your search or filter." : "Add your first item to get started."), !search && !status ? h(Button, {variant: "primary", onClick: function () { props.edit(null); }}, "Add New") : null) :
          h("div", {className: "wpemi-list"}, filtered.map(function (bank) {
            return h("div", {className: "wpemi-row", key: bank.id},
              h(CheckboxControl, {checked: selected.includes(bank.id), disabled: busy, onChange: function (v) { setSelected(v ? selected.concat([bank.id]) : selected.filter(function (id) { return id !== bank.id; })); }, "aria-label": "Select " + bank.name}),
              h("div", {className: "wpemi-row-main"}, h(Button, {variant: "link", className: "wpemi-row-title", onClick: function () { props.edit(bank); }}, bank.name), h("div", {className: "description"}, bank.plans.map(function (plan) { return plan.months + "m / " + plan.rate + "%" + (plan.active ? "" : " (inactive)"); }).join(", ") || "No plans")),
              h("span", {className: "wpemi-status is-" + (bank.active ? "active" : "inactive")}, bank.active ? "active" : "inactive"),
              h("span", null, props.data.settings.currency + " " + Math.max(Number(bank.minimum), Number(props.data.settings.minimum))),
              h("div", {className: "wpemi-row-actions"}, h(Button, {variant: "secondary", onClick: function () { props.edit(bank); }}, "Edit"), h(Button, {variant: "tertiary", isDestructive: true, disabled: busy, onClick: function () { setConfirm({ids: [bank.id], title: bank.name}); }}, "Delete")));
          })))),
      confirm ? h(Modal, {title: confirm.ids.length > 1 ? "Delete items" : "Delete item", className: "wpemi-confirm-modal", overlayClassName: "wpemi-confirm-overlay", onRequestClose: function () { if (!busy) { setConfirm(null); } }},
        h("div", {className: "wpemi-confirm-body"}, props.notice && props.notice.status === "error" ? h(SectionNotice, props.notice) : null, h("p", {className: "wpemi-confirm-question"}, confirm.title ? 'Delete "' + confirm.title + '"?' : "Delete the selected banks?"), h("p", {className: "wpemi-confirm-help"}, "This permanently deletes the banks and their EMI plans. This action cannot be undone.")),
        h("div", {className: "wpemi-confirm-footer"}, h(Button, {variant: "tertiary", disabled: busy, onClick: function () { setConfirm(null); }}, "Cancel"), h(Button, {variant: "primary", isDestructive: true, isBusy: busy, disabled: busy, onClick: function () { mutate(confirm.ids, "delete"); }}, busy ? "Deleting…" : "Delete"))) : null);
  }
  function CopyCode(props) {
    var pair = useState(""), state = pair[0], setState = pair[1], ref = wp.element.useRef(null);
    function fallback() {
      var field = document.createElement("textarea"); field.value = props.text; field.style.position = "fixed"; field.style.opacity = "0"; document.body.append(field); field.select();
      var success = false; try { success = document.execCommand("copy"); } catch (e) {}
      field.remove(); if (!success) throw new Error("Select and copy the code manually.");
    }
    function copy() {
      Promise.resolve().then(function () { return navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(props.text).catch(fallback) : fallback(); }).then(function () { setState("Copied"); }).catch(function () { setState("Select and copy manually"); if (ref.current) { ref.current.focus(); ref.current.select(); } });
    }
    return h("div", {className: "wpemi-copy-code"}, h("input", {ref: ref, type: "text", readOnly: true, value: props.text, "aria-label": props.text.charAt(0) === "[" ? "Shortcode" : "Modal trigger code", onFocus: function (event) { event.target.select(); }}), h(Button, {variant: "secondary", onClick: copy}, state === "Copied" ? "Copied" : "Copy"), h("span", {className: state && state !== "Copied" ? "description" : "screen-reader-text", role: "status"}, state));
  }
  function Integration(props) {
    return h(Fragment, null,
      h(Header, {title: "Integration", description: "Copy a shortcode or modal trigger to use it on your website.", back: props.back}),
      h(Panel, null,
        h(PanelBody, {title: "Live EMI calculator", initialOpen: true},
          h(CopyCode, {text: "[wp-emi-options]"}),
          h("p", null, "Place this in a Shortcode block or shortcode-enabled builder widget. It fills the parent container. The amount field starts empty; customers enter their purchase amount.")),
        h(PanelBody, {title: "Bank cards", initialOpen: true},
          h(CopyCode, {text: "[wp-emi-options-card]"}),
          h("p", null, "Lists all enabled banks with their enabled tenures and charges. Cards use the same compact design as the calculator and modal.")),
        h(PanelBody, {title: "Open calculator modal", initialOpen: true},
          h("p", null, 'Add id="wp-emi-options-modal" to any button, link or text element. On product pages, the modal fills the current product price automatically, including the selected variation. Elsewhere the amount starts empty. No amount attribute is needed.'),
          h(CopyCode, {text: '<button type="button" id="wp-emi-options-modal">View EMI options</button>'}),
          h("p", null, "For multiple triggers, use this class instead of repeating an ID:"),
          h(CopyCode, {text: '<a href="#" class="wp-emi-options-modal">View EMI options</a>'}),
          h("p", null, "Supports keyboard navigation, Escape, close, backdrop click and focus return."))));
  }
  function App() {
    var pair = useState(null), data = pair[0], setData = pair[1], viewPair = useState(function () { var route = new URLSearchParams(location.search).get("view"); return route === "settings" || route === "import" || route === "integration" ? route : "banks"; }), view = viewPair[0], setView = viewPair[1], bankPair = useState(null), bank = bankPair[0], setBank = bankPair[1], toastPair = useState(null), toast = toastPair[0], setToast = toastPair[1], errorPair = useState(""), error = errorPair[0], setError = errorPair[1];
    function load() { setError(""); post("wpemi_boot").then(setData).catch(function (e) { setError(e.message); }); }
    useEffect(load, []);
    function notify(message, status) { setToast(message ? {message: message, status: status || "success"} : null); }
    function navigate(next, keepNotice) { if (!keepNotice) { setToast(null); } setView(next); window.history.replaceState({}, "", wpemiAdmin.baseUrl + "?page=wp-emi-options" + (next === "banks" ? "" : "&view=" + next)); }
    function save(next) { setToast(null); return post("wpemi_save", next).then(function (saved) { setData(saved); return saved; }); }
    return h(Fragment, null,
      data && view !== "edit" ? h("nav", {className: "wpemi-section-nav", "aria-label": "EMI sections"}, ["banks", "settings", "import", "integration"].map(function (section) { return h(Button, {key: section, variant: view === section ? "primary" : "secondary", "aria-current": view === section ? "page" : undefined, onClick: function () { navigate(section); }}, section === "banks" ? "Banks" : section === "settings" ? "Settings" : section === "import" ? "Import JSON data" : "Integration"); })) : null,
      !data ? h("div", {className: error ? "wpemi-load-error" : "wpemi-loading"}, error ? h(Fragment, null, h(SectionNotice, {status: "error", message: error}), h(Button, {variant: "secondary", onClick: load}, "Retry")) : h(Fragment, null, h(Spinner), "Loading…")) :
        view === "integration" ? h(Integration, {back: function () { navigate("banks"); }}) :
        view === "import" ? h(Fragment, null, h(Header, {title: "Import JSON data", description: "Add banks and EMI plans from a JSON file.", back: function () { navigate("banks"); }}), toast ? h(SectionNotice, toast) : null, h(Panel, null, h(PanelBody, {title: "Import JSON data", initialOpen: true}, h(ImportJSON, {onImported: setData, onNotice: setToast})))) :
        view === "settings" ? h(Settings, {data: data, save: save, toast: notify, notice: toast, back: function () { navigate("banks"); }}) :
          view === "edit" ? h(BankForm, {bank: bank, data: data, save: save, toast: notify, notice: toast, back: function () { navigate("banks", true); }}) :
            h(Banks, {data: data, save: save, toast: notify, notice: toast, settings: function () { navigate("settings"); }, edit: function (item) { setToast(null); setBank(item); setView("edit"); }}));
  }
  wp.element.render(h(App), document.getElementById("wpemi-app"));
}());
