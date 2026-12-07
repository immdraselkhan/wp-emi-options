<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
class WPEMI_Admin {
 public static function init() {
  add_filter( 'plugin_action_links_' . plugin_basename( WPEMI_FILE ), array( __CLASS__, 'action_links' ) );
  add_filter( 'plugin_row_meta', array( __CLASS__, 'row_meta' ), 10, 2 );
  add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
  add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
  add_action( 'wp_ajax_wpemi_export', array( __CLASS__, 'export' ) );
  add_action( 'wp_ajax_wpemi_boot', array( __CLASS__, 'boot' ) );
  add_action( 'wp_ajax_wpemi_save', array( __CLASS__, 'save' ) );
  add_action( 'wp_ajax_wpemi_validate_import', array( __CLASS__, 'validate_import' ) );
  add_action( 'wp_ajax_wpemi_import', array( __CLASS__, 'import' ) );
 }
 public static function action_links( $links ) {
  if ( ! current_user_can( 'manage_options' ) ) { return $links; }
  return array_merge( array(
   'banks' => '<a href="' . esc_url( admin_url( 'options-general.php?page=wp-emi-options' ) ) . '">' . esc_html__( 'Banks', 'wp-emi-options' ) . '</a>',
   'settings' => '<a href="' . esc_url( admin_url( 'options-general.php?page=wp-emi-options&view=settings' ) ) . '">' . esc_html__( 'Settings', 'wp-emi-options' ) . '</a>'
  ), $links );
 }
 public static function row_meta( $links, $file ) {
  if ( $file === plugin_basename( WPEMI_FILE ) ) {
   $links[] = '<a href="' . esc_url( 'https://raselkhan.dev' ) . '" target="_blank" rel="noopener noreferrer">' . esc_html__( 'Visit Website', 'wp-emi-options' ) . '</a>';
  }
  return $links;
 }
 public static function menu() {
  add_options_page( 'WP EMI Options', 'WP EMI Options', 'manage_options', 'wp-emi-options', array( __CLASS__, 'page' ) );
 }
 public static function page() {
  if ( ! current_user_can( 'manage_options' ) ) { return; }
  echo '<div class="wrap wpemi-wrap"><div id="wpemi-app"><div class="wpemi-loading-fallback"><span class="spinner is-active"></span><span>Loading WP EMI Options…</span></div></div></div>';
 }
 public static function assets( $hook ) {
  if ( $hook !== 'settings_page_wp-emi-options' ) { return; }
  wp_enqueue_style( 'wpemi-admin', plugins_url( 'assets/css/admin.css', WPEMI_FILE ), array( 'wp-components' ), WPEMI_VERSION . '.' . substr( md5_file( WPEMI_DIR . 'assets/css/admin.css' ), 0, 8 ) );
  wp_enqueue_script( 'wpemi-admin', plugins_url( 'assets/js/admin.js', WPEMI_FILE ), array( 'wp-element', 'wp-components' ), WPEMI_VERSION . '.' . substr( md5_file( WPEMI_DIR . 'assets/js/admin.js' ), 0, 8 ), true );
  wp_localize_script( 'wpemi-admin', 'wpemiAdmin', array( 'ajaxUrl' => admin_url( 'admin-ajax.php' ), 'nonce' => wp_create_nonce( 'wpemi_admin' ), 'baseUrl' => admin_url( 'options-general.php' ), 'countries' => WPEMI_Data::countries() ) );
 }
 private static function guard() {
  if ( ! check_ajax_referer( 'wpemi_admin', 'nonce', false ) ) { wp_send_json_error( array( 'message' => 'Your security token expired. Keep your entries and reload this admin page before saving again.', 'code' => 'expired_nonce' ), 403 ); }
  if ( ! current_user_can( 'manage_options' ) ) { wp_send_json_error( array( 'message' => 'Permission denied.' ), 403 ); }
 }
 public static function export() {
  self::guard();
  $data = WPEMI_Data::get();
  $banks = array();
  foreach ( $data['banks'] as $bank ) { unset( $bank['id'] ); $banks[] = $bank; }
  wp_send_json_success( array( 'version' => 1, 'banks' => $banks, 'settings' => $data['settings'] ) );
 }
 public static function boot() { self::guard(); wp_send_json_success( WPEMI_Data::get() ); }
 private static function import_document() {
  self::guard();
  if ( ! isset( $_POST['data'] ) || ! is_string( $_POST['data'] ) || strlen( $_POST['data'] ) > 500000 ) { wp_send_json_error( array( 'message' => 'Choose a JSON file no larger than 500 KB.' ), 400 ); }
  $input = json_decode( wp_unslash( $_POST['data'] ), true );
  if ( json_last_error() !== JSON_ERROR_NONE ) { wp_send_json_error( array( 'message' => 'Invalid JSON: ' . json_last_error_msg() ), 400 ); }
  return $input;
 }
 public static function validate_import() {
  $input = self::import_document();
  $plan = WPEMI_Data::import_plan( WPEMI_Data::get(), $input );
  if ( is_wp_error( $plan ) ) { wp_send_json_error( array( 'message' => $plan->get_error_message() ), 400 ); }
  unset( $plan['data'] );
  wp_send_json_success( $plan );
 }
 public static function import() {
  $input = self::import_document();
  $summary = null;
  $saved = WPEMI_Data::save( array( 'operation' => 'import', 'document' => $input ), $summary );
  if ( is_wp_error( $saved ) ) { wp_send_json_error( array( 'message' => $saved->get_error_message() ), 400 ); }
  wp_send_json_success( array( 'data' => $saved, 'result' => $summary ) );
 }
 public static function save() {
  self::guard();
  if ( ! isset( $_POST['data'] ) || ! is_string( $_POST['data'] ) || strlen( $_POST['data'] ) > 500000 ) { wp_send_json_error( array( 'message' => 'Invalid request.' ), 400 ); }
  $input = json_decode( wp_unslash( $_POST['data'] ), true );
  $saved = WPEMI_Data::save( $input );
  if ( is_wp_error( $saved ) ) {
   $status = in_array( $saved->get_error_code(), array( 'edit_conflict', 'deleted_bank', 'busy' ), true ) ? 409 : 400;
   wp_send_json_error( array( 'message' => $saved->get_error_message(), 'code' => $saved->get_error_code() ), $status );
  }
  wp_send_json_success( $saved );
 }
}
