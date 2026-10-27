<?php
/**
 * Loads the simulator's content: accounts, campaigns and items from <content>/content/*.json, plus checks for
 * broken JSON and missing media files. Problems are reported to the page (and the launcher) instead of failing.
 * Detailed item validation (required fields, duplicate ids, unknown types…) happens in assets/js/data.js.
 */

/** Reads one JSON file; returns null and records a message when it cannot be parsed. */
function sim_read_json( $file, &$errors ) {
	$raw  = preg_replace( '/^\xEF\xBB\xBF/', '', (string) file_get_contents( $file ) ); // Editors on Windows may add a BOM.
	$data = json_decode( $raw, true );
	if ( JSON_ERROR_NONE !== json_last_error() ) {
		$errors[] = 'content/' . basename( $file ) . ': ' . json_last_error_msg() . sim_json_error_line( $raw ) . '. The file was skipped.';
		return null;
	}
	return $data;
}

/** Hint for the most common hand-editing mistake (json_decode reports no line numbers): a trailing comma. */
function sim_json_error_line( $raw ) {
	if ( preg_match( '/,\s*[\]}]/', $raw, $m, PREG_OFFSET_CAPTURE ) ) {
		return ' (check line ' . ( substr_count( substr( $raw, 0, $m[0][1] ), "\n" ) + 1 ) . ': trailing comma?)';
	}
	return '';
}

function sim_is_list( $a ) {
	return is_array( $a ) && array_keys( $a ) === range( 0, count( $a ) - 1 );
}

/** Referenced media files (relative paths and @catalog/ paths) that do not exist on disk. */
function sim_missing_files( $value, $dir, $catalog_dir, &$missing ) {
	if ( is_array( $value ) ) {
		foreach ( $value as $v ) {
			sim_missing_files( $v, $dir, $catalog_dir, $missing );
		}
		return;
	}
	if ( ! is_string( $value ) || ! preg_match( '/\.(jpe?g|png|webp|gif|avif|svg|mp4|m4v|webm|mov|ogv|vtt)$/i', $value ) ) {
		return;
	}
	if ( preg_match( '#^([a-z]+:|//|/)#i', $value ) || false !== strpos( $value, '\\' ) || false !== strpos( $value, '..' ) ) {
		return; // URLs, absolute and invalid paths are judged in the browser.
	}
	$file = 0 === strpos( $value, '@catalog/' ) ? $catalog_dir . '/' . substr( $value, 9 ) : $dir . '/' . $value;
	if ( ! is_file( $file ) ) {
		$missing[] = $value;
	}
}

/**
 * Everything the page needs. $urls: media, catalog and brand-icon URLs as the page should request them.
 */
function sim_content_data( array $cfg, array $urls ) {
	$dir         = $cfg['SIM_CONTENT_DIR_ABS'];
	$catalog_dir = $cfg['SIM_CATALOG_DIR_ABS'];
	$errors      = array();
	$out         = array(
		'mediaBase'   => $urls['media'],
		'catalogBase' => $urls['catalog'],
		'brand'       => array( 'name' => $cfg['SIM_BRAND_NAME'], 'nameFa' => $cfg['SIM_BRAND_NAME_FA'], 'icon' => $urls['icon'] ),
		'accounts'    => new stdClass(),
		'campaigns'   => array(),
		'items'       => array(),
		'missing'     => array(),
		'errors'      => array(),
		'debug'       => sim_flag( $cfg['SIM_DEBUG'] ),
	);
	if ( ! is_dir( $dir . '/content' ) ) {
		$out['errors'][] = "Content folder not found: {$cfg['SIM_CONTENT_DIR']}/content. Check SIM_CONTENT_DIR in simulator.env.";
		return $out;
	}
	if ( ! is_dir( $catalog_dir ) ) {
		$errors[] = "Catalog media folder not found ({$cfg['SIM_CATALOG_DIR']}); @catalog/ images will show as missing.";
	}
	$files = glob( $dir . '/content/*.json' ) ?: array();
	sort( $files );
	if ( ! $files ) {
		$errors[] = "No content files (*.json) in {$cfg['SIM_CONTENT_DIR']}/content.";
	}
	foreach ( $files as $file ) {
		$data = sim_read_json( $file, $errors );
		if ( null === $data ) {
			continue;
		}
		$name = basename( $file, '.json' );
		if ( 'accounts' === $name ) {
			$out['accounts'] = (object) $data;
		} elseif ( 'campaigns' === $name ) {
			$out['campaigns'] = array_values( (array) ( $data['campaigns'] ?? $data ) );
		} else {
			$items = is_array( $data ) && isset( $data['items'] ) ? $data['items'] : $data;
			if ( ! is_array( $items ) || ( $items && ! sim_is_list( $items ) ) ) {
				$errors[] = "content/$name.json: expected a list of items (or {\"items\": [...]}). The file was skipped.";
				continue;
			}
			foreach ( $items as $item ) {
				if ( is_array( $item ) ) {
					$item['_source'] = "$name.json";
				}
				$out['items'][] = $item;
			}
		}
	}
	$missing = array();
	sim_missing_files( array( $out['items'], (array) $out['accounts'] ), $dir, $catalog_dir, $missing );
	$out['missing'] = array_values( array_unique( $missing ) );
	$out['errors']  = $errors;
	return $out;
}
