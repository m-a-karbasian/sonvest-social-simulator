<?php
/**
 * Simulator settings: defaults, then simulator.env in the project folder, then real environment variables
 * (the launcher passes command-line overrides such as --port this way). Paths are relative to the project folder.
 */

require_once dirname( __DIR__, 2 ) . '/scripts/lib/env.php';

function sim_root() {
	return str_replace( '\\', '/', dirname( __DIR__, 2 ) );
}

function sim_config_defaults() {
	return array(
		'SIM_HOST'          => 'localhost',
		'SIM_PORT'          => '8081',
		'SIM_CONTENT_DIR'   => 'media/social-content',
		'SIM_CATALOG_DIR'   => 'media/catalog',
		'SIM_SHARED_ASSETS'  => 'assets/shared',
		'SIM_BRAND_NAME'    => 'SONVEST',
		'SIM_BRAND_NAME_FA' => 'سانوست',
		'SIM_DEBUG'         => 'true',
		'SIM_OPEN_BROWSER'  => 'true',
		'SIM_LOG_REQUESTS'  => 'false',
	);
}

function sim_config() {
	static $cfg = null;
	if ( null !== $cfg ) {
		return $cfg;
	}
	$root = sim_root();
	$cfg  = array_merge( sim_config_defaults(), array_intersect_key( sh_env_parse( $root . '/simulator.env' ), sim_config_defaults() ) );
	foreach ( array_keys( $cfg ) as $key ) {
		$real = getenv( $key );
		if ( false !== $real && '' !== $real ) {
			$cfg[ $key ] = $real;
		}
	}
	foreach ( array( 'SIM_CONTENT_DIR', 'SIM_CATALOG_DIR', 'SIM_SHARED_ASSETS' ) as $key ) {
		$cfg[ $key . '_ABS' ] = rtrim( str_replace( '\\', '/', sh_env_path( $root, $cfg[ $key ] ) ), '/' );
	}
	$cfg['SIM_URL'] = 'http://' . $cfg['SIM_HOST'] . ':' . $cfg['SIM_PORT'] . '/';
	return $cfg;
}

function sim_flag( $value ) {
	return in_array( strtolower( trim( (string) $value ) ), array( '1', 'true', 'yes', 'on' ), true );
}
