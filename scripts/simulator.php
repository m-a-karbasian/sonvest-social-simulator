<?php
/**
 * Standalone Social Content Preview launcher (no WordPress, WooCommerce or database needed — only PHP 8.0+).
 *
 *   php scripts/simulator.php [--no-browser] [--port=8082] [--host=localhost] [--check]
 *
 * --check validates prerequisites and content, then exits without starting the server.
 * Settings: simulator.env in the project folder (see simulator.env.example). run-simulator.bat/.sh wrap this script.
 */

if ( PHP_SAPI !== 'cli' ) {
	exit( 1 );
}

$root = str_replace( '\\', '/', dirname( __DIR__ ) );
if ( version_compare( PHP_VERSION, '8.0', '<' ) ) {
	fwrite( STDERR, 'ERROR: PHP 8.0 or newer is required (found ' . PHP_VERSION . ' at ' . PHP_BINARY . ").\n       Install PHP 8.x (for example XAMPP) or set PHP_BIN in simulator.env.\n" );
	exit( 1 );
}

// Command-line options override simulator.env (passed to the server through the environment).
$args = array_slice( $argv, 1 );
$opt  = array( 'browser' => true, 'check' => false );
for ( $i = 0; $i < count( $args ); $i++ ) {
	$a = $args[ $i ];
	if ( '--no-browser' === $a ) {
		$opt['browser'] = false;
	} elseif ( '--check' === $a ) {
		$opt['check'] = true;
	} elseif ( preg_match( '/^--(port|host)(?:=(.*))?$/', $a, $m ) ) {
		$value = $m[2] ?? ( $args[ ++$i ] ?? '' );
		putenv( 'SIM_' . strtoupper( $m[1] ) . '=' . $value );
	} elseif ( in_array( $a, array( '-h', '--help', 'help' ), true ) ) {
		echo implode( "\n", array_slice( file( __FILE__, FILE_IGNORE_NEW_LINES ), 2, 7 ) ) . "\n";
		exit( 0 );
	} else {
		fwrite( STDERR, "Unknown option: $a (use --no-browser, --port=N, --host=NAME or --check)\n" );
		exit( 1 );
	}
}

require $root . '/simulator/lib/config.php';
require $root . '/simulator/lib/content.php';
require $root . '/simulator/lib/page.php';
require $root . '/simulator/lib/server.php';
require $root . '/scripts/lib/serve.php';
$cfg = sim_config();
if ( ! sim_flag( $cfg['SIM_OPEN_BROWSER'] ) ) {
	$opt['browser'] = false;
}

function say( $msg ) {
	fwrite( STDOUT, $msg . PHP_EOL );
}
function fail( $msg ) {
	fwrite( STDERR, PHP_EOL . 'ERROR: ' . $msg . PHP_EOL );
	exit( 1 );
}

say( 'SONVEST Social Content Preview (standalone)' );
say( '  PHP      ' . PHP_VERSION . '  ' . PHP_BINARY );

// --- prerequisites -------------------------------------------------------------
$port = $cfg['SIM_PORT'];
if ( ! ctype_digit( (string) $port ) || (int) $port < 1 || (int) $port > 65535 ) {
	fail( "SIM_PORT must be a number between 1 and 65535 (got '$port'). Fix it in simulator.env or use --port=8082." );
}
if ( ! is_file( $root . '/simulator/public/assets/js/app.js' ) ) {
	fail( 'The simulator files are missing (simulator/public/assets). Copy the whole simulator/ folder.' );
}
foreach ( array( 'json', 'pcre' ) as $ext ) {
	if ( ! extension_loaded( $ext ) ) {
		fail( "PHP extension '$ext' is not loaded. Enable it in php.ini (" . ( php_ini_loaded_file() ?: 'no php.ini' ) . ').' );
	}
}
if ( ! is_dir( $cfg['SIM_CONTENT_DIR_ABS'] . '/content' ) ) {
	fail( "Content folder not found: {$cfg['SIM_CONTENT_DIR_ABS']}/content\n       Copy media/social-content/ into the project, or set SIM_CONTENT_DIR in simulator.env." );
}
$warn = array();
foreach ( array( 'Vazirmatn[wght].woff2', 'Manrope[wght].woff2' ) as $font ) {
	if ( ! is_file( $cfg['SIM_SHARED_ASSETS_ABS'] . '/fonts/' . $font ) ) {
		$warn[] = "Font missing: {$cfg['SIM_SHARED_ASSETS']}/fonts/$font (system fonts will be used).";
	}
}
if ( ! is_file( $cfg['SIM_SHARED_ASSETS_ABS'] . '/brand/sonvest-icon-192.png' ) ) {
	$warn[] = "Brand icons missing in {$cfg['SIM_SHARED_ASSETS']}/brand (check SIM_SHARED_ASSETS).";
}

// --- content summary (the page shows the same checks) ----------------------------
$data = sim_content_data( $cfg, array( 'media' => '', 'catalog' => '', 'icon' => '' ) );
say( '  Content  ' . count( $data['items'] ) . " items from {$cfg['SIM_CONTENT_DIR']}/content" );
foreach ( $data['errors'] as $e ) {
	$warn[] = $e;
}
foreach ( $data['missing'] as $m ) {
	$warn[] = "Media file not found: $m";
}
foreach ( $warn as $w ) {
	say( "  warning  $w" );
}

$host = $cfg['SIM_HOST'];
$url  = $cfg['SIM_URL'];
if ( $opt['check'] ) {
	say( sh_port_free( $host, $port ) ? "  Port     $port is free" : "  Port     $port is in use" );
	say( 'Check finished.' );
	exit( 0 );
}

// --- port ---------------------------------------------------------------------
if ( ! sh_port_free( $host, $port ) ) {
	$probe = sh_http_get( "http://$host:$port/health", 2 );
	if ( $probe && false !== strpos( $probe[1], 'sonvest-social-simulator' ) ) {
		say( PHP_EOL . "The simulator is already running at $url (in another window). Use that window to stop it." );
		if ( $opt['browser'] ) {
			sh_open_browser( $url );
		}
		exit( 0 );
	}
	$find = DIRECTORY_SEPARATOR === '\\' ? "netstat -ano | findstr :$port" : "lsof -i :$port";
	fail( "Port $port is already used by another program" . ( (int) $port === 8080 ? ' (8080 is the website\'s default port)' : '' ) . ".\n"
		. "       Choose another port: set SIM_PORT=" . ( (int) $port + 1 ) . " in simulator.env, or run: run-simulator --port=" . ( (int) $port + 1 ) . "\n"
		. "       To see which program uses it: $find" );
}

// --- serve (in this process; see simulator/lib/server.php) -----------------------
try {
	$server = new SimServer( $cfg, sim_listen_addresses( $host, $port ), sim_flag( $cfg['SIM_LOG_REQUESTS'] ) );
} catch ( RuntimeException $e ) {
	fail( $e->getMessage() . "\n       Check SIM_HOST/SIM_PORT in simulator.env, or try run-simulator --port=" . ( (int) $port + 1 ) . '.' );
}
say( PHP_EOL . "Social Content Preview is running at $url" );
say( '(standalone: the website and its database are not needed; nothing is published)' );
say( 'Press Ctrl+C or close this window to stop.' . PHP_EOL );
if ( $opt['browser'] ) {
	sh_open_browser( $url ); // the port is already listening, so the first request is queued, not refused
}
$server->run();
