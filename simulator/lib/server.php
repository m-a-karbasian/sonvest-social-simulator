<?php
/**
 * Minimal HTTP/1.1 static server for the standalone simulator, in plain PHP (no extensions beyond the defaults).
 *
 * Why not `php -S`: PHP's built-in server handles one request at a time and drops a response when the browser
 * stops reading for 10 s, which video players do while their buffer is full. This event loop serves many
 * connections at once with non-blocking writes, so a large or paused video stream never holds up the page, images
 * or other videos. One response per connection (Connection: close).
 *
 * Note: Chrome's media cache sometimes cancels its own duplicate range requests; DevTools then shows
 * "net::ERR_INVALID_HTTP_RESPONSE" for a video that keeps playing. That is browser-internal (it happens with any
 * server) and harmless.
 */

final class SimServer {
	const READ_LIMIT = 16384;   // request header size limit
	const WRITE_CHUNK = 262144; // bytes read from a file per refill
	const IDLE_TIMEOUT = 120;   // seconds without progress before a connection is dropped

	private $cfg;
	private $listeners = array();
	private $conns = array();
	private $log;

	/** $addrs: socket addresses such as "127.0.0.1:8081"; throws when none can be bound. */
	public function __construct( array $cfg, array $addrs, $log = false ) {
		$this->cfg = $cfg;
		$this->log = $log;
		$errors    = array();
		foreach ( $addrs as $i => $addr ) {
			$sock = @stream_socket_server( "tcp://$addr", $errno, $errstr );
			if ( $sock ) {
				stream_set_blocking( $sock, false );
				$this->listeners[] = $sock;
			} elseif ( 0 === $i ) { // the first address is required, others (IPv6 loopback) are optional
				$errors[] = "$addr: $errstr";
			}
		}
		if ( $errors || ! $this->listeners ) {
			throw new RuntimeException( 'Cannot listen on ' . implode( '; ', $errors ?: $addrs ) );
		}
	}

	public function run() {
		while ( true ) {
			$read  = $this->listeners;
			$write = array();
			foreach ( $this->conns as $id => $c ) {
				if ( 'read' === $c['state'] ) {
					$read[] = $c['sock'];
				} else {
					$write[] = $c['sock'];
				}
			}
			$except = null;
			$n      = @stream_select( $read, $write, $except, 1 );
			if ( false === $n ) {
				usleep( 20000 ); // interrupted; try again
				continue;
			}
			foreach ( $read as $sock ) {
				if ( in_array( $sock, $this->listeners, true ) ) {
					$this->accept( $sock );
				} else {
					$this->read( (int) $sock );
				}
			}
			foreach ( $write as $sock ) {
				$this->write( (int) $sock );
			}
			$now = time();
			foreach ( $this->conns as $id => $c ) {
				if ( $now - $c['last'] > self::IDLE_TIMEOUT ) {
					$this->close( $id );
				}
			}
		}
	}

	private function accept( $listener ) {
		while ( $sock = @stream_socket_accept( $listener, 0 ) ) {
			stream_set_blocking( $sock, false );
			$this->conns[ (int) $sock ] = array( 'sock' => $sock, 'state' => 'read', 'in' => '', 'out' => '', 'fh' => null, 'left' => 0, 'last' => time() );
		}
	}

	private function read( $id ) {
		$c    = &$this->conns[ $id ];
		$data = @fread( $c['sock'], 8192 );
		if ( false === $data || ( '' === $data && feof( $c['sock'] ) ) ) {
			$this->close( $id );
			return;
		}
		$c['in']  .= $data;
		$c['last'] = time();
		$end       = strpos( $c['in'], "\r\n\r\n" );
		if ( false === $end ) {
			if ( strlen( $c['in'] ) > self::READ_LIMIT ) {
				$this->respond( $id, 431, 'text/plain', "Request headers too large\n" );
			}
			return;
		}
		$this->handle( $id, substr( $c['in'], 0, $end ) );
	}

	private function handle( $id, $head ) {
		$lines = explode( "\r\n", $head );
		$parts = explode( ' ', array_shift( $lines ) );
		if ( count( $parts ) < 3 ) {
			$this->respond( $id, 400, 'text/plain', "Bad request\n" );
			return;
		}
		list( $method, $target ) = $parts;
		$headers = array();
		foreach ( $lines as $line ) {
			$p = strpos( $line, ':' );
			if ( false !== $p ) {
				$headers[ strtolower( trim( substr( $line, 0, $p ) ) ) ] = trim( substr( $line, $p + 1 ) );
			}
		}
		$this->conns[ $id ]['head'] = 'HEAD' === $method;
		if ( 'GET' !== $method && 'HEAD' !== $method ) {
			$this->respond( $id, 405, 'text/plain', "Method not allowed\n", array( 'Allow' => 'GET, HEAD' ) );
			return;
		}
		$path = parse_url( $target, PHP_URL_PATH ) ?: '/';
		try {
			$res = sim_route( $path, $this->cfg );
		} catch ( Throwable $e ) {
			fwrite( STDERR, '[' . date( 'H:i:s' ) . "] ERROR $path: " . $e->getMessage() . ' (' . basename( $e->getFile() ) . ':' . $e->getLine() . ")\n" );
			$this->respond( $id, 500, 'text/plain; charset=utf-8', "Internal error: " . $e->getMessage() . "\n" );
			return;
		}
		if ( isset( $res['file'] ) ) {
			$this->sendFile( $id, $res['file'], $headers );
		} else {
			$this->respond( $id, $res['status'], $res['type'], $res['body'], array( 'Cache-Control' => 'no-store' ) );
		}
		if ( $this->log ) {
			fwrite( STDOUT, '[' . date( 'H:i:s' ) . '] ' . $this->conns[ $id ]['status'] . " $method $path" . ( isset( $headers['range'] ) ? ' (' . $headers['range'] . ')' : '' ) . "\n" );
		}
	}

