<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/** Maps "METHOD path" to a handler. Paths may contain {placeholders}. */
final class Router
{
    /** @var array<int,array{method:string, parts:array<int,string>, handler:callable}> */
    private array $routes = [];

    public function add(string $method, string $path, callable $handler): void
    {
        $this->routes[] = [
            'method'  => strtoupper($method),
            'parts'   => explode('/', trim($path, '/')),
            'handler' => $handler,
        ];
    }

    public function get(string $p, callable $h): void    { $this->add('GET', $p, $h); }
    public function put(string $p, callable $h): void    { $this->add('PUT', $p, $h); }
    public function post(string $p, callable $h): void   { $this->add('POST', $p, $h); }
    public function patch(string $p, callable $h): void  { $this->add('PATCH', $p, $h); }
    public function delete(string $p, callable $h): void { $this->add('DELETE', $p, $h); }

    /** @return array<int,array{method:string, path:string}> every registered route (used by the tests) */
    public function routes(): array
    {
        return array_map(static fn (array $r): array => ['method' => $r['method'], 'path' => implode('/', $r['parts'])], $this->routes);
    }

    public function dispatch(string $method, string $path): never
    {
        $given = $path === '' ? [] : explode('/', $path);
        $allowed = [];

        foreach ($this->routes as $route) {
            if (count($route['parts']) !== count($given)) {
                continue;
            }
            $params = [];
            $matched = true;
            foreach ($route['parts'] as $i => $part) {
                if (str_starts_with($part, '{') && str_ends_with($part, '}')) {
                    $params[trim($part, '{}')] = $given[$i];
                } elseif ($part !== $given[$i]) {
                    $matched = false;
                    break;
                }
            }
            if (!$matched) {
                continue;
            }
            $allowed[$route['method']] = true;
            if ($route['method'] === $method) {
                ($route['handler'])($params);
                Http::noContent();
            }
        }

        // Distinguishing these two makes debugging a wrong verb far quicker.
        if ($allowed !== []) {
            header('Allow: ' . implode(', ', array_keys($allowed)));
            Http::fail(405, "Method {$method} is not allowed here");
        }
        Http::fail(404, 'No such endpoint');
    }
}
