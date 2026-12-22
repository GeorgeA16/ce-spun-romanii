<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreGameRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'teams' => ['required', 'list', 'size:2'],
            'teams.*.name' => ['required', 'string', 'max:30', 'distinct:ignore_case'],
            'teams.*.captain' => ['required', 'string', 'max:15'],
            // The captain counts as a player, so a team has 2 to 8 players.
            'teams.*.members' => ['required', 'list', 'between:1,7'],
            'teams.*.members.*' => ['required', 'string', 'max:15'],
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'teams.*.name' => 'team name',
            'teams.*.captain' => 'captain',
            'teams.*.members' => 'members',
            'teams.*.members.*' => 'member name',
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'teams.*.name.distinct' => 'The teams must have different names.',
        ];
    }
}
