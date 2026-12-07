{{-- What the integration suite opens to check Blade. --}}
@extends('layouts.app')

@section('title', 'Home')

@section('content')
    <x-alert type="error">Something went wrong.</x-alert>
    @foreach ($users as $user)
        <p class="name">{{ $user->name }}</p>
    @endforeach
    {!! $html !!}
    @php
        $count = count($users);
    @endphp
    <section>

    </section>
@endsection
