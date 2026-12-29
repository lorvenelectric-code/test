<?php
/**
 * Copy this file outside the web root and fill in the real values.
 * Suggested path: the account home, at .config/lorven-mail/mail.local.php
 * or one directory above public_html, named lorven-mail.local.php.
 * Point LORVEN_MAIL_CONFIG at it if you use another path.
 * Do not commit the filled-in file.
 */
return [
    'token' => 'replace-with-mail-api-token',
    'mailbox_resource_id' => 'ACreplace',
    'from_address' => 'mailbox@example.com',
    'to_address' => 'mailbox@example.com',
    'from_name' => 'Lorven Electric',
    'allowed_origins' => [
        'https://lorvenelectric.com',
        'https://www.lorvenelectric.com',
    ],
];
