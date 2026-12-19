<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\RegisteredUserController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// ログイン
Route::post('/login', [
    AuthenticatedSessionController::class,
    'store',
])->middleware(['guest', 'throttle:login']);

// ログアウト
Route::post('/logout', [
    AuthenticatedSessionController::class,
    'destroy',
])->middleware('auth');

// 新規登録
Route::post('/register', [
    RegisteredUserController::class,
    'store',
])->middleware(['guest', 'throttle:register']);