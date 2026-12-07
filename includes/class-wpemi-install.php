<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
class WPEMI_Install {
 public static function activate() {
  add_option( 'wpemi_data', array( 'banks' => array(), 'settings' => array( 'gateway_enabled' => false, 'gateway_rate' => 0, 'default_amount' => 5000, 'delete_on_uninstall' => false, 'country' => 'BD', 'minimum' => 5000, 'currency' => 'BDT', 'disclaimer' => 'Estimates only. EMI eligibility and final charges are subject to bank approval.' ), 'revision' => wp_generate_uuid4() ), '', false );
 }
}
