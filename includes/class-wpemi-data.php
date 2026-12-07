<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
class WPEMI_Data {
 public static function countries() {
  static $countries = null;
  if ( $countries === null ) {
   $file = WPEMI_DIR . 'includes/countries.json';
   $countries = is_readable( $file ) ? json_decode( file_get_contents( $file ), true ) : array();
   if ( ! is_array( $countries ) ) { $countries = array(); }
  }
  return $countries;
 }
 public static function normalize( $data ) {
  if ( ! is_array( $data ) ) { $data = array(); }
  $data = array_merge( array( 'banks' => array(), 'settings' => array(), 'revision' => '' ), $data );
  $data['settings'] = array_merge( array( 'gateway_enabled' => false, 'gateway_rate' => 0, 'delete_on_uninstall' => false, 'minimum' => 5000, 'currency' => 'BDT', 'disclaimer' => '' ), is_array( $data['settings'] ) ? $data['settings'] : array() );
  if ( ! isset( $data['settings']['default_amount'] ) ) { $data['settings']['default_amount'] = max( 1, (int) ceil( (float) $data['settings']['minimum'] ) ); }
  $country = is_string( $data['settings']['country'] ?? null ) ? strtoupper( trim( $data['settings']['country'] ) ) : '';
  $currency = is_string( $data['settings']['currency'] ) ? strtoupper( trim( $data['settings']['currency'] ) ) : 'BDT';
  if ( $country === '' ) {
   $preferred = array( 'BDT' => 'BD', 'USD' => 'US', 'GBP' => 'GB', 'EUR' => 'DE', 'INR' => 'IN' );
   foreach ( self::countries() as $item ) {
    if ( $item['currency'] === $currency && ( ! isset( $preferred[$currency] ) || $item['iso2'] === $preferred[$currency] ) ) { $country = $item['iso2']; break; }
   }
  }
  $data['settings']['delete_on_uninstall'] = in_array( $data['settings']['delete_on_uninstall'], array( true, 1, '1' ), true );
  $data['settings']['gateway_enabled'] = in_array( $data['settings']['gateway_enabled'], array( true, 1, '1' ), true );
  $data['settings']['gateway_rate'] = self::number( $data['settings']['gateway_rate'], 0, 100 ) ? round( (float) $data['settings']['gateway_rate'], 4 ) : 0;
  $data['settings']['country'] = $country;
  $data['settings']['currency'] = $currency;
  return $data;
 }
 public static function get() { return self::normalize( get_option( 'wpemi_data', array() ) ); }
 private static function number( $value, $min, $max ) {
  return is_scalar( $value ) && is_numeric( $value ) && is_finite( (float) $value ) && (float) $value >= $min && (float) $value <= $max;
 }
 public static function clean_settings( $settings ) {
  if ( ! is_array( $settings ) ) { return new WP_Error( 'invalid_settings', 'Invalid settings.' ); }
  $country = is_string( $settings['country'] ?? null ) ? strtoupper( trim( $settings['country'] ) ) : '';
  $currency = '';
  foreach ( self::countries() as $item ) {
   if ( $item['iso2'] === $country ) { $currency = $item['currency']; break; }
  }
  if ( $currency === '' ) { return new WP_Error( 'country', 'Select a country from the dropdown before saving Settings.' ); }
  if ( ! self::number( $settings['minimum'] ?? null, 0, 1000000000 ) ) { return new WP_Error( 'minimum', 'Global minimum amount must be a number from 0 to 1,000,000,000.' ); }
  $default_amount = $settings['default_amount'] ?? max( 1, ceil( (float) $settings['minimum'] ) );
  if ( ! self::number( $default_amount, 1, 1000000000 ) || (float) $default_amount != (int) $default_amount ) { return new WP_Error( 'default_amount', 'Default amount must be a whole number from 1 to 1,000,000,000.' ); }
  if ( ! is_string( $settings['disclaimer'] ?? null ) ) { return new WP_Error( 'disclaimer', 'Enter a valid disclaimer.' ); }
  if ( ! self::number( $settings['gateway_rate'] ?? 0, 0, 99.9999 ) ) { return new WP_Error( 'gateway_rate', 'Gateway charge must be a number from 0 to 99.9999%.' ); }
  return array( 'gateway_enabled' => in_array( $settings['gateway_enabled'] ?? false, array( true, 1, '1' ), true ), 'gateway_rate' => round( (float) ( $settings['gateway_rate'] ?? 0 ), 4 ), 'default_amount' => (int) $default_amount, 'delete_on_uninstall' => in_array( $settings['delete_on_uninstall'] ?? false, array( true, 1, '1' ), true ), 'country' => $country, 'currency' => $currency, 'minimum' => round( (float) $settings['minimum'], 2 ), 'disclaimer' => sanitize_textarea_field( $settings['disclaimer'] ) );
 }
 public static function clean_bank( $bank ) {
  if ( ! is_array( $bank ) ) { return new WP_Error( 'bank', 'Invalid bank details.' ); }
  $id = is_string( $bank['id'] ?? null ) ? $bank['id'] : '';
  if ( ! preg_match( '/^[A-Za-z0-9_-]{1,100}$/', $id ) ) { return new WP_Error( 'bank_id', 'Invalid bank reference. Return to Banks and open the bank again.' ); }
  $name = is_string( $bank['name'] ?? null ) ? trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( $bank['name'] ) ) ) : '';
  if ( $name === '' ) { return new WP_Error( 'bank_name', 'Enter a bank name.' ); }
  if ( preg_match_all( '/./us', $name ) > 190 ) { return new WP_Error( 'bank_name', 'Bank name must be 190 characters or fewer.' ); }
  $minimum = $bank['minimum'] ?? 0;
  if ( $minimum === '' ) { $minimum = 0; }
  if ( ! self::number( $minimum, 0, 1000000000 ) ) { return new WP_Error( 'bank_minimum', 'Bank minimum amount must be a number from 0 to 1,000,000,000. Use 0 for the global minimum.' ); }
  if ( ! is_array( $bank['plans'] ?? null ) || count( $bank['plans'] ) > 120 ) { return new WP_Error( 'plans', 'A bank can have up to 120 EMI plans.' ); }
  $plans = array(); $months = array();
  foreach ( $bank['plans'] as $plan ) {
   if ( ! is_array( $plan ) || ! self::number( $plan['months'] ?? null, 1, 120 ) || (float) $plan['months'] != (int) $plan['months'] ) { return new WP_Error( 'tenure', 'Each tenure must be a whole number from 1 to 120 months.' ); }
   if ( ! self::number( $plan['rate'] ?? null, 0, 100 ) ) { return new WP_Error( 'rate', 'Each EMI charge must be a number from 0 to 100%.' ); }
   $month = (int) $plan['months'];
   if ( isset( $months[$month] ) ) { return new WP_Error( 'duplicate_tenure', sprintf( 'The %d-month tenure appears more than once. Keep one plan per tenure.', $month ) ); }
   $months[$month] = true;
   $plans[] = array( 'months' => $month, 'rate' => round( (float) $plan['rate'], 4 ), 'active' => ! empty( $plan['active'] ) );
  }
  usort( $plans, function( $a, $b ) { return $a['months'] <=> $b['months']; } );
  return array( 'id' => $id, 'name' => $name, 'minimum' => round( (float) $minimum, 2 ), 'active' => ! empty( $bank['active'] ), 'plans' => $plans );
 }
 private static function name_key( $name ) {
  $name = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( $name ) ) );
  return function_exists( 'mb_strtolower' ) ? mb_strtolower( $name, 'UTF-8' ) : strtolower( $name );
 }
 public static function clean( $input ) {
  if ( ! is_array( $input ) || ! is_array( $input['banks'] ?? null ) || ! is_array( $input['settings'] ?? null ) || count( $input['banks'] ) > 200 ) { return new WP_Error( 'invalid', 'Invalid bank data.' ); }
  $normalized = self::normalize( $input );
  $settings = self::clean_settings( $normalized['settings'] );
  if ( is_wp_error( $settings ) ) { return $settings; }
  $banks = array(); $ids = array(); $names = array();
  foreach ( $input['banks'] as $bank ) {
   $bank = self::clean_bank( $bank );
   if ( is_wp_error( $bank ) ) { return $bank; }
   if ( isset( $ids[$bank['id']] ) ) { return new WP_Error( 'duplicate_id', 'A bank reference appears more than once.' ); }
   $name = self::name_key( $bank['name'] );
   if ( isset( $names[$name] ) ) { return new WP_Error( 'duplicate_name', sprintf( 'A bank named "%s" already exists. Edit the existing bank instead.', $bank['name'] ) ); }
   $ids[$bank['id']] = true; $names[$name] = true; $banks[] = $bank;
  }
  return array( 'banks' => $banks, 'settings' => $settings, 'revision' => wp_generate_uuid4() );
 }
 private static function settings_snapshot( $settings ) {
  if ( ! is_array( $settings ) ) { return new WP_Error( 'request', 'Missing original settings. Reload Settings before editing.' ); }
  $settings = self::normalize( array( 'settings' => $settings ) )['settings'];
  return array( 'gateway_enabled' => $settings['gateway_enabled'], 'gateway_rate' => $settings['gateway_rate'], 'default_amount' => is_numeric( $settings['default_amount'] ) ? (int) $settings['default_amount'] : $settings['default_amount'], 'delete_on_uninstall' => $settings['delete_on_uninstall'], 'country' => $settings['country'], 'currency' => $settings['currency'], 'minimum' => self::number( $settings['minimum'], 0, 1000000000 ) ? round( (float) $settings['minimum'], 2 ) : $settings['minimum'], 'disclaimer' => is_string( $settings['disclaimer'] ) ? sanitize_textarea_field( $settings['disclaimer'] ) : $settings['disclaimer'] );
 }
 private static function merge( $current, $base, $incoming, $fields, $label ) {
  $result = $current;
  foreach ( $fields as $field ) {
   if ( $incoming[$field] === $base[$field] ) { continue; }
   if ( $current[$field] !== $base[$field] && $current[$field] !== $incoming[$field] ) { return new WP_Error( 'edit_conflict', sprintf( '%s was changed in another tab in the same field (%s). Your entries are still here. Reopen the latest version before changing this field.', $label, $field ) ); }
   $result[$field] = $incoming[$field];
  }
  return $result;
 }
 public static function import_plan( $current, $document ) {
  if ( ! is_array( $document ) || ( $document['version'] ?? null ) !== 1 || ! is_array( $document['banks'] ?? null ) || ! $document['banks'] || count( $document['banks'] ) > 200 || array_keys( $document['banks'] ) !== range( 0, count( $document['banks'] ) - 1 ) ) { return new WP_Error( 'import_format', 'Use a JSON object with "version": 1 and a "banks" array containing 1–200 banks.' ); }
  if ( array_diff( array_keys( $document ), array( 'version', 'banks', 'settings' ) ) ) { return new WP_Error( 'import_format', 'Only version, banks and optional settings are supported at the top level. Import does not change Settings.' ); }
  if ( array_key_exists( 'settings', $document ) && is_wp_error( self::clean_settings( $document['settings'] ) ) ) { return new WP_Error( 'import_settings', 'The optional settings object is invalid. Bank import does not change Settings.' ); }
  $incoming = array(); $names = array();
  foreach ( $document['banks'] as $index => $bank ) {
   $position = $index + 1;
   if ( ! is_array( $bank ) || ! is_string( $bank['name'] ?? null ) || ! is_array( $bank['plans'] ?? null ) || ! $bank['plans'] || array_keys( $bank['plans'] ) !== range( 0, count( $bank['plans'] ) - 1 ) || array_diff( array_keys( $bank ), array( 'name', 'minimum', 'active', 'plans' ) ) ) { return new WP_Error( 'import_bank', sprintf( 'Bank %d needs a name and a non-empty plans array. Supported fields: name, minimum, active, plans.', $position ) ); }
   $bank['minimum'] = array_key_exists( 'minimum', $bank ) ? $bank['minimum'] : 0;
   $bank['active'] = array_key_exists( 'active', $bank ) ? $bank['active'] : true;
   if ( ! is_bool( $bank['active'] ) || ( ! is_int( $bank['minimum'] ) && ! is_float( $bank['minimum'] ) ) ) { return new WP_Error( 'import_type', sprintf( 'Bank %d: minimum must be a JSON number and active must be true or false, without quotes.', $position ) ); }
   foreach ( $bank['plans'] as $plan_index => $plan ) {
    if ( ! is_array( $plan ) || ! is_int( $plan['months'] ?? null ) || ( ! is_int( $plan['rate'] ?? null ) && ! is_float( $plan['rate'] ?? null ) ) || ( array_key_exists( 'active', $plan ) && ! is_bool( $plan['active'] ) ) || array_diff( array_keys( $plan ), array( 'months', 'rate', 'active' ) ) ) { return new WP_Error( 'import_plan', sprintf( 'Bank %d, plan %d: months must be a whole JSON number, rate a JSON number, and active true or false without quotes.', $position, $plan_index + 1 ) ); }
    $bank['plans'][$plan_index]['active'] = $plan['active'] ?? true;
   }
   $key = self::name_key( $bank['name'] );
   $bank['id'] = 'json-' . substr( hash( 'sha256', $key ), 0, 24 );
   $clean = self::clean_bank( $bank );
   if ( is_wp_error( $clean ) ) { return new WP_Error( 'import_bank', sprintf( 'Bank %d: %s', $position, $clean->get_error_message() ) ); }
   if ( isset( $names[$key] ) ) { return new WP_Error( 'import_duplicate', sprintf( 'The file contains the bank "%s" more than once.', $clean['name'] ) ); }
   $names[$key] = true; $incoming[] = $clean;
  }
  $existing = array(); $ids = array();
  foreach ( $current['banks'] as $bank ) { $existing[self::name_key( $bank['name'] )] = true; $ids[$bank['id']] = true; }
  $added = 0; $skipped = 0; $rows = array();
  foreach ( $incoming as $bank ) {
   if ( isset( $existing[self::name_key( $bank['name'] )] ) ) { $skipped++; $rows[] = array( 'name' => $bank['name'], 'status' => 'skip' ); continue; }
   if ( isset( $ids[$bank['id']] ) ) { return new WP_Error( 'import_id', sprintf( 'A bank reference for "%s" is already used by another name. Rename or review that existing bank before importing.', $bank['name'] ) ); }
   $current['banks'][] = $bank; $added++; $ids[$bank['id']] = true;
   $rows[] = array( 'name' => $bank['name'], 'status' => 'add' );
  }
  if ( count( $current['banks'] ) > 200 ) { return new WP_Error( 'import_limit', 'The import would exceed the limit of 200 saved banks. No banks were imported.' ); }
  return array( 'data' => $current, 'added' => $added, 'skipped' => $skipped, 'rows' => $rows );
 }
 public static function apply( $current, $request, &$summary = null ) {
  if ( ! is_array( $request ) ) { return new WP_Error( 'request', 'Invalid save request.' ); }
  $operation = $request['operation'] ?? '';
  if ( $operation === 'import' ) {
   $plan = self::import_plan( $current, $request['document'] ?? null );
   if ( is_wp_error( $plan ) ) { return $plan; }
   $summary = array( 'added' => $plan['added'], 'skipped' => $plan['skipped'] );
   if ( $plan['added'] === 0 ) { return $current; }
   $current = $plan['data'];
  } elseif ( $operation === 'settings' ) {
   $incoming = self::clean_settings( $request['settings'] ?? null );
   $base = self::settings_snapshot( $request['base'] ?? null );
   $latest = self::settings_snapshot( $current['settings'] );
   foreach ( array( $incoming, $base, $latest ) as $value ) { if ( is_wp_error( $value ) ) { return $value; } }
   $settings = self::merge( $latest, $base, $incoming, array( 'country', 'minimum', 'disclaimer', 'delete_on_uninstall', 'default_amount', 'gateway_enabled', 'gateway_rate' ), 'Settings' );
   if ( is_wp_error( $settings ) ) { return $settings; }
   $current['settings'] = self::clean_settings( $settings );
   if ( is_wp_error( $current['settings'] ) ) { return $current['settings']; }
  } elseif ( $operation === 'bank' ) {
   $incoming = self::clean_bank( $request['bank'] ?? null );
   if ( is_wp_error( $incoming ) ) { return $incoming; }
   $index = null;
   foreach ( $current['banks'] as $key => $bank ) { if ( $bank['id'] === $incoming['id'] ) { $index = $key; break; } }
   if ( ! array_key_exists( 'base', $request ) ) { return new WP_Error( 'request', 'Missing original bank details. Reopen the bank.' ); }
   if ( $request['base'] === null ) {
    if ( $index !== null ) {
     $existing = self::clean_bank( $current['banks'][$index] );
     if ( ! is_wp_error( $existing ) && $existing === $incoming ) { return $current; }
     return new WP_Error( 'duplicate_id', 'This bank reference is already in use. Return to Banks and edit the existing bank.' );
    }
    if ( count( $current['banks'] ) >= 200 ) { return new WP_Error( 'limit', 'You can add up to 200 banks.' ); }
   } else {
    if ( $index === null ) { return new WP_Error( 'deleted_bank', 'This bank was deleted in another tab. Your entries are still here; return to Banks to add it again.' ); }
    $base = self::clean_bank( $request['base'] );
    if ( is_wp_error( $base ) || $base['id'] !== $incoming['id'] ) { return new WP_Error( 'request', 'The original bank reference does not match.' ); }
    $latest = self::clean_bank( $current['banks'][$index] );
    if ( is_wp_error( $latest ) ) { return $latest; }
    $incoming = self::merge( $latest, $base, $incoming, array( 'name', 'minimum', 'active', 'plans' ), 'This bank' );
    if ( is_wp_error( $incoming ) ) { return $incoming; }
   }
   foreach ( $current['banks'] as $bank ) {
    if ( $bank['id'] !== $incoming['id'] && self::name_key( $bank['name'] ) === self::name_key( $incoming['name'] ) ) { return new WP_Error( 'duplicate_name', sprintf( 'A bank named "%s" already exists. Use Edit on that bank to change its plans.', $bank['name'] ) ); }
   }
   if ( $index === null ) { $current['banks'][] = $incoming; } else { $current['banks'][$index] = $incoming; }
  } elseif ( $operation === 'bulk' ) {
   $action = $request['action'] ?? '';
   $originals = $request['banks'] ?? null;
   if ( ! in_array( $action, array( 'activate', 'deactivate', 'delete' ), true ) || ! is_array( $originals ) || ! $originals || count( $originals ) > 200 ) { return new WP_Error( 'request', 'Select banks and a valid bulk action.' ); }
   foreach ( $originals as $original ) {
    $base = self::clean_bank( $original );
    if ( is_wp_error( $base ) ) { return $base; }
    foreach ( $current['banks'] as $index => $bank ) {
     if ( $bank['id'] !== $base['id'] ) { continue; }
     if ( $action === 'delete' ) {
      $latest = self::clean_bank( $bank );
      if ( is_wp_error( $latest ) || $latest !== $base ) { return new WP_Error( 'edit_conflict', 'A selected bank was changed in another tab. Refresh the bank list before deleting it.' ); }
      unset( $current['banks'][$index] );
     } else { $current['banks'][$index]['active'] = $action === 'activate'; }
     break;
    }
   }
   $current['banks'] = array_values( $current['banks'] );
  } else { return new WP_Error( 'request', 'This page is using an older plugin version. Reload it once to load the updated editor.' ); }
  $current['revision'] = wp_generate_uuid4();
  return $current;
 }
 public static function save( $request, &$summary = null ) {
  global $wpdb;
  for ( $attempt = 0; $attempt < 5; $attempt++ ) {
   $raw = $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", 'wpemi_data' ) );
   if ( $raw === null ) { WPEMI_Install::activate(); continue; }
   $current = self::normalize( maybe_unserialize( $raw ) );
   $next = self::apply( $current, $request, $summary );
   if ( is_wp_error( $next ) ) { return $next; }
   if ( $next === $current ) { return $current; }
   $updated = $wpdb->query( $wpdb->prepare( "UPDATE {$wpdb->options} SET option_value = %s WHERE option_name = %s AND option_value = %s", maybe_serialize( $next ), 'wpemi_data', $raw ) );
   if ( $updated === false ) { return new WP_Error( 'storage', 'Could not save data. Your entries are still here. Try saving again.' ); }
   if ( $updated === 1 ) {
    wp_cache_delete( 'wpemi_data', 'options' ); wp_cache_delete( 'alloptions', 'options' ); wp_cache_delete( 'notoptions', 'options' );
    do_action( 'update_option_wpemi_data', $current, $next, 'wpemi_data' );
    do_action( 'updated_option', 'wpemi_data', $current, $next );
    return $next;
   }
  }
  return new WP_Error( 'busy', 'Another save is finishing. Your entries are still here; try saving again.' );
 }
 public static function catalog() {
  $data = self::get(); $banks = array();
  foreach ( $data['banks'] as $bank ) {
   if ( empty( $bank['active'] ) ) { continue; }
   $bank['plans'] = array_values( array_filter( $bank['plans'], function( $plan ) { return ! empty( $plan['active'] ); } ) );
   if ( $bank['plans'] ) { $banks[] = $bank; }
  }
  $settings = array( 'gateway_enabled' => $data['settings']['gateway_enabled'], 'gateway_rate' => $data['settings']['gateway_rate'], 'default_amount' => $data['settings']['default_amount'], 'minimum' => $data['settings']['minimum'], 'currency' => $data['settings']['currency'], 'disclaimer' => $data['settings']['disclaimer'] );
  return array( 'banks' => $banks, 'settings' => $settings, 'revision' => $data['revision'] );
 }
 public static function calculate_plans( $amount, $bank_id ) {
  $data = self::catalog();
  if ( ! self::number( $amount, 0.01, 1000000000 ) ) { return new WP_Error( 'amount', 'Enter an amount from 0.01 to 1,000,000,000.', array( 'status' => 400 ) ); }
  foreach ( $data['banks'] as $bank ) {
   if ( $bank['id'] !== $bank_id ) { continue; }
   $minimum = max( (float) $data['settings']['minimum'], (float) $bank['minimum'] );
   if ( (float) $amount < $minimum ) { return new WP_Error( 'minimum', sprintf( 'Minimum EMI amount for this bank is %s %s.', $data['settings']['currency'], number_format_i18n( ceil( $minimum ), 0 ) ), array( 'status' => 400 ) ); }
   $plans = array();
   foreach ( $bank['plans'] as $plan ) {
    $result = self::calculate( $amount, $bank_id, $plan['months'] );
    if ( is_wp_error( $result ) ) { return $result; }
    $plans[] = $result;
   }
   return array( 'bank' => array( 'id' => $bank['id'], 'name' => $bank['name'] ), 'currency' => $data['settings']['currency'], 'minimum' => $minimum, 'plans' => $plans, 'disclaimer' => $data['settings']['disclaimer'] );
  }
  return new WP_Error( 'unavailable', 'This bank has no available EMI plans. Reload the bank list to see current options.', array( 'status' => 400 ) );
 }
 public static function calculate( $amount, $bank_id, $months ) {
  $data = self::catalog();
  if ( ! is_scalar( $months ) || ! self::number( $amount, 0.01, 1000000000 ) ) { return new WP_Error( 'invalid', 'Enter a valid purchase amount.', array( 'status' => 400 ) ); }
  foreach ( $data['banks'] as $bank ) {
   if ( $bank['id'] !== $bank_id ) { continue; }
   if ( (float) $amount < max( $data['settings']['minimum'], $bank['minimum'] ) ) { return new WP_Error( 'minimum', 'Amount is below the EMI minimum.', array( 'status' => 400 ) ); }
   foreach ( $bank['plans'] as $plan ) {
    if ( (string) $plan['months'] !== (string) $months ) { continue; }
    $principal = (int) round( (float) $amount * 100 ); $gateway_rate = $data['settings']['gateway_enabled'] ? $data['settings']['gateway_rate'] : 0;
    if ( $gateway_rate >= 100 ) { return new WP_Error( 'gateway_rate', 'Gateway charge must be below 100%. Update the gateway charge in Settings.', array( 'status' => 400 ) ); }
    $charge = (int) round( $principal * $plan['rate'] / 100 ); $financed = $principal + $charge;
    $total = (int) round( $financed / ( 1 - $gateway_rate / 100 ) ); $gateway_charge = $total - $financed; $monthly = (int) floor( $total / $plan['months'] );
    return array( 'gateway_rate' => $gateway_rate, 'gateway_charge' => $gateway_charge / 100, 'financed' => $financed / 100, 'principal' => $principal / 100, 'charge' => $charge / 100, 'total' => $total / 100, 'monthly' => $monthly / 100, 'final' => ( $total - $monthly * ( $plan['months'] - 1 ) ) / 100, 'months' => $plan['months'], 'rate' => $plan['rate'], 'currency' => $data['settings']['currency'] );
   }
  }
  return new WP_Error( 'unavailable', 'This EMI plan is unavailable.', array( 'status' => 400 ) );
 }
}
