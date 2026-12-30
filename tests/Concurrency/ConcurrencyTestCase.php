<?php

declare(strict_types=1);

namespace Sunrice\CommerceRental\Tests\Concurrency;

use Closure;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Laravel\Socialite\SocialiteServiceProvider;
use Orchestra\Testbench\TestCase as Orchestra;
use RuntimeException;
use Spatie\Honeypot\HoneypotServiceProvider;
use Sunrice\Account\AccountServiceProvider;
use Sunrice\Admin\AdminServiceProvider;
use Sunrice\Cms\CmsServiceProvider;
use Sunrice\Commerce\CommerceServiceProvider;
use Sunrice\CommerceMultiLocations\MultiLocationsServiceProvider;
use Sunrice\CommerceRental\RentalServiceProvider;
use Sunrice\Notifications\NotificationsServiceProvider;
use Throwable;
use Workbench\App\Models\User;
use Workbench\App\Providers\AdminPanelProvider;

/**
 * Real commits on MySQL, so a second connection sees them (RefreshDatabase
 * would keep everything in one uncommitted transaction). Use an empty database
 * of its own: it is migrated once and emptied before each test. Runs only when
 * RENTAL_MYSQL_DATABASE is set:
 *
 *   RENTAL_MYSQL_DATABASE=rental_test RENTAL_MYSQL_USERNAME=… RENTAL_MYSQL_PASSWORD=… vendor/bin/pest tests/Concurrency
 */
abstract class ConcurrencyTestCase extends Orchestra
{
    use DatabaseTruncation;

    protected function setUp(): void
    {
        if (! getenv('RENTAL_MYSQL_DATABASE')) {
            $this->markTestSkipped('Set RENTAL_MYSQL_DATABASE (and _USERNAME, _PASSWORD, _HOST) to run the MySQL locking tests.');
        }
        parent::setUp();
    }

    protected function getPackageProviders($app): array
    {
        return [
            AdminServiceProvider::class,
            CmsServiceProvider::class,
            HoneypotServiceProvider::class,
            SocialiteServiceProvider::class,
            AccountServiceProvider::class,
            NotificationsServiceProvider::class,
            CommerceServiceProvider::class,
            MultiLocationsServiceProvider::class,
            RentalServiceProvider::class,
            AdminPanelProvider::class,
        ];
    }

    protected function defineEnvironment($app): void
    {
        $mysql = [
            'driver' => 'mysql',
            'host' => getenv('RENTAL_MYSQL_HOST') ?: '127.0.0.1',
            'port' => getenv('RENTAL_MYSQL_PORT') ?: '3306',
            'database' => getenv('RENTAL_MYSQL_DATABASE'),
            'username' => getenv('RENTAL_MYSQL_USERNAME') ?: 'root',
            'password' => getenv('RENTAL_MYSQL_PASSWORD') ?: '',
            'charset' => 'utf8mb4',
            'collation' => 'utf8mb4_unicode_ci',
            'prefix' => '',
            'strict' => true,
            'engine' => 'InnoDB',
        ];
        $app['config']->set('database.default', 'mysql');
        $app['config']->set('database.connections.mysql', $mysql);
        // The "other customer": the same database through a second connection.
        $app['config']->set('database.connections.mysql_other', $mysql);
        $app['config']->set('sunrice-cms.locales', ['id', 'en']);
        $app['config']->set('sunrice-cms.locale_names', ['id' => 'Bahasa Indonesia', 'en' => 'English']);
        $app['config']->set('sunrice-admin.auth.password_uncompromised', false);
        $app['config']->set('auth.providers.users.model', User::class);
        $app['config']->set('app.key', 'base64:2fl+Ktvkfl+Fve4Qp/sF3rJf2fDR2lHo4SY9mZhJb+s=');
    }

    protected function defineDatabaseMigrations(): void
    {
        $this->app->make('migrator')->path(__DIR__.'/../../workbench/database/migrations');
    }

    /**
     * Runs $other as another request at this moment: in a process and on a
     * connection of its own. Comes back once it is done or waits for a row
     * locked here, with a function that waits for it to end and gives what it
     * returned, or the class of what it threw.
     *
     * @return Closure(): mixed
     */
    protected function meanwhile(Closure $other): Closure
    {
        $file = (string) tempnam(sys_get_temp_dir(), 'rental-race-');
        $pid = pcntl_fork();
        if ($pid === 0) {
            // The connection is the first process's: kept open here, never used.
            $keep = DB::connection()->getPdo();
            DB::purge();
            try {
                $result = $other();
            } catch (Throwable $e) {
                $result = $e::class;
            }
            file_put_contents($file, serialize($result));
            posix_kill((int) getmypid(), SIGKILL); // ends without closing what it shares with the first process
        }

        $ended = false;
        $watch = DB::connection('mysql_other');
        for ($i = 0; ! $ended; $i++) {
            $waits = $watch->selectOne("select count(*) as n from information_schema.innodb_trx t join information_schema.processlist p on p.id = t.trx_mysql_thread_id
                where t.trx_state = 'LOCK WAIT' and p.db = database()")->n;
            if ($waits > 0) {
                break;
            }
            if ($i > 130) {
                posix_kill($pid, SIGKILL);
                throw new RuntimeException('The other request neither ended nor waited for a lock.');
            }
            usleep(150_000); // InnoDB refreshes that list only when nobody read it for 0.1 s
            $ended = pcntl_waitpid($pid, $status, WNOHANG) === $pid;
        }

        return function () use ($pid, $file, $ended): mixed {
            if (! $ended) {
                pcntl_waitpid($pid, $status);
            }
            $result = unserialize((string) file_get_contents($file));
            unlink($file);

            return $result;
        };
    }
}