	private function sendFile( $id, $file, array $req ) {
		$size  = filesize( $file );
		$mtime = filemtime( $file );
		$extra = array( 'Accept-Ranges' => 'bytes', 'Cache-Control' => 'no-cache', 'Last-Modified' => gmdate( 'D, d M Y H:i:s', $mtime ) . ' GMT' );
		$range = sh_parse_range( $req['range'] ?? '', $size );
		if ( false === $range ) {
			$this->respond( $id, 416, 'text/plain', '', $extra + array( 'Content-Range' => "bytes */$size" ) );
			return;
		}
		if ( ! $range && isset( $req['if-modified-since'] ) && strtotime( $req['if-modified-since'] ) >= $mtime ) {
			$this->respond( $id, 304, null, '', $extra );
			return;
		}
		list( $start, $end ) = $range ?: array( 0, $size - 1 );
		if ( $range ) {
			$extra['Content-Range'] = "bytes $start-$end/$size";
		}
		$len = $size ? $end - $start + 1 : 0;
		$this->respond( $id, $range ? 206 : 200, sh_mime_type( $file ), null, $extra, $len );
		$c = &$this->conns[ $id ];
		if ( $len && ! $c['head'] ) {
			$c['fh'] = fopen( $file, 'rb' );
			fseek( $c['fh'], $start );
			$c['left'] = $len;
		}
	}

	/** Queues status line, headers and (string) body; a file body is attached afterwards by sendFile(). */
	private function respond( $id, $status, $type, $body, array $extra = array(), $length = null ) {
		static $reasons = array( 200 => 'OK', 206 => 'Partial Content', 304 => 'Not Modified', 400 => 'Bad Request', 404 => 'Not Found',
			405 => 'Method Not Allowed', 416 => 'Range Not Satisfiable', 431 => 'Request Header Fields Too Large', 500 => 'Internal Server Error' );
		$c = &$this->conns[ $id ];
		$h = "HTTP/1.1 $status " . ( $reasons[ $status ] ?? 'OK' ) . "\r\n"
			. 'Date: ' . gmdate( 'D, d M Y H:i:s' ) . " GMT\r\nServer: sonvest-simulator\r\nConnection: close\r\nX-Content-Type-Options: nosniff\r\n";
		if ( $type ) {
			$h .= "Content-Type: $type\r\n";
		}
		foreach ( $extra as $k => $v ) {
			$h .= "$k: $v\r\n";
		}
		if ( 304 !== $status ) {
			$h .= 'Content-Length: ' . ( null !== $length ? $length : strlen( (string) $body ) ) . "\r\n";
		}
		$c['out']    = $h . "\r\n" . ( empty( $c['head'] ) ? (string) $body : '' );
		$c['state']  = 'write';
		$c['status'] = $status;
	}

	private function write( $id ) {
		if ( ! isset( $this->conns[ $id ] ) ) {
			return;
		}
		$c = &$this->conns[ $id ];
		if ( '' === $c['out'] && $c['fh'] && $c['left'] > 0 ) {
			$chunk      = fread( $c['fh'], (int) min( self::WRITE_CHUNK, $c['left'] ) );
			$c['left'] -= strlen( $chunk );
			$c['out']   = $chunk;
			if ( '' === $chunk ) {
				$c['left'] = 0; // file shrank while serving; end the response
			}
		}
		if ( '' === $c['out'] ) {
			$this->close( $id );
			return;
		}
		$n = @fwrite( $c['sock'], $c['out'] );
		if ( false === $n ) {
			$this->close( $id ); // the browser closed the connection (normal for media requests)
			return;
		}
		if ( $n > 0 ) {
			$c['out']  = (string) substr( $c['out'], $n );
			$c['last'] = time();
		}
		if ( '' === $c['out'] && ( ! $c['fh'] || $c['left'] <= 0 ) ) {
			$this->close( $id );
		}
	}

	private function close( $id ) {
		if ( ! isset( $this->conns[ $id ] ) ) {
			return;
		}
		$c = $this->conns[ $id ];
		if ( $c['fh'] ) {
			fclose( $c['fh'] );
		}
		@stream_socket_shutdown( $c['sock'], STREAM_SHUT_RDWR );
		@fclose( $c['sock'] );
		unset( $this->conns[ $id ] );
	}
}

/** Socket addresses for a host name: "localhost" listens on both IPv4 and IPv6 loopback when available. */
function sim_listen_addresses( $host, $port ) {
	$h = strtolower( $host );
	if ( 'localhost' === $h ) {
		return array( "127.0.0.1:$port", "[::1]:$port" );
	}
	return array( ( false !== strpos( $host, ':' ) && '[' !== $host[0] ? "[$host]" : $host ) . ":$port" );
}
