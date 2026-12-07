<?php
/**
 * Plugin Name: WP EMI Options
 * Plugin URI: https://github.com/immdraselkhan/wp-emi-options
 * Description: Centralized bank, tenure and charge management with a reusable EMI calculator.
 * Version: 1.1.18
 * Author: Md Rasel Khan
 * Author URI: https://raselkhan.dev
 * Text Domain: wp-emi-options
 */

if ( ! defined( 'ABSPATH' ) ) { exit; }

define( 'WPEMI_VERSION', '1.1.18' );
define( 'WPEMI_FILE', __FILE__ );
define( 'WPEMI_DIR', plugin_dir_path( __FILE__ ) );
require_once WPEMI_DIR . 'includes/class-wpemi-install.php';
require_once WPEMI_DIR . 'includes/class-wpemi-data.php';
require_once WPEMI_DIR . 'includes/class-wpemi-admin.php';
require_once WPEMI_DIR . 'includes/class-wpemi-public.php';
register_activation_hook( __FILE__, array( 'WPEMI_Install', 'activate' ) );
add_action( 'plugins_loaded', array( 'WPEMI_Admin', 'init' ) );
add_action( 'plugins_loaded', array( 'WPEMI_Public', 'init' ) );
