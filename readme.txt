=== WP EMI Options ===
Version: 1.1.18
Requires at least: 6.4
Requires PHP: 7.4

Centralized banks, tenures, bank charges and optional gateway charges, with live calculators, a product modal and bank cards.

INSTALLATION
Upload wp-emi-options-1.1.18.zip under Plugins > Add New > Upload Plugin. Replace the existing wp-emi-options installation when prompted.
Existing banks, plans and settings remain saved. Do not activate an older wp-emi folder alongside this plugin.
Manage the plugin under Settings > WP EMI Options.

SETTINGS
Choose country to fill currency automatically. Set the global minimum EMI amount and disclaimer.
Gateway charge is disabled by default. Enable it and enter a percentage from 0 to 99.9999. The bank charge is added first; the combined amount is then grossed up for the gateway fee.
Minimum eligibility uses the original purchase amount and the larger of the global or bank minimum.
Data deletion on uninstall is disabled by default. Deactivation always keeps data.

INTEGRATION
[wp-emi-options]
Displays the full-width live calculator within its parent container. Starts empty unless an explicit compatible amount or product_id shortcode attribute is provided.
[wp-emi-options-card]
Displays active banks with active tenures and Bank Charge percentages.
Add id="wp-emi-options-modal" to a button, link or text element to open the calculator modal.
For multiple triggers use class="wp-emi-options-modal".
No data-amount attribute or calculator shortcode is required for modal triggers.
On WooCommerce product pages the modal automatically fills the current displayed unit price, including sale price and selected variation price. Select a variation first for variable products. Non-product pages start empty.
Prices below the minimum immediately show an inline error with a red amount-field border.
The Integration tab provides separate Copy buttons for shortcodes and trigger examples.

CALCULATION
Bank charge = purchase amount x saved EMI rate / 100, rounded to two decimal places.
Financed amount = purchase amount + bank charge.
Total = financed amount / (1 - enabled gateway percentage / 100), rounded to two decimal places.
Gateway charge = total - financed amount.
When the gateway option is disabled its percentage is zero.
Saved EMI rates are added directly; do not gross them up a second time.
Monthly EMI = total / months. Regular installments round down to two decimal places and the final installment absorbs the remainder.
The interface displays whole currency units and preserves percentage precision.
Example: 70,000 purchase, saved EMI rate 3.0928% and gateway 2.5% gives bank charge 2,164.96, gateway charge 1,850.38 and total 74,015.34.
A saved EMI rate of zero gives the gateway-only formula: purchase amount / (1 - gateway percentage / 100).
The table shows Months, Monthly EMI, Bank Charge, Gateway Charge and Total. Charge columns show percentages; hovering a calculated charge shows its monetary amount.
Provider totals can differ if their internal rates or rounding rules differ.

IMPORT
Export Current Data (JSON) downloads all current banks, enabled and disabled plans, and settings. Exported settings are reference-only; importing keeps current Settings. JSON may be uploaded or pasted directly before validation.
Import JSON data has a documented example format, validation and preview. Import adds banks and skips existing names without replacing their plans or changing settings.
The bundled separate bank JSON file can be imported through this tab.

TECHNICAL
Central data is stored in the wpemi_data option. Public REST routes provide only active bank plans and calculator settings and never modify data.
GET /wp-json/wp-emi/v1/catalog
POST /wp-json/wp-emi/v1/calculate-plans with {"amount":10000,"bank":"bank-id"}
POST /wp-json/wp-emi/v1/calculate is retained for legacy single-plan integrations.
Exclude these routes from custom CDN or REST caching. The public endpoint address is visible in browser requests because the calculator uses it.
Admin changes require manage_options and a valid nonce. Concurrent saves merge independent changes and reject conflicting edits.
The legacy [wp_emi_calculator] remains supported.
Dynamic integrations can call window.WPEMIOptions.init(container), open() or close(), and dispatch wpemi:amount with detail {amount: 10000} on a calculator element.

CHANGELOG
1.1.18: Adds authenticated current-data JSON export, pasted JSON validation/import, and capitalized Version/Name instruction labels.
1.1.17: Adds bank name search above the desktop bank list and mobile bank selector. Filtering preserves the selected bank and amount. Keyboard navigation skips hidden banks.
1.1.16: Applies saved EMI charge to principal first, then grosses up the combined amount for the gateway fee. Gateway rates must be below 100%.\n1.1.15: Product modal price auto-fill, selected variation support, optional gateway charge settings and calculation, immediate minimum validation, Bank Charge label and Gateway Charge column.
1.1.14: Bank list maximum height 552px.
