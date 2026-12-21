<?php

use App\Providers\AppServiceProvider;
use Illuminate\Database\Connection;
use Illuminate\Database\Events\ConnectionEstablished;
use Illuminate\Events\Dispatcher;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Event;

test('does not execute SET statement_timeout when running in console', function () {
    $connection = Mockery::mock(Connection::class);
    $connection->shouldReceive('getName')->andReturn('pgsql');
    $connection->shouldReceive('getDriverName')->andReturn('pgsql');
    $connection->shouldNotReceive('statement');

    Event::dispatch(new ConnectionEstablished($connection));
});

test('executes SET statement_timeout = 5000 for pgsql connections during HTTP requests', function () {
    $originalDispatcher = Event::getFacadeRoot();
    $httpApp = Mockery::mock(Application::class)->makePartial();
    $httpApp->shouldReceive('runningInConsole')->once()->andReturn(false);

    $dispatcher = new Dispatcher($httpApp);
    Event::swap($dispatcher);

    try {
        $provider = new AppServiceProvider($httpApp);
        $method = new ReflectionMethod($provider, 'configureDatabaseTimeout');

        $connection = Mockery::mock(Connection::class);
        $connection->shouldReceive('getName')->andReturn('pgsql');
        $connection->shouldReceive('getDriverName')->once()->andReturn('pgsql');
        $connection->shouldReceive('statement')->once()->with('SET statement_timeout = 5000')->andReturn(true);

        $method->invoke($provider);
        Event::dispatch(new ConnectionEstablished($connection));

        // Non-pgsql drivers must remain untouched.
        $sqliteConnection = Mockery::mock(Connection::class);
        $sqliteConnection->shouldReceive('getName')->andReturn('sqlite');
        $sqliteConnection->shouldReceive('getDriverName')->once()->andReturn('sqlite');
        $sqliteConnection->shouldNotReceive('statement');
        Event::dispatch(new ConnectionEstablished($sqliteConnection));
    } finally {
        Event::swap($originalDispatcher);
    }
});
