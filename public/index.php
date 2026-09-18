<?php

/*
 * FlightPHP Framework
 * @copyright   Copyright (c) 2024, Mike Cao <mike@mikecao.com>, n0nag0n <n0nag0n@sky-9.com>
 * @license     MIT, http://flightphp.com/license
                                                                  .____   __ _
     __o__   _______ _ _  _                                     /     /
     \    ~\                                                  /      /
       \     '\                                         ..../      .'
        . ' ' . ~\                                      ' /       /
       .  _    .  ~ \  .+~\~ ~ ' ' " " ' ' ~ - - - - - -''_      /
      .  <#  .  - - -/' . ' \  __                          '~ - \
       .. -           ~-.._ / |__|  ( )  ( )  ( )  0  o    _ _    ~ .
     .-'                                               .- ~    '-.    -.
    <                      . ~ ' ' .             . - ~             ~ -.__~_. _ _
      ~- .       N121PP  .          . . . . ,- ~
            ' ~ - - - - =.   <#>    .         \.._
                        .     ~      ____ _ .. ..  .- .
                         .         '        ~ -.        ~ -.
                           ' . . '               ~ - .       ~-.
                                                       ~ - .      ~ .
                                                              ~ -...0..~. ____
   Cessna 402  (Wings)
   by Dick Williams, rjw1@tyrell.net
*/
// If running under PHP's built-in CLI web server, serve existing static files.
//
// IMPORTANT: `php -S host:port public/index.php` WITHOUT `-t public` points the
// server document root at the project root. In that case `return false` makes
// the server look for the asset relative to the project root and 404 — which
// silently breaks every /assets/*.js and shows a black game screen.
// To be robust either way, when the requested file is not reachable from the
// server document root, stream it directly from public/.
if (PHP_SAPI === 'cli-server') {
    $url = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    if ($url !== '/' && !empty($url) && is_file(__DIR__ . $url)) {
        $docRoot = realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: '';
        $fromDocRoot = $docRoot !== '' ? realpath($docRoot . $url) : false;
        // `return false` only works when the document root actually contains it.
        if ($fromDocRoot !== false && is_file($fromDocRoot)) {
            return false;
        }

        // Fallback: serve the static file ourselves (correct content type).
        $extension = strtolower(pathinfo($url, PATHINFO_EXTENSION));
        $mimeTypes = [
            'js' => 'application/javascript',
            'mjs' => 'application/javascript',
            'css' => 'text/css',
            'json' => 'application/json',
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'gif' => 'image/gif',
            'svg' => 'image/svg+xml',
            'webp' => 'image/webp',
            'ico' => 'image/x-icon',
            'woff' => 'font/woff',
            'woff2' => 'font/woff2',
            'ttf' => 'font/ttf',
            'map' => 'application/json',
            'txt' => 'text/plain',
        ];
        header('Content-Type: ' . ($mimeTypes[$extension] ?? 'application/octet-stream'));
        header('Content-Length: ' . (string) filesize(__DIR__ . $url));
        readfile(__DIR__ . $url);
        return true;
    }
}

$ds = DIRECTORY_SEPARATOR;
require(__DIR__. $ds . '..' . $ds . 'app' . $ds . 'config' . $ds . 'bootstrap.php');