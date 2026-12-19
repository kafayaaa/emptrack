<?php

$rawProxies = env('TRUSTED_PROXIES', '127.0.0.1,::1');

$proxies = match (true) {
    $rawProxies === '*' || $rawProxies === '**' => '*',
    is_string($rawProxies) && trim($rawProxies) !== '' => array_values(array_filter(
        array_map('trim', explode(',', $rawProxies)),
        static fn (string $ip): bool => $ip !== '',
    )),
    default => [],
};

return [

    /*
    |--------------------------------------------------------------------------
    | Trusted Proxies
    |--------------------------------------------------------------------------
    |
    | Comma-separated reverse proxy IPs/CIDRs (or "*" only behind an isolated
    | proxy). Defaults to loopback so local/same-host BFF forwarding works
    | without allowing arbitrary external clients to spoof X-Forwarded-For.
    |
    */

    'proxies' => $proxies,

];
