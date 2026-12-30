<?php

declare(strict_types=1);

return [
    'pickup' => [
        'subject' => 'Your rental is ready to pick up (:number)',
        'heading' => 'Time to pick up your rental',
        'intro' => 'Hi :name, the rental of order :number is ready to pick up:',
        'action' => 'View your order',
    ],
    'return' => [
        'subject' => 'Rental return reminder (:number)',
        'heading' => 'Time to bring your rental back',
        'intro' => 'Hi :name, please bring back the rental of order :number by:',
        'action' => 'View your order',
    ],
    'location' => ':Location: :name',
    'whatsapp' => ':Location WhatsApp: :number',
];
