<?php

use Inertia\Testing\AssertableInertia as Assert;

it('shows each page', function (string $route, string $component) {
    $this->get(route($route))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component($component));
})->with([
    ['home', 'Home'],
    ['prepare', 'PrepareGame'],
]);
