<?php
/**
 * Request routing for the standalone simulator: the page, /health and the static mounts.
 *
 *   /            the simulator page (content data inlined)
 *   /assets/…    simulator CSS/JS             (simulator/public/assets)
 *   /media/…     content media                (SIM_CONTENT_DIR, default media/social-content)
 *   /catalog/…   product photos for @catalog/ (SIM_CATALOG_DIR, default media/catalog)
 *   /fonts/…     self-hosted fonts            (SIM_SHARED_ASSETS/fonts)
 *   /brand/…     logo and icons               (SIM_SHARED_ASSETS/brand)
 *   /health      launcher readiness / identity check
 */

/** Returns ['file' => path] for static files, or ['status', 'type', 'body'] for generated responses. */
function sim_route( $path, array $cfg ) {
	if ( '/' === $path || '/index.html' === $path ) {
		return array( 'status' => 200, 'type' => 'text/html; charset=utf-8', 'body' => sim_page_html( $cfg ) );
	}
	if ( '/health' === $path ) {
		return array( 'status' => 200, 'type' => 'application/json', 'body' => json_encode( array( 'app' => 'sonvest-social-simulator', 'ok' => true ) ) );
	}
	if ( '/favicon.ico' === $path ) {
		$path = '/brand/favicon.ico';
	}
	$mounts = array(
		'/assets/'  => dirname( __DIR__ ) . '/public/assets',
		'/media/'   => $cfg['SIM_CONTENT_DIR_ABS'],
		'/catalog/' => $cfg['SIM_CATALOG_DIR_ABS'],
		'/fonts/'   => $cfg['SIM_SHARED_ASSETS_ABS'] . '/fonts',
		'/brand/'   => $cfg['SIM_SHARED_ASSETS_ABS'] . '/brand',
	);
	foreach ( $mounts as $prefix => $base ) {
		if ( 0 === strpos( $path, $prefix ) ) {
			$file = sh_safe_path( $base, substr( $path, strlen( $prefix ) ) );
			if ( $file ) {
				return array( 'file' => $file );
			}
			break;
		}
	}
	return array( 'status' => 404, 'type' => 'text/plain; charset=utf-8', 'body' => "Not found: $path\n" );
}

function sim_page_html( array $cfg ) {
	$data  = sim_content_data( $cfg, array( 'media' => '/media/', 'catalog' => '/catalog/', 'icon' => '/brand/sonvest-icon-192.png' ) );
	$json  = json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_INVALID_UTF8_SUBSTITUTE );
	$files = array_merge( glob( dirname( __DIR__ ) . '/public/assets/*.css' ) ?: array(), glob( dirname( __DIR__ ) . '/public/assets/js/*.js' ) ?: array() );
	$ver   = $files ? max( array_map( 'filemtime', $files ) ) : time(); // cache-busting version for CSS/JS
	$title = htmlspecialchars( 'Social Content Preview — ' . $cfg['SIM_BRAND_NAME'], ENT_QUOTES, 'UTF-8' );
	return <<<HTML
<!doctype html>
<html lang="en" dir="ltr">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta name="robots" content="noindex, nofollow">
	<title>$title</title>
	<meta name="theme-color" content="#103F3A">
	<link rel="icon" href="/brand/favicon.ico" sizes="48x48">
	<link rel="icon" type="image/png" sizes="192x192" href="/brand/sonvest-icon-192.png">
	<style>
		/* Self-hosted variable fonts (SIL OFL). Manrope covers Latin only; Persian always renders in Vazirmatn. */
		@font-face { font-family: "Vazirmatn"; src: url("/fonts/Vazirmatn%5Bwght%5D.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
		@font-face { font-family: "Manrope"; src: url("/fonts/Manrope%5Bwght%5D.woff2") format("woff2"); font-weight: 200 800; font-display: swap;
			unicode-range: U+0021-007E, U+00A1-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201E, U+2022, U+2026, U+20AC, U+2122; }
	</style>
	<link rel="stylesheet" href="/assets/social-preview.css?v=$ver">
</head>
<body class="sp-body">
<div id="social-preview" class="sp-app" aria-busy="true">
	<div class="sp-boot">
		<img src="/brand/sonvest-icon-192.png" width="56" height="56" alt="">
		<p>Loading Social Content Preview…</p>
		<noscript><p>The simulator needs JavaScript.</p></noscript>
	</div>
</div>
<script type="application/json" id="sp-data">$json</script>
<script type="module" src="/assets/js/app.js?v=$ver"></script>
</body>
</html>
HTML;
}
