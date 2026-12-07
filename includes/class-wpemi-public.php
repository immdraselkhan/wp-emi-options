<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
class WPEMI_Public {
 private static $localized = false;
 public static function init() {
  add_shortcode( 'wp-emi-options-card', array( __CLASS__, 'cards_shortcode' ) );
  add_shortcode( 'wp-emi-options', array( __CLASS__, 'options_shortcode' ) );
  add_shortcode( 'wp_emi_calculator', array( __CLASS__, 'shortcode' ) );
  add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
  add_action( 'wp_enqueue_scripts', array( __CLASS__, 'styles' ) );
 }
 public static function styles() {
  self::options_assets();
  wp_enqueue_style( 'wpemi-options', plugins_url( 'assets/css/emi-options.css', WPEMI_FILE ), array(), WPEMI_VERSION );
  wp_enqueue_style( 'wpemi-calculator', plugins_url( 'assets/css/calculator.css', WPEMI_FILE ), array(), WPEMI_VERSION );
 }
 public static function routes() {
  register_rest_route( 'wp-emi/v1', '/calculate-plans', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => function( $request ) {
   $bank = $request->get_param( 'bank' );
   $result = WPEMI_Data::calculate_plans( $request->get_param( 'amount' ), is_string( $bank ) ? sanitize_text_field( $bank ) : '' );
   if ( is_wp_error( $result ) ) { return $result; }
   $response = new WP_REST_Response( $result );
   $response->header( 'Cache-Control', 'no-store, no-cache, must-revalidate' );
   return $response;
  } ) );
  register_rest_route( 'wp-emi/v1', '/catalog', array( 'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => function() { $response = new WP_REST_Response( WPEMI_Data::catalog() ); $response->header( 'Cache-Control', 'no-store, no-cache, must-revalidate' ); return $response; } ) );
  register_rest_route( 'wp-emi/v1', '/calculate', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => function( $request ) {
   $bank = $request->get_param( 'bank' );
   return WPEMI_Data::calculate( $request->get_param( 'amount' ), is_string( $bank ) ? sanitize_key( $bank ) : '', $request->get_param( 'months' ) );
  } ) );
 }
 public static function product_context() {
  if ( ! function_exists( 'is_product' ) || ! is_product() || ! function_exists( 'wc_get_product' ) ) { return null; }
  $product = wc_get_product( get_queried_object_id() );
  if ( ! $product || $product->get_status() !== 'publish' || ! $product->is_visible() ) { return null; }
  $variable = $product->is_type( 'variable' );
  return array( 'id' => $product->get_id(), 'variable' => $variable, 'amount' => ! $variable && $product->get_price() !== '' ? wc_get_price_to_display( $product ) : null );
 }
 public static function options_assets() {
  $context = self::product_context();
  wp_enqueue_script( 'wpemi-options', plugins_url( 'assets/js/emi-options.js', WPEMI_FILE ), $context && $context['variable'] ? array( 'jquery' ) : array(), WPEMI_VERSION, true );
  if ( ! self::$localized ) {
   wp_localize_script( 'wpemi-options', 'wpemiOptionsConfig', array( 'apiUrl' => rest_url( 'wp-emi/v1/' ), 'product' => $context ) );
   self::$localized = true;
  }
 }
 public static function cards_shortcode() {
  self::options_assets();
  return '<section class="wpemi-options-cards" aria-label="' . esc_attr__( 'Bank EMI plans', 'wp-emi-options' ) . '"><div class="wpemi-options-cards-body">' . esc_html__( 'Loading EMI plans…', 'wp-emi-options' ) . '</div><noscript>' . esc_html__( 'Enable JavaScript to view bank EMI plans.', 'wp-emi-options' ) . '</noscript></section>';
 }
 public static function options_shortcode( $atts ) {
  $atts = shortcode_atts( array( 'amount' => '', 'product_id' => '' ), $atts, 'wp-emi-options' );
  $amount = is_numeric( $atts['amount'] ) && (float) $atts['amount'] >= 0 && (float) $atts['amount'] <= 1000000000 ? (float) $atts['amount'] : '';
  if ( $atts['product_id'] && function_exists( 'wc_get_product' ) ) {
   $product = wc_get_product( absint( $atts['product_id'] ) );
   if ( $product && $product->is_visible() && $product->get_status() === 'publish' && ! $product->is_type( 'variable' ) && $product->get_price() !== '' ) { $amount = wc_get_price_to_display( $product ); }
  }
  if ( $amount !== '' ) { $amount = round( (float) $amount ); }
  self::options_assets();
  return '<section class="wpemi-options" aria-label="' . esc_attr__( 'EMI options', 'wp-emi-options' ) . '" data-amount="' . esc_attr( $amount ) . '"><div class="wpemi-options-body">' . esc_html__( 'Loading EMI options…', 'wp-emi-options' ) . '</div><noscript>' . esc_html__( 'Enable JavaScript to use the EMI calculator.', 'wp-emi-options' ) . '</noscript></section>';
 }
 public static function shortcode( $atts ) {
  $atts = shortcode_atts( array( 'amount' => '', 'product_id' => '' ), $atts, 'wp_emi_calculator' );
  $amount = is_numeric( $atts['amount'] ) ? max( 0, (float) $atts['amount'] ) : '';
  if ( $atts['product_id'] && function_exists( 'wc_get_product' ) ) {
   $product = wc_get_product( absint( $atts['product_id'] ) );
   if ( $product && $product->is_visible() && $product->get_status() === 'publish' && ! $product->is_type( 'variable' ) && $product->get_price() !== '' ) { $amount = wc_get_price_to_display( $product ); }
  }
  wp_enqueue_script( 'wpemi-calculator', plugins_url( 'assets/js/calculator.js', WPEMI_FILE ), array(), WPEMI_VERSION, true );
  return '<section class="wpemi-calculator" data-api="' . esc_url( rest_url( 'wp-emi/v1/' ) ) . '" data-amount="' . esc_attr( $amount ) . '"><h2>' . esc_html__( 'EMI Calculator', 'wp-emi-options' ) . '</h2><div class="wpemi-body" aria-live="polite">' . esc_html__( 'Loading EMI options…', 'wp-emi-options' ) . '</div><noscript>' . esc_html__( 'Enable JavaScript to use the EMI calculator.', 'wp-emi-options' ) . '</noscript></section>';
 }
}
