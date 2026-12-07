<?php
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) { exit; }
$wpemi_remove_data = static function() {
 $data = get_option( 'wpemi_data', array() );
 if ( is_array( $data ) && is_array( $data['settings'] ?? null ) && in_array( $data['settings']['delete_on_uninstall'] ?? false, array( true, 1, '1' ), true ) ) {
  delete_option( 'wpemi_data' );
 }
};
if ( is_multisite() ) {
 $wpemi_offset = 0;
 do {
  $wpemi_sites = get_sites( array( 'fields' => 'ids', 'number' => 100, 'offset' => $wpemi_offset ) );
  foreach ( $wpemi_sites as $wpemi_site_id ) {
   switch_to_blog( $wpemi_site_id );
   $wpemi_remove_data();
   restore_current_blog();
  }
  $wpemi_offset += count( $wpemi_sites );
 } while ( count( $wpemi_sites ) === 100 );
} else { $wpemi_remove_data(); }
unset( $wpemi_remove_data, $wpemi_offset, $wpemi_sites, $wpemi_site_id );
