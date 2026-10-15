<?php
declare(strict_types=1);

// Defence in depth: .htaccess is not honoured by every server (nginx, or
// Apache with AllowOverride off). Reaching this file directly by URL yields
// a 404 rather than anything useful.
if (!defined('ESTIMATOR_APP')) { http_response_code(404); exit; }

/**
 * Appends to the audit trail `estimator.audit_log` (append-only for every role).
 * Never blocks the user's actual work.
 *
 * Three layers write that table (DESIGN E9): row-diff triggers (source `db`),
 * SQL business functions, and this class (source `api`, set by the database, not
 * by us: who and when are filled in by a trigger from the user's token).
 */
final class Audit
{
    /**
     * Records an authentication event that happens with no session.
     *
     * A failed sign-in has no user token, and the audit_log insert policy
     * requires an active user -- so these go through the service_role key.
     * It is confined to authentication events, writes only to the append-only
     * trail, and never reads or writes business data.
     */
    public static function security(string $action, string $subject, array $detail = []): void
    {
        try {
            $response = Supabase::serviceRequest('POST', '/rest/v1/audit_log', [[
                'company_id' => null,
                'username'   => mb_substr($subject, 0, 254),
                'source'     => 'auth',
                'action'     => $action,
                'entity'     => 'auth',
                'entity_id'  => '',
                'detail'     => $detail === [] ? new stdClass() : $detail,
            ]]);
            if ($response['status'] >= 400) {
                throw new RuntimeException('status ' . $response['status']);
            }
        } catch (Throwable $e) {
            // Falls back to the server log so the event is never lost entirely.
            error_log(sprintf('[estimator][security] %s %s: %s', $action, $subject, $e->getMessage()));
        }
    }

    // ── Deferred recording (360 rule B12) ──────────────────────────────────
    //
    // record() builds the complete row at the moment of the change -- what,
    // which record, the detail -- and captures the access token that authorises
    // it, then queues both. The queue is written once, at the end of the
    // request, in ONE insert, and on a host with fastcgi_finish_request() only
    // after the browser already has its response. A rejected or unreachable
    // insert writes one '[estimator][audit-failed]' line PER ROW, with the full
    // row as JSON, to the server error log, so an administrator can replay it.

    /** @var array<int,array{token:?string, row:array<string,mixed>}> */
    private static array $queue = [];
    private static bool $hooked = false;

    /**
     * @param array<string,mixed> $detail what happened, never a password, token or key
     */
    public static function record(string $action, string $entity, string|int $entityId = '', array $detail = []): void
    {
        try {
            $user = Session::user();
            // The change belongs to the active company. Only events of no company
            // (sign-in, user and company administration) may be recorded without
            // one; the database refuses anything else (est_audit_company_required).
            $company = $user['company_id'] ?? null;
            self::$queue[] = [
                'token' => Session::token(),
                'row'   => [
                    'company_id' => is_int($company) ? $company : null,
                    'username'   => (string) (($user['full_name'] ?? '') !== '' ? $user['full_name'] : ($user['email'] ?? '')),
                    'action'     => $action,
                    'entity'     => $entity,
                    'entity_id'  => (string) $entityId,
                    'detail'     => $detail === [] ? new stdClass() : $detail,
                ],
            ];
            if (!self::$hooked) {
                self::$hooked = true;
                register_shutdown_function([self::class, 'atShutdown']);
            }
        } catch (Throwable $e) {
            // Never let a failed audit write cost the user their work -- but do
            // not let it vanish either.
            error_log(sprintf('[estimator][audit-failed] %s %s#%s: %s', $action, $entity, (string) $entityId, $e->getMessage()));
        }
    }

    /** Writes what is queued now, before the caller carries on (for a handler about to invalidate the token). */
    public static function flushNow(): void
    {
        self::flush();
    }

    /** @internal registered by record(); runs once, after the handler has exited. */
    public static function atShutdown(): void
    {
        if (self::$queue === []) {
            return;
        }
        $fatal = error_get_last();
        $died  = $fatal !== null
            && in_array($fatal['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR], true);
        if (!$died) {
            ignore_user_abort(true);
            if (function_exists('fastcgi_finish_request')) {
                fastcgi_finish_request();
            } elseif (function_exists('litespeed_finish_request')) {
                litespeed_finish_request();
            }
        }
        self::flush();
    }

    /** Sends the queue, one insert per token (in practice one per request). Never throws. */
    private static function flush(): void
    {
        $queued = self::$queue;
        self::$queue = [];

        $groups = [];
        foreach ($queued as $item) {
            $groups[$item['token'] ?? ''][] = $item['row'];
        }

        foreach ($groups as $token => $rows) {
            try {
                Supabase::append('audit_log', $rows, $token === '' ? null : (string) $token);
            } catch (Throwable $e) {
                foreach ($rows as $row) {
                    try {
                        error_log(sprintf(
                            '[estimator][audit-failed] %s %s#%s by %s: %s row=%s',
                            $row['action'],
                            $row['entity'],
                            $row['entity_id'],
                            $row['username'] !== '' ? $row['username'] : 'unknown',
                            $e->getMessage(),
                            json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
                        ));
                    } catch (Throwable) {
                        // A log that cannot be written cannot be reported either.
                    }
                }
            }
        }
    }
}
