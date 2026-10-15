<?php
declare(strict_types=1);

/** Mutations of S14 (session lifetime, must-change-password, headers). Same shape as tests/php/mutation_check.php: [label, file, search, replacement, test filter]. */
return [
    ['idle clock removed (session never idles out)', 'lib/Session.php', "if (is_int(\$seen) && time() - \$seen > Config::idleMinutes() * 60) {", "if (false) {", 'idle timeout'],
    ['absolute clock removed (session lives forever)', 'lib/Session.php', "if (!is_int(\$created) || time() - \$created > Config::absoluteHours() * 3600) {", "if (false) {", 'absolute lifetime'],
    ['creation stamp not written at sign-in', 'lib/Session.php', "\$_SESSION[self::KEY_CREATED] = time();", "", 'absolute lifetime'],
    ['ended session answers the plain "sign in" sentence', 'index.php', "\$signedOut && Session::ended() ? Session::ENDED : \$e->getMessage()", "\$e->getMessage()", 'an ended session is a 401'],
    ['session id not renewed at sign-in or password change', 'lib/Session.php', "session_regenerate_id(true);", "", 'renewed at sign-in and at a password change'],
    ['session cookie not HttpOnly', 'lib/Session.php', "'httponly' => true,\n            'secure'   => self::secureCookie(),", "'httponly' => false,\n            'secure'   => self::secureCookie(),", 'the session cookie: session-only'],
    ['logout leaves the session alive on the server', 'routes/auth.php', "Session::destroy();\n        Http::json(['ok' => true]);", "Http::json(['ok' => true]);", 'logout destroys the session on the server'],
    ['API answers no longer no-store', 'index.php', "header('Cache-Control: no-store');       //", "header('X-Cache-Mutant: 1');       //", 'every API answer is no-store'],
    ['must-change-password gate removed', 'index.php', "if (Session::user() !== null && Session::mustChangePassword()", "if (false && Session::mustChangePassword()", 'the gate covers EVERY route'],
    ['gate lets one more route through (bootstrap)', 'index.php', "['auth/change-password', 'auth/me', 'auth/logout', 'auth/login']", "['auth/change-password', 'auth/me', 'auth/logout', 'auth/login', 'bootstrap']", 'the gate covers EVERY route'],
    ['flag not set when a user is created with a temporary password', 'routes/users.php', "Supabase::rpc('set_must_change_password', ['p_user_id' => \$userId, 'p_value' => true], Session::token());", "", 'creating a user with a temporary password'],
    ['flag not set when a password is reset', 'routes/users.php', "Supabase::rpc('set_must_change_password', ['p_user_id' => \$id, 'p_value' => true], Session::token());", "", 'resetting a password sets the flag'],
    ['flag not cleared after the person changed the password', 'routes/auth.php', "Supabase::rpc('clear_must_change_password', [], Session::token());", "", 'replacing the password lifts the lock'],
    ['flag not read at sign-in', 'lib/Session.php', "'must_change_password' => (\$profile['must_change_password'] ?? false) === true,\n            ];\n            // A new sign-in", "'must_change_password' => false,\n            ];\n            // A new sign-in", 'sign-in carries the flag'],
];
