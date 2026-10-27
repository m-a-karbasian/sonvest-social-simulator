<?php
/** Generic standalone configuration parsing and path helpers. */
function sh_env_parse( $file ) {
	$out = array();
	if ( ! is_file( $file ) ) {
		return $out;
	}
	foreach ( file( $file, FILE_IGNORE_NEW_LINES ) as $line ) {
		$line = trim( $line );
		if ( '' === $line || '#' === $line[0] || false === strpos( $line, '=' ) ) {
			continue;
		}
		list( $key, $value ) = array_map( 'trim', explode( '=', $line, 2 ) );
		if ( strlen( $value ) >= 2 && ( '"' === $value[0] || "'" === $value[0] ) && substr( $value, -1 ) === $value[0] ) {
			$value = substr( $value, 1, -1 );
		}
		$out[ $key ] = $value;
	}
	return $out;
}

/** Project paths in .env are relative to the project root; absolute paths are used as given. */
function sh_env_path( $root, $path ) {
	return preg_match( '~^([A-Za-z]:)?[\\\\/]~', $path ) ? $path : $root . '/' . $path;
}
